"""
WebFinance Middleware — defense-in-depth.
- Rate limiter: Redis-backed with in-memory fallback (NEVER bypass)
- Security headers: CSP, HSTS, XFO, etc.
- IP extraction with proxy trust
- Request body size limiter (10MB max, reject oversized)
- Content-Type enforcement (POST/PUT must be JSON)
"""
import time
import hashlib
import asyncio
from collections import defaultdict
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response, JSONResponse
from starlette.datastructures import MutableHeaders
from app.core.config import settings

# ─── Max request body size (nginx also enforces, but FastAPI needs defense-in-depth) ───
MAX_REQUEST_BODY_SIZE = 10 * 1024 * 1024  # 10 MB

# ─── Endpoints that bypass Content-Type check ───
CONTENT_TYPE_SKIP_PATHS = {"/health", "/", "/api/docs", "/api/redoc", "/openapi.json"}


class InMemoryRateLimiter:
    """Thread-safe in-memory rate limiter — prevents bypass when Redis is down."""

    def __init__(self):
        self._buckets: dict = {}
        self._lock = asyncio.Lock()

    async def is_rate_limited(self, key: str, max_requests: int, window: int) -> bool:
        now = time.time()
        async with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                self._buckets[key] = (now, 1)
                return False

            start, count = bucket
            elapsed = now - start

            if elapsed > window:
                self._buckets[key] = (now, 1)
                return False

            count += 1
            self._buckets[key] = (start, count)
            return count > max_requests


class RedisRateLimiter:
    """Rate limiter berbasis Redis — shared state antar worker processes."""

    def __init__(self) -> None:
        self._client = None
        self._fallback = InMemoryRateLimiter()

    async def _get_client(self):
        if self._client is None:
            try:
                import redis.asyncio as aioredis
                self._client = aioredis.from_url(
                    settings.REDIS_URL,
                    socket_connect_timeout=2,
                    socket_timeout=2,
                    decode_responses=True,
                )
            except Exception:
                self._client = None
        return self._client

    async def is_rate_limited(self, key: str, max_requests: int, window: int) -> bool:
        client = await self._get_client()
        if client is not None:
            try:
                redis_key = f"ratelimit:{key}"
                count = await client.incr(redis_key)
                if count == 1:
                    await client.expire(redis_key, window)
                return count > max_requests
            except Exception:
                pass  # Fall through to in-memory

        # IMPORTANT: NEVER bypass — always fall back to in-memory
        return await self._fallback.is_rate_limited(key, max_requests, window)


rate_limiter = RedisRateLimiter()


def get_client_ip(request: Request) -> str:
    """Extract client IP from trusted proxy headers."""
    real_ip = request.headers.get("X-Real-IP", "")
    if real_ip:
        return real_ip.strip()
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Apply security headers to ALL responses (including API errors)."""

    async def dispatch(self, request: Request, call_next):
        try:
            # ── Reject oversized request bodies early ──
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > MAX_REQUEST_BODY_SIZE:
                        return Response(
                            content='{"detail":"Request body too large"}',
                            status_code=413,
                            media_type="application/json",
                        )
                except (ValueError, TypeError):
                    pass

            # ── Enforce Content-Type for mutation endpoints ──
            if request.method in ("POST", "PUT", "PATCH", "DELETE") and request.url.path not in CONTENT_TYPE_SKIP_PATHS:
                ct = request.headers.get("content-type", "").lower()
                # Skip endpoints that legitimately don't send body
                path = request.url.path
                is_mutation_with_body = not (
                    path.endswith("/logout") or
                    path.endswith("/toggle") or
                    path.endswith("/pay") or
                    path.endswith("/poll") or
                    path.endswith("/reset")
                )
                # Webhook endpoint receives from Telegram — has its own content-type
                if "/webhooks/" in path:
                    pass  # skip content-type check for webhooks
                elif is_mutation_with_body and ct and "application/json" not in ct and "multipart/form-data" not in ct:
                    return Response(
                        content='{"detail":"Content-Type must be application/json"}',
                        status_code=415,
                        media_type="application/json",
                    )

            response = await call_next(request)
        except Exception as exc:
            logger = logging.getLogger("middleware")
            logger.exception(f"Unhandled exception in {request.method} {request.url.path}")
            response = Response(
                content='{"detail": "Internal server error"}',
                status_code=500,
                media_type="application/json",
            )

        # ── OWASP Security Headers ──
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "0"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), interest-cohort=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "font-src 'self'; "
            "img-src 'self' data: https: blob:; "
            "connect-src 'self'; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        )
        # Remove server fingerprint
        try:
            del response.headers["Server"]
        except KeyError:
            pass
        try:
            del response.headers["X-Powered-By"]
        except KeyError:
            pass

        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Global rate limiter — per-IP, configurable window."""

    async def dispatch(self, request: Request, call_next):
        if not settings.RATE_LIMIT_ENABLED:
            return await call_next(request)

        if request.url.path in ("/health", "/", "/api/docs", "/api/redoc", "/openapi.json"):
            return await call_next(request)

        # Bypass rate limiter for SSE/real-time (browser reconnects aggressively)
        if "/realtime/" in request.url.path:
            return await call_next(request)

        client_ip = get_client_ip(request)
        window = settings.RATE_LIMIT_WINDOW
        max_reqs = settings.RATE_LIMIT_REQUESTS

        # ── Stricter limits for sensitive endpoints ──
        path = request.url.path
        if "/auth/" in path:
            # Don't rate-limit auth endpoints — handled by nginx
            return await call_next(request)
        elif "/webhooks/" in path:
            max_reqs = min(max_reqs, 60)  # webhooks: 60/min

        limited = await rate_limiter.is_rate_limited(client_ip, max_reqs, window)
        if limited:
            return Response(
                content='{"detail": "Too many requests"}',
                status_code=429,
                media_type="application/json",
                headers={
                    "Retry-After": str(window),
                    "X-RateLimit-Limit": str(max_reqs),
                    "X-RateLimit-Reset": str(int(time.time() + window)),
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(max_reqs)
        return response
