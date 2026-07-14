import sys; sys.path.insert(0,'.')
import asyncio
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramMessage

async def check():
    async with async_session() as db:
        r = await db.execute(select(TelegramMessage))
        msgs = r.scalars().all()
        print(f"Total messages in DB: {len(msgs)}")
        for m in msgs:
            print(f"  id={m.id}, msg_id={m.message_id}, bot_id={m.bot_id}, text={m.text[:40]}")
        # Also check the per-msg_id filter
        r = await db.execute(
            select(TelegramMessage).where(
                TelegramMessage.message_id == 115
            )
        )
        print(f"\nDirect filter msg_id=115: {r.scalars().all()}")

asyncio.run(check())
