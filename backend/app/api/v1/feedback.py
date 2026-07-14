import smtplib
import ssl
from email.message import EmailMessage
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.db import get_db
from app.core.security import verify_token
from app.models.user import User
from app.schemas.telegram import FeedbackIn
import logging

router = APIRouter()
logger = logging.getLogger("api.feedback")


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


@router.post("/")
async def send_feedback(
    data: FeedbackIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)

    result = await db.execute(select(User.email).where(User.id == user_id))
    row = result.scalar_one_or_none()
    user_email = row if row else "unknown@user.com"

    if not settings.SMTP_USER or not settings.SMTP_PASSWORD or not settings.SMTP_FEEDBACK_TO:
        logger.info(f"Feedback from {user_id} ({user_email}): {data.message}")
        return {"ok": True, "note": "logged"}

    msg = EmailMessage()
    msg["Subject"] = f"[WebFinance Feedback] dari {user_email}"
    msg["From"] = settings.SMTP_USER
    msg["To"] = settings.SMTP_FEEDBACK_TO
    msg.set_content(
        f"Dari: {user_email} (ID: {user_id})\n"
        f"Pesan:\n{data.message}\n"
    )

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as s:
            s.starttls(context=context)
            s.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            s.send_message(msg)
    except Exception as e:
        logger.error(f"SMTP error: {e}")
        raise HTTPException(status_code=500, detail="Gagal mengirim laporan.")

    return {"ok": True}
