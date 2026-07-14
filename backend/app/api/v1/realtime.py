import asyncio
from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.services.sse import sse_manager
from starlette.responses import StreamingResponse
import logging

router = APIRouter()
logger = logging.getLogger("api.realtime")


@router.get("/events")
async def sse_events(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    SSE endpoint — client connects to receive real-time events.
    SECURITY: Token is accepted ONLY from Authorization header.
    Query-param token NOT supported — prevents token leakage in logs/server/Referer.
    """
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Authorization header")

    token_value = auth.replace("Bearer ", "")
    payload = verify_token(token_value)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    user_id = payload["sub"]

    # ⚠️  Security: log SSE connection for audit
    ip = request.client.host if request.client else "unknown"
    logger.info(f"SSE connect — user={user_id[:8]}... ip={ip}")

    q = sse_manager.subscribe(user_id)

    async def event_stream():
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload_data = await asyncio.wait_for(q.get(), timeout=30)
                    yield payload_data
                except asyncio.TimeoutError:
                    yield "event: ping\ndata: {}\n\n"
        finally:
            sse_manager.unsubscribe(user_id, q)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "X-Content-Type-Options": "nosniff",
        },
    )
