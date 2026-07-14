"""Process a specific message directly."""
import asyncio
import httpx
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.workers.telegram_polling import simple_parse
from datetime import datetime, timezone

TOKEN = "8690855589:AAH_QQmK41TQSjxm5bKBc-PY2yj0llh2kFE"

async def process():
    async with async_session() as db:
        result = await db.execute(select(TelegramBot).where(TelegramBot.chat_id == "8404114198"))
        bot = result.scalar_one_or_none()
        if not bot:
            print("Bot not found")
            return

        # Check if message 17 already processed
        existing = await db.execute(
            select(TelegramMessage).where(
                TelegramMessage.bot_id == bot.id,
                TelegramMessage.message_id == 17,
            )
        )
        if existing.scalar_one_or_none():
            print("Already processed, deleting to retry...")
            await db.execute(
                TelegramMessage.__table__.delete().where(TelegramMessage.message_id == 17)
            )
            # Also delete any transaction created
            await db.execute(
                Transaction.__table__.delete().where(
                    Transaction.description == "gaji"
                )
            )
            await db.commit()
            print("Deleted old records")

        async with httpx.AsyncClient() as client:
            # Parse
            text = "pemasukan 5 juta gaji"
            parsed = simple_parse(text)
            print(f"Parsed: {parsed}")

            if parsed.get("amount"):
                txn = Transaction(
                    user_id=bot.user_id,
                    type=parsed["type"],
                    amount=parsed["amount"],
                    description=parsed.get("description", text[:200]),
                    category_name=parsed.get("category"),
                    transaction_date=datetime.now(timezone.utc),
                    currency="IDR",
                )
                db.add(txn)
                await db.flush()

                msg_rec = TelegramMessage(
                    bot_id=bot.id,
                    message_id=17,
                    text=text,
                    parsed_data=parsed,
                    transaction_id=txn.id,
                    is_processed=True,
                )
                db.add(msg_rec)
                bot.last_sync_at = datetime.now(timezone.utc)
                await db.commit()
                print(f"Transaction created: {txn.id}")

                reply = (
                    f"Tercatat! Rp{parsed['amount']:,.0f} | "
                    f"{'Pemasukan' if parsed['type'] == 'income' else 'Pengeluaran'} | "
                    f"{parsed.get('description', text)}"
                )
                if parsed.get("category"):
                    reply += f" | Kategori: {parsed['category']}"

                r = await client.post(
                    f"https://api.telegram.org/bot{TOKEN}/sendMessage",
                    json={"chat_id": "8404114198", "text": reply},
                )
                print(f"Reply sent: {r.json().get('ok')}")
            else:
                print("Parse failed")
                r = await client.post(
                    f"https://api.telegram.org/bot{TOKEN}/sendMessage",
                    json={
                        "chat_id": "8404114198",
                        "text": "Maaf, saya tidak bisa memahami pesan ini.",
                    },
                )
                print(f"Reply sent: {r.json().get('ok')}")

if __name__ == "__main__":
    asyncio.run(process())
