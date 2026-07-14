from fastapi import APIRouter, Request, HTTPException, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.core.config import settings
from app.services.sse import sse_manager
from datetime import datetime, timezone
from openai import AsyncOpenAI
import json
import hmac
import hashlib
import logging

router = APIRouter()
logger = logging.getLogger("webhooks")

ai_client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None

# ─── Max age for Telegram message to prevent replay attacks ──────────
MAX_MESSAGE_AGE_SECONDS = 30


def _verify_telegram_timestamp(body: dict, max_age_seconds: int = MAX_MESSAGE_AGE_SECONDS) -> None:
    """Cegah replay attack — tolak pesan dengan timestamp > max_age_seconds dari sekarang."""
    msg = body.get("message", {}) or body.get("edited_message", {})
    msg_date = msg.get("date")
    if msg_date:
        now = datetime.now(timezone.utc).timestamp()
        age = now - msg_date
        if age > max_age_seconds:
            raise HTTPException(status_code=403, detail="Message too old — possible replay")


@router.post("/telegram/{secret}")
async def telegram_webhook(secret: str, request: Request, db: AsyncSession = Depends(get_db)):
    """
    Telegram webhook — called by Telegram when new messages arrive.
    Security:
    - Bot lookup by webhook_secret (random, not guessable)
    - X-Telegram-Bot-Api-Secret-Token header validation
    - Replay attack protection via timestamp
    - Idempotency via message_id deduplication
    """
    if not secret or len(secret) < 10:
        raise HTTPException(status_code=404, detail="Not found")

    # Lookup bot by webhook secret (constant-time comparison not needed for random tokens)
    result = await db.execute(select(TelegramBot).where(TelegramBot.webhook_secret == secret))
    bot = result.scalar_one_or_none()
    if not bot or not bot.is_active:
        return Response(status_code=404)

    # ── Validate X-Telegram-Bot-Api-Secret-Token ──
    secret_token = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    if not secret_token:
        raise HTTPException(status_code=401, detail="Missing X-Telegram-Bot-Api-Secret-Token")

    # Constant-time comparison for the secret token
    if not hmac.compare_digest(secret_token, secret):
        raise HTTPException(status_code=401, detail="Invalid X-Telegram-Bot-Api-Secret-Token")

    body = await request.json()

    # ⏱️ Replay protection: reject messages older than N seconds
    _verify_telegram_timestamp(body)

    message = body.get("message") or body.get("edited_message") or {}
    text = message.get("text", "")
    message_id = message.get("message_id")
    chat_id = str(message.get("chat", {}).get("id", ""))
    msg_date = message.get("date", 0)

    if not text or not message_id:
        return {"ok": True}

    # Only process messages from the registered chat
    if chat_id != bot.chat_id:
        return {"ok": True}

    # 🛡️ Idempotent: cegah duplicate processing by message_id
    existing = await db.execute(
        select(TelegramMessage).where(
            TelegramMessage.bot_id == bot.id,
            TelegramMessage.message_id == message_id,
        )
    )
    if existing.scalar_one_or_none():
        return {"ok": True, "duplicate": True}

    parsed = {}
    transaction_id = None

    if ai_client and text:
        try:
            response = await ai_client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[
                    {"role": "system", "content": "Parse financial transaction. Respond with JSON."},
                    {"role": "user", "content": f'Parse this Indonesian financial text: "{text}"\n'
                                               f'Respond: {{"type":"income|expense|saving","amount":number,"description":"string","category":"string"}}\n'
                                               f'Categories: Makanan,Transportasi,Tagihan,Belanja,Hiburan,Kesehatan,Pendidikan,Tabungan,Gaji,Investasi,Hadiah,Lainnya\n'
                                               f'Use type="saving" with category="Tabungan" for menabung/nabung/simpan/menyimpan.'},
                ],
                response_format={"type": "json_object"},
                max_tokens=200,
            )
            parsed = json.loads(response.choices[0].message.content)
            if parsed.get("amount"):
                txn = Transaction(
                    user_id=bot.user_id,
                    type=parsed.get("type", "expense"),
                    amount=parsed["amount"],
                    description=parsed.get("description", text[:200]),
                    category_name=parsed.get("category", "Lainnya"),
                    source="telegram",
                    transaction_date=datetime.now(timezone.utc),
                    currency="IDR",
                )
                db.add(txn)
                await db.flush()
                transaction_id = txn.id
                await sse_manager.publish(bot.user_id, "transaction:created", {
                    "id": str(txn.id),
                    "type": txn.type,
                    "amount": txn.amount,
                    "description": txn.description,
                    "category_name": txn.category_name,
                    "source": "telegram",
                })
        except Exception:
            parsed = {"error": "parse_failed"}

    msg = TelegramMessage(
        bot_id=bot.id,
        message_id=message_id,
        text=text,
        parsed_data=parsed,
        ai_response=str(parsed),
        transaction_id=transaction_id,
        is_processed=True,
        created_at=datetime.fromtimestamp(msg_date, tz=timezone.utc),
    )
    db.add(msg)
    bot.last_sync_at = datetime.now(timezone.utc)
    await db.commit()

    return {"ok": True}
