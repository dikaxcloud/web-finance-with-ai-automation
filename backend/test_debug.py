"""Debug why polling worker fails silently."""
import asyncio
import traceback
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.workers.telegram_polling import simple_parse
from datetime import datetime, timezone

TOKEN = "8690855589:AAH_QQmK41TQSjxm5bKBc-PY2yj0llh2kFE"

async def test():
    async with async_session() as db:
        result = await db.execute(select(TelegramBot).where(TelegramBot.chat_id == "8404114198"))
        bot = result.scalar_one_or_none()
        if not bot:
            print("NO BOT")
            return

        text = "Gw abis jajan 50 ribu"
        parsed = simple_parse(text)
        print(f"Parsed: {parsed}")

        # Check amount
        if parsed.get("amount"):
            print(f"Amount found: {parsed['amount']}")
            txn = Transaction(
                user_id=bot.user_id,
                type=parsed["type"],
                amount=parsed["amount"],
                description=parsed.get("description", text[:200]),
                category_name=parsed.get("category", "Lainnya"),
                transaction_date=datetime.now(timezone.utc),
                currency="IDR",
            )
            db.add(txn)
            await db.flush()
            print(f"TXN flushed: {txn.id}")

            msg_rec = TelegramMessage(
                bot_id=bot.id,
                message_id=59,
                text=text,
                parsed_data=parsed,
                transaction_id=txn.id,
                is_processed=True,
            )
            db.add(msg_rec)
            await db.commit()
            print("DB commit OK")

            import httpx
            async with httpx.AsyncClient() as client:
                reply = f"Test: Rp{parsed['amount']:,.0f} tercatat"
                r = await client.post(
                    f"https://api.telegram.org/bot{TOKEN}/sendMessage",
                    json={"chat_id": "8404114198", "text": reply},
                    timeout=10,
                )
                print(f"Reply: {r.json().get('ok')}")
        else:
            print("NO AMOUNT FOUND")

if __name__ == "__main__":
    asyncio.run(test())
