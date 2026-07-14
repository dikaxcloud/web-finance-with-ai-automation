"""
WebFinance Auth — Google OAuth + JWT with refresh token rotation.
- Refresh tokens are hashed in DB (never stored raw)
- Token reuse detection revokes ALL sessions
- Dev mode bypass only works in development
- OAuth state cookie is Secure+SameSite+HttpOnly
"""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.db import get_db
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    verify_token,
    hash_token,
)
from app.models.user import User, UserSession
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel
import httpx
import secrets
from urllib.parse import urlencode

router = APIRouter()


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


# ─── Google OAuth Login ─────────────────────────────────────────────

@router.get("/google/login")
async def google_login(response: Response):
    if not settings.GOOGLE_CLIENT_ID:
        return {
            "url": f"{settings.FRONTEND_URL}/login?dev_mode=true",
            "dev_mode": True,
            "message": "Set GOOGLE_CLIENT_ID in .env for real Google login. Using dev mode.",
        }

    state = secrets.token_urlsafe(32)
    response.set_cookie(
        "oauth_state",
        state,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=600,
    )
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    auth_url = "https://accounts.google.com/o/oauth2/v2/auth"
    return {"url": f"{auth_url}?{urlencode(params)}"}


# ─── Google OAuth Callback ──────────────────────────────────────────

@router.get("/google/callback")
async def google_callback(
    code: str = None,
    state: str = None,
    request: Request = None,
    db: AsyncSession = Depends(get_db),
):
    # ── Dev mode: auto-create test user (development only, no Google client configured) ──
    if settings.APP_ENV == "development" and not settings.GOOGLE_CLIENT_ID:
        return await _dev_login(db)

    if not code:
        raise HTTPException(status_code=400, detail="Missing authorization code")

    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=500, detail="Google OAuth not configured")

    # ── Real Google OAuth — CSRF via state cookie ──
    expected_state = request.cookies.get("oauth_state") if request else None
    if not state or not expected_state or not secrets.compare_digest(state, expected_state):
        raise HTTPException(status_code=400, detail="Invalid OAuth state")

    # Clear state cookie immediately (one-time use)
    resp_clean = Response()
    resp_clean.delete_cookie("oauth_state")

    async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as client:
        token_resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to exchange code")

        tokens = token_resp.json()
        access_token = tokens.get("access_token")
        if not access_token:
            raise HTTPException(status_code=400, detail="No access_token in response")

        user_resp = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if user_resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to get user info")

        user_info = user_resp.json()

    # Find or create user
    result = await db.execute(select(User).where(User.google_id == user_info["id"]))
    user = result.scalar_one_or_none()

    if not user:
        result = await db.execute(select(User).where(User.email == user_info.get("email", "")))
        user = result.scalar_one_or_none()
        if user:
            user.google_id = user_info["id"]
        else:
            user = User(
                google_id=user_info["id"],
                email=user_info.get("email", ""),
                name=user_info.get("name", "User"),
                avatar=user_info.get("picture"),
            )
            db.add(user)

    await db.flush()
    return await _create_auth_response(
        db, user, request, user_info.get("email", ""), user_info.get("name", "User")
    )


# ─── Token Refresh with Rotation ────────────────────────────────────

@router.post("/refresh")
async def refresh_token(
    body: RefreshRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    refresh_token_str = body.refresh_token
    if not refresh_token_str:
        raise HTTPException(status_code=401, detail="Missing refresh_token")

    payload = verify_token(refresh_token_str, "refresh")
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    # We DO NOT store raw refresh tokens in DB — we store a hash.
    # Look up session by user_id + token hash.
    token_hash = hash_token(refresh_token_str)
    result = await db.execute(
        select(UserSession).where(
            UserSession.refresh_token_hash == token_hash,
            UserSession.is_revoked == False,
        )
    )
    session = result.scalar_one_or_none()

    if not session:
        # Token valid secara JWT tapi ga ada di DB — indikasi stolen + sudah dipake
        # Revoke semua session user ini sebagai precaution
        if payload.get("sub"):
            await db.execute(
                update(UserSession)
                .where(UserSession.user_id == payload["sub"])
                .values(is_revoked=True)
            )
            await db.commit()
        raise HTTPException(status_code=401, detail="Session revoked — possible token reuse")

    # ── Refresh token reuse detected! ──
    # If someone already used this refresh token since last rotation,
    # attacker may have stolen it. Revoke ALL sessions for this user.
    # This is token rotation / reuse detection per RFC 6749 §10.4
    if session.refresh_token_used:
        await db.execute(
            update(UserSession)
            .where(UserSession.user_id == session.user_id)
            .values(is_revoked=True)
        )
        await db.commit()
        raise HTTPException(status_code=401, detail="Session compromised — all sessions revoked")

    # Mark current token as used (rotation)
    session.refresh_token_used = True
    session.is_revoked = True
    session.revoked_at = datetime.now(timezone.utc)

    token_data = {"sub": payload["sub"], "email": payload.get("email", "")}
    new_access = create_access_token(token_data)
    new_refresh = create_refresh_token(token_data)
    new_token_hash = hash_token(new_refresh)

    new_session = UserSession(
        user_id=payload["sub"],
        refresh_token_hash=new_token_hash,
        device_info=request.headers.get("user-agent", "") if request else "",
        ip_address=request.client.host if request.client else "",
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_session)
    await db.commit()

    return {"access_token": new_access, "refresh_token": new_refresh, "token_type": "bearer"}


# ─── Current User ───────────────────────────────────────────────────

@router.get("/me")
async def get_me(request: Request, db: AsyncSession = Depends(get_db)):
    auth = request.headers.get("Authorization", "")
    token = auth.replace("Bearer ", "")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")

    result = await db.execute(select(User).where(User.id == payload["sub"]))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "id": str(user.id),
        "email": user.email,
        "name": user.name,
        "avatar": user.avatar,
        "currency": user.currency,
        "locale": user.locale,
    }


# ─── Logout (revoke all sessions) ───────────────────────────────────

@router.post("/logout")
async def logout(request: Request, db: AsyncSession = Depends(get_db)):
    """Revoke all sessions for the current user."""
    auth = request.headers.get("Authorization", "")
    token = auth.replace("Bearer ", "")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")

    await db.execute(
        update(UserSession)
        .where(UserSession.user_id == payload["sub"])
        .values(is_revoked=True, revoked_at=datetime.now(timezone.utc))
    )
    await db.commit()
    return {"ok": True, "message": "All sessions revoked"}


# ─── Internal Helpers ───────────────────────────────────────────────

async def _dev_login(db: AsyncSession):
    """Development auto-login — ONLY in development mode."""
    if settings.APP_ENV != "development":
        raise HTTPException(status_code=403, detail="Dev login only in development")

    from starlette.responses import RedirectResponse

    result = await db.execute(select(User).where(User.email == "dev@webfinance.app"))
    user = result.scalar_one_or_none()
    if not user:
        user = User(
            google_id="dev-account",
            email="dev@webfinance.app",
            name="Dev User",
            avatar=None,
        )
        db.add(user)
        await db.flush()

    token_data = {"sub": user.id, "email": user.email}
    access_token_jwt = create_access_token(token_data)
    refresh_token_jwt = create_refresh_token(token_data)
    refresh_token_hash = hash_token(refresh_token_jwt)

    session = UserSession(
        user_id=user.id,
        refresh_token_hash=refresh_token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    await db.commit()

    frontend_url = f"{settings.FRONTEND_URL}/login?access_token={access_token_jwt}&refresh_token={refresh_token_jwt}"
    return RedirectResponse(url=frontend_url)


async def _create_auth_response(
    db: AsyncSession,
    user: User,
    request: Request,
    email: str,
    name: str,
):
    """Create token pair + session after successful auth."""
    from starlette.responses import RedirectResponse

    token_data = {"sub": user.id, "email": email}
    access_token_jwt = create_access_token(token_data)
    refresh_token_jwt = create_refresh_token(token_data)
    refresh_token_hash = hash_token(refresh_token_jwt)

    session = UserSession(
        user_id=user.id,
        refresh_token_hash=refresh_token_hash,
        device_info=request.headers.get("user-agent", "") if request else "",
        ip_address=request.client.host if request.client else "",
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    await db.commit()

    frontend_url = f"{settings.FRONTEND_URL}/login?access_token={access_token_jwt}&refresh_token={refresh_token_jwt}"
    resp = RedirectResponse(url=frontend_url)
    resp.delete_cookie("oauth_state")
    return resp
