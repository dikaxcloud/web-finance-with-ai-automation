"""Debug full polling flow manually."""
import asyncio
import httpx
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.workers.telegram_polling import simple_parse
from datetime import datetime, timezone


async def test():
    async with async_session() as db:
        result = await db.execute(select(TelegramBot).where(TelegramBot.is_active == True))
        bot = result.scalar_one_or_none()
        if not bot:
            print("NO BOT IN DB")
            return

        print(f"Bot: {bot.bot_username}, chat_id={bot.chat_id}")

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"https://api.telegram.org/bot{bot.bot_token}/getUpdates",
                params={"offset": -1, "timeout": 5},
            )
            data = resp.json()
            print(f"API ok: {data.get('ok')}")

            if not data.get("result"):
                print("No messages")
                return

            for update in data["result"]:
                msg = update.get("message", {})
                text = msg.get("text", "")
                chat_id = str(msg.get("chat", {}).get("id", ""))
                msg_id = msg.get("message_id")

                print(f"Msg: {text}")
                print(f"Chat: {chat_id} vs bot: {bot.chat_id} match={chat_id == bot.chat_id}")

                if chat_id != bot.chat_id:
                    continue

                existing = await db.execute(
                    select(TelegramMessage).where(
                        TelegramMessage.bot_id == bot.id,
                        TelegramMessage.message_id == msg_id,
                    )
                )
                if existing.scalar_one_or_none():
                    print("Already processed")
                    continue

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
                        message_id=msg_id,
                        text=text,
                        parsed_data=parsed,
                        transaction_id=txn.id,
                        is_processed=True,
                    )
                    db.add(msg_rec)
                    bot.last_sync_at = datetime.now(timezone.utc)
                    await db.commit()

                    reply = f"Test from backend: Rp{parsed['amount']:,.0f} tercatat!"
                    await client.post(
                        f"https://api.telegram.org/bot{bot.bot_token}/sendMessage",
                        json={"chat_id": chat_id, "text": reply},
                    )
                    print("Reply sent OK")
                else:
                    print("Parse failed")
                    await client.post(
                        f"https://api.telegram.org/bot{bot.bot_token}/sendMessage",
                        json={"chat_id": chat_id, "text": "Parse gagal"},
                    )


if __name__ == "__main__":
    asyncio.run(test())
