import sys; sys.path.insert(0,'.')
import asyncio, httpx
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage

async def debug():
    async with async_session() as db:
        r = await db.execute(select(TelegramBot).where(TelegramBot.is_active == True))
        bot = r.scalar_one_or_none()
        if not bot:
            print("No active bot")
            return
        print(f"Bot: {bot.bot_username}, chat_id={bot.chat_id}, user_id={bot.user_id}")

        r = await db.execute(select(TelegramMessage).where(TelegramMessage.message_id == 115))
        msg = r.scalar_one_or_none()
        print(f"Existing msg 115 in DB: {msg}")

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"https://api.telegram.org/bot{bot.bot_token}/getUpdates",
                params={"offset": -1, "timeout": 5},
            )
            data = resp.json()
            print(f"Telegram updates count: {len(data.get('result', []))}")
            for update in data.get("result", []):
                m = update.get("message", {})
                mid = m.get("message_id")
                text = m.get("text", "")
                cid = str(m.get("chat", {}).get("id", ""))
                print(f"  msg_id={mid}, text='{text[:50]}', chat_id={cid}")
                print(f"  matches bot chat_id? {cid == bot.chat_id}")

asyncio.run(debug())
