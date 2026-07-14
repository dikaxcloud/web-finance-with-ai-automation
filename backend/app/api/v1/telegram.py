from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token, generate_webhook_secret, encrypt_sensitive, decrypt_sensitive, hash_token
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.core.config import settings
from app.services.sse import sse_manager
from app.workers.telegram_polling import simple_parse, match_goal
from app.models.goal import SavingGoal
from app.schemas.telegram import DetectChatRequest, ConnectTelegramRequest
from datetime import datetime, timezone
import httpx
import os
import json
import logging
import asyncio

router = APIRouter()
logger = logging.getLogger("api.telegram")


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


@router.get("/default-bot")
async def get_default_bot(request: Request):
    """Return the default bot (from .env) info if none connected yet."""
    user_id = await get_current_user(request)
    token = os.getenv("TELEGRAM_BOT_TOKEN", "")
    if not token:
        return {"available": False, "message": "No default bot configured"}

    async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
        resp = await client.get(f"https://api.telegram.org/bot{token}/getMe")
        if resp.status_code != 200 or not resp.json().get("ok"):
            return {"available": False, "message": "Default bot token invalid"}
        bot = resp.json()["result"]
        return {
            "available": True,
            "bot_token": token,
            "bot_username": bot["username"],
            "bot_name": bot.get("first_name", ""),
        }


@router.post("/detect-chat")
async def detect_chat(
    data: DetectChatRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Auto-detect Chat ID from a bot token via getUpdates with long-poll retry."""
    user_id = await get_current_user(request)
    bot_token = data.bot_token

    async with httpx.AsyncClient(timeout=httpx.Timeout(30.0)) as client:
        resp = await client.get(f"https://api.telegram.org/bot{bot_token}/getMe")
        if resp.status_code != 200 or not resp.json().get("ok"):
            raise HTTPException(status_code=400, detail="Invalid bot token")
        bot_username = resp.json()["result"]["username"]

        # Hapus webhook dulu biar getUpdates bisa narik history
        await client.get(f"https://api.telegram.org/bot{bot_token}/deleteWebhook")
        await asyncio.sleep(1)

        # Poll up to 3x with long timeout to catch messages arriving NOW
        updates_data = None
        for attempt in range(3):
            try:
                updates = await client.get(
                    f"https://api.telegram.org/bot{bot_token}/getUpdates",
                    params={"timeout": 10, "limit": 10},
                    timeout=httpx.Timeout(15.0),
                )
                if updates.json().get("ok") and updates.json().get("result"):
                    updates_data = updates.json()["result"]
                    break
            except Exception:
                pass
            if attempt < 2:
                await asyncio.sleep(2)

        if not updates_data:
            return {
                "found": False,
                "bot_username": bot_username,
                "message": "Belum ada chat. Kirim pesan dulu ke @" + bot_username + " lalu coba lagi.",
            }

        chats = {}
        for update in updates_data:
            msg = update.get("message") or update.get("channel_post") or {}
            chat = msg.get("chat", {})
            if chat.get("id"):
                chat_id = str(chat["id"])
                if chat_id not in chats:
                    chats[chat_id] = {
                        "chat_id": chat_id,
                        "type": chat.get("type", "unknown"),
                        "title": chat.get("title") or chat.get("first_name", ""),
                        "username": chat.get("username", ""),
                    }

        if not chats:
            return {
                "found": False,
                "bot_username": bot_username,
                "message": "Belum ada chat ditemukan. Kirim pesan dulu ke bot lalu coba lagi.",
            }

        return {
            "found": True,
            "bot_username": bot_username,
            "chats": list(chats.values()),
            "message": f"Ditemukan {len(chats)} chat!",
        }


@router.post("/connect")
async def connect_telegram(
    data: ConnectTelegramRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    bot_token = data.bot_token
    chat_id = data.chat_id

    async with httpx.AsyncClient() as client:
        resp = await client.get(f"https://api.telegram.org/bot{bot_token}/getMe")
        if resp.status_code != 200:
            raise HTTPException(status_code=400, detail="Invalid bot token")
        bot_info = resp.json()
        if not bot_info.get("ok"):
            raise HTTPException(status_code=400, detail="Invalid bot token")
        bot_username = bot_info["result"]["username"]

    result = await db.execute(select(TelegramBot).where(TelegramBot.bot_token_hash == hash_token(bot_token)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Bot already connected")

    webhook_secret = generate_webhook_secret()

    public_url = os.getenv("PUBLIC_URL") or os.getenv("BACKEND_URL") or ""
    webhook_url = f"{public_url}/api/v1/webhooks/telegram/{webhook_secret}" if public_url else None
    webhook_ok = False

    # Always delete any existing webhook first
    async with httpx.AsyncClient() as client:
        try:
            await client.post(
                f"https://api.telegram.org/bot{bot_token}/deleteWebhook",
                timeout=10,
            )
        except Exception:
            pass

    if webhook_url:
        async with httpx.AsyncClient() as client:
            try:
                resp = await client.post(
                    f"https://api.telegram.org/bot{bot_token}/setWebhook",
                    json={"url": webhook_url, "secret_token": webhook_secret},
                    timeout=10,
                )
                webhook_ok = resp.json().get("ok", False)
            except Exception:
                webhook_ok = False

    encrypted_token = encrypt_sensitive(bot_token)

    bot = TelegramBot(
        user_id=user_id,
        bot_token=encrypted_token,
        bot_token_hash=hash_token(bot_token),
        chat_id=chat_id,
        bot_username=bot_username,
        is_active=True,
        is_verified=True,
        webhook_url=webhook_url or "polling",
        webhook_secret=webhook_secret,
    )
    db.add(bot)
    await db.commit()
    await db.refresh(bot)

    return {
        "id": str(bot.id),
        "bot_username": bot_username,
        "method": "webhook" if webhook_ok else "polling",
        "is_active": True,
        "message": "Bot terhubung! "
            + ("Webhook aktif." if webhook_ok
               else "Mode polling (webhook butuh domain publik/nGROK). "
                      "Bot akan cek pesan baru setiap 10 detik."),
    }


@router.get("/bots")
async def list_bots(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(select(TelegramBot).where(TelegramBot.user_id == user_id))
    bots = result.scalars().all()
    return [
        {
            "id": str(b.id),
            "bot_username": b.bot_username,
            "chat_id": b.chat_id,
            "is_active": b.is_active,
            "webhook_url": b.webhook_url,
        }
        for b in bots
    ]


@router.delete("/bots/{bot_id}")
async def disconnect_bot(bot_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(TelegramBot).where(TelegramBot.id == bot_id, TelegramBot.user_id == user_id)
    )
    bot = result.scalar_one_or_none()
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    if bot.webhook_url and bot.webhook_url != "polling":
        try:
            bot_token = decrypt_sensitive(bot.bot_token)
            async with httpx.AsyncClient() as client:
                await client.post(f"https://api.telegram.org/bot{bot_token}/deleteWebhook")
        except Exception as e:
            logger.warning(f"Failed to delete webhook: {e}")

    await db.delete(bot)
    await db.commit()
    return {"message": "Bot disconnected"}


@router.post("/poll")
async def poll_telegram(request: Request, db: AsyncSession = Depends(get_db)):
    """Poll Telegram for new messages — called by frontend every 15s."""
    user_id = await get_current_user(request)

    result = await db.execute(
        select(TelegramBot).where(
            TelegramBot.user_id == user_id,
            TelegramBot.is_active == True,
        )
    )
    bot = result.scalar_one_or_none()
    if not bot:
        return {"processed": 0, "message": "No active bot"}

    processed = 0
    bot_token = decrypt_sensitive(bot.bot_token)
    async with httpx.AsyncClient() as client:
        # Use update_id tracking to avoid re-processing old messages
        offset = bot.last_update_id + 1 if bot.last_update_id else None
        params = {"timeout": 5}
        if offset:
            params["offset"] = offset

        resp = await client.get(
            f"https://api.telegram.org/bot{bot_token}/getUpdates",
            params=params,
        )
        if not resp.json().get("ok"):
            return {"processed": 0, "error": "Telegram API error"}

        for update in resp.json().get("result", []):
            msg = update.get("message", {})
            text = msg.get("text", "")
            msg_id = msg.get("message_id")
            chat_id = str(msg.get("chat", {}).get("id", ""))
            msg_date = msg.get("date", 0)

            if not text or not msg_id or chat_id != bot.chat_id:
                continue

            now_ts = datetime.now(timezone.utc).timestamp()
            if msg_date and (now_ts - msg_date) > 30:
                continue

            existing = await db.execute(
                select(TelegramMessage).where(
                    TelegramMessage.bot_id == bot.id,
                    TelegramMessage.message_id == msg_id,
                )
            )
            if existing.scalar_one_or_none():
                continue

            try:
                t = text.lower().strip()

                # ─── BUDGET DETECTION ───
                if any(w in t for w in ["budget", "anggaran", "buget", "budgeting"]):
                    import re
                    from app.models.transaction import Budget as BudgetModel
                    bud_text = re.sub(r"(buat|bikin|set|setting|simpan|tambah|add|create)\s*(budget|anggaran|buget|budgeting)?\s*", "", text, flags=re.IGNORECASE)
                    bud_text = bud_text.strip().strip(",;:-–").strip()
                    bud_amount = 0
                    for pat, mult in [(r"(\d+)\s*(?:jt|juta)", 1_000_000), (r"(\d+)\s*(?:rb|ribu|ratus)", 1_000)]:
                        m = re.search(pat, bud_text.lower())
                        if m: bud_amount = int(m.group(1)) * mult; bud_text = re.sub(pat, "", bud_text, flags=re.IGNORECASE); break
                    if bud_amount == 0:
                        nums = re.findall(r"(\d[\d.]*)", bud_text)
                        for n in nums: bud_amount = max(bud_amount, int(n.replace(".", "")))
                    if bud_amount == 0:
                        m = re.search(r"rp\s*(\d[\d.]*)", bud_text, re.IGNORECASE)
                        if m: bud_amount = int(m.group(1).replace(".", ""))
                    bud_cat = re.sub(r"\d[\d.]*\s*(jt|juta|rb|ribu|ratus|k)?\s*", "", bud_text, flags=re.IGNORECASE)
                    bud_cat = re.sub(r"rp\s*", "", bud_cat, flags=re.IGNORECASE)
                    bud_cat = re.sub(r"\s+", " ", bud_cat).strip().strip(",-–").strip().title()
                    if bud_cat and 0 < bud_amount <= 9_999_999_999:
                        existing_r = await db.execute(select(BudgetModel).where(BudgetModel.user_id == bot.user_id, BudgetModel.category_name == bud_cat))
                        existing = existing_r.scalar_one_or_none()
                        if existing:
                            existing.amount = bud_amount
                            reply = f"✏️ Budget {bud_cat} diupdate jadi Rp{bud_amount:,.0f}"
                        else:
                            budget = BudgetModel(user_id=bot.user_id, category_name=bud_cat, amount=bud_amount, start_date=datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0), period="monthly")
                            db.add(budget)
                            reply = f"✅ Budget {bud_cat} Rp{bud_amount:,.0f} berhasil dibuat!"
                        msg_rec = TelegramMessage(bot_id=bot.id, message_id=msg_id, text=text, parsed_data={"type":"budget","category":bud_cat,"amount":bud_amount}, is_processed=True)
                        db.add(msg_rec); bot.last_sync_at = datetime.now(timezone.utc); await db.commit()
                        await sse_manager.publish(bot.user_id, "transaction:created", {"type":"budget"})
                        await client.post(f"https://api.telegram.org/bot{bot_token}/sendMessage", json={"chat_id": chat_id, "text": reply})
                        processed += 1
                        continue
                    else:
                        await client.post(f"https://api.telegram.org/bot{bot_token}/sendMessage", json={"chat_id": chat_id, "text": "Contoh: 'budget makanan 500 ribu' atau 'budget transportasi 1jt'"})
                        continue

                parsed = simple_parse(text)

                if parsed.get("amount"):
                    goal_id = None
                    current_amount = 0
                    target_amount = 0
                    if parsed.get("type") == "saving":
                        match = await match_goal(db, bot.user_id, parsed.get("goal_keywords") or [])
                        goal_name = parsed.get("goal_name")
                        goal = None
                        if not match and goal_name:
                            goal = SavingGoal(
                                user_id=bot.user_id,
                                name=goal_name,
                                target_amount=parsed["amount"] * 3,
                                current_amount=0,
                                category="general",
                            )
                            db.add(goal)
                            await db.flush()
                        elif match:
                            goal = match
                        if goal:
                            if goal.is_completed:
                                goal.is_completed = False
                            goal.current_amount += parsed["amount"]
                            if goal.current_amount >= goal.target_amount:
                                goal.is_completed = True
                            goal_id = str(goal.id)
                            current_amount, target_amount = goal.current_amount, goal.target_amount

                    txn = Transaction(
                        user_id=bot.user_id,
                        type=parsed["type"],
                        amount=parsed["amount"],
                        description=parsed.get("description", text[:200]),
                        category_name=parsed.get("category"),
                        source="telegram",
                        transaction_date=datetime.now(timezone.utc),
                        currency="IDR",
                    )
                    db.add(txn)
                    await db.flush()

                    msg_rec = TelegramMessage(
                        bot_id=bot.id,
                        message_id=msg_id,
                        text=text,
                        parsed_data=parsed,
                        transaction_id=txn.id,
                        is_processed=True,
                    )
                    db.add(msg_rec)
                    bot.last_sync_at = datetime.now(timezone.utc)

                    await db.commit()
                    processed += 1

                    await sse_manager.publish(bot.user_id, "transaction:created", {
                        "id": str(txn.id),
                        "type": txn.type,
                        "amount": txn.amount,
                        "description": txn.description,
                        "category_name": txn.category_name,
                        "source": "telegram",
                    })

                    if parsed["type"] == "saving":
                        type_label = "Tabungan"
                    elif parsed["type"] == "income":
                        type_label = "Pemasukan"
                    else:
                        type_label = "Pengeluaran"
                    reply = (
                        f"Tercatat! Rp{parsed['amount']:,.0f} | "
                        f"{type_label} | "
                        f"{parsed.get('description', text)}"
                    )
                    if parsed.get("category"):
                        reply += f" | Kategori: {parsed['category']}"
                    if goal_id:
                        reply += f"\n🎯 Goal: {goal.name} (Rp{current_amount:,.0f} / Rp{target_amount:,.0f})"

                    await client.post(
                        f"https://api.telegram.org/bot{bot_token}/sendMessage",
                        json={"chat_id": chat_id, "text": reply},
                    )
            except Exception as e:
                await db.rollback()
                logger.warning(f"Poll processing error: {e}")
                continue

        # Save offset so we don't re-process old updates
        if resp.json().get("result"):
            max_id = max(u["update_id"] for u in resp.json()["result"])
            if max_id > (bot.last_update_id or 0):
                bot.last_update_id = max_id
                await db.commit()

    return {"processed": processed}
