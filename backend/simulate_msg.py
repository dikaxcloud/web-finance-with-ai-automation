"""Send a message as if from the user to the bot, then immediately process it."""
import sys; sys.path.insert(0,'.')
import asyncio, httpx
from sqlalchemy import select, delete
from datetime import datetime, timezone
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.goal import SavingGoal
from app.models.transaction import Transaction
from app.workers.telegram_polling import simple_parse

async def simulate():
    test_text = "gw mau nabung 5 juta buat beli ps5"

    async with async_session() as db:
        r = await db.execute(select(TelegramBot).where(TelegramBot.is_active == True))
        bot = r.scalar_one_or_none()
        if not bot:
            print("No active bot")
            return

        # First, clean any stale msg from previous runs
        await db.execute(delete(TelegramMessage).where(TelegramMessage.text == test_text))
        await db.execute(delete(SavingGoal).where(SavingGoal.name.ilike("Beli Ps5")))
        await db.commit()

        parsed = simple_parse(test_text)
        print(f"Parsed: {parsed}")

        if not parsed.get("amount"):
            print("No amount parsed")
            return

        # Saving goal
        goal_id = None
        if parsed.get("type") == "saving" and parsed.get("goal_name"):
            goal_name = parsed["goal_name"]
            rg = await db.execute(
                select(SavingGoal).where(
                    SavingGoal.user_id == bot.user_id,
                    SavingGoal.name.ilike(goal_name),
                    SavingGoal.is_completed == False,
                ).limit(1)
            )
            goal = rg.scalar_one_or_none()
            if not goal:
                goal = SavingGoal(
                    user_id=bot.user_id,
                    name=goal_name,
                    target_amount=parsed["amount"] * 3,
                    current_amount=0,
                    category="general",
                )
                db.add(goal)
                await db.flush()
                print(f"Created goal: {goal_name}, target: Rp{goal.target_amount:,.0f}")
            goal.current_amount += parsed["amount"]
            if goal.current_amount >= goal.target_amount:
                goal.is_completed = True
            goal_id = str(goal.id)
            print(f"Goal progress: Rp{goal.current_amount:,.0f} / Rp{goal.target_amount:,.0f}")

        # Create transaction
        txn = Transaction(
            user_id=bot.user_id,
            type=parsed["type"],
            amount=parsed["amount"],
            description=parsed.get("description", test_text[:200]),
            category_name=parsed.get("category", "Lainnya"),
            transaction_date=datetime.now(timezone.utc),
            currency="IDR",
        )
        db.add(txn)
        await db.commit()
        print(f"Created transaction: {txn.id}, type={txn.type}, amount={txn.amount}")

        emoji = {"saving": "🏦", "income": "📈", "expense": "💸"}
        label = {"saving": "Tabungan", "income": "Pemasukan", "expense": "Pengeluaran"}
        reply = f"{emoji.get(parsed['type'], '💸')} {label.get(parsed['type'], '')}: Rp{parsed['amount']:,.0f}\n{parsed.get('description', test_text)}"
        if parsed.get("category"):
            reply += f"\nKategori: {parsed['category']}"
        if goal_id:
            reply += f"\n🎯 Goal: {parsed['goal_name']} (progress: Rp{goal.current_amount:,.0f} / Rp{goal.target_amount:,.0f})"

        print(f"\nReply:\n{reply}")

asyncio.run(simulate())
