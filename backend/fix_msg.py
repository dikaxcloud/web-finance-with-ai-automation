import sys; sys.path.insert(0,'.')
import asyncio
from sqlalchemy import select, delete
from app.core.db import async_session
from app.models.telegram import TelegramMessage, TelegramBot
from app.models.transaction import Transaction
from app.models.goal import SavingGoal

async def fix():
    async with async_session() as db:
        # Find the message
        r = await db.execute(select(TelegramMessage).where(
            TelegramMessage.message_id == 115,
            TelegramMessage.text == "gw mau nabung 2 juta buat beli hp ipong",
        ))
        msgs = r.scalars().all()
        print(f"Found {len(msgs)} messages with message_id=115")

        for m in msgs:
            print(f"  msg id={m.id}, text={m.text[:40]}, txn_id={m.transaction_id}")
            # Delete transaction if exists
            if m.transaction_id:
                await db.execute(delete(Transaction).where(Transaction.id == m.transaction_id))
            # Delete message
            await db.delete(m)

        # Delete any dummy goals
        await db.execute(delete(SavingGoal).where(SavingGoal.name.ilike("Beli Hp%")))

        await db.commit()
        print("Deleted message, transaction & goals")

        # Verify
        r = await db.execute(select(TelegramMessage).where(TelegramMessage.message_id == 115))
        print(f"After cleanup - messages with msg_id=115: {r.scalars().all()}")

asyncio.run(fix())
