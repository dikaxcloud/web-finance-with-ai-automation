import sys; sys.path.insert(0,'.')
import asyncio, httpx
from sqlalchemy import select, delete
from datetime import datetime, timezone
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.goal import SavingGoal
from app.models.transaction import Transaction
from app.workers.telegram_polling import simple_parse

async def force_process():
    async with async_session() as db:
        r = await db.execute(select(TelegramBot).where(TelegramBot.is_active == True))
        bot = r.scalar_one_or_none()
        if not bot:
            print("No active bot")
            return

        async with httpx.AsyncClient() as client:
            # Use specific update_id offset to get msg 115 (update_id=375250810)
            resp = await client.get(
                f"https://api.telegram.org/bot{bot.bot_token}/getUpdates",
                params={"offset": 375250810, "timeout": 5},
            )
            data = resp.json()
            if not data.get("ok"):
                print("Telegram API error")
                return

            print(f"Got {len(data.get('result', []))} updates")

            for update in data.get("result", []):
                msg = update.get("message", {})
                text = msg.get("text", "")
                msg_id = msg.get("message_id")
                update_id = update.get("update_id")
                chat_id = str(msg.get("chat", {}).get("id", ""))

                print(f"  update_id={update_id}, msg_id={msg_id}, text='{text[:60]}'")

                if not text or not msg_id or chat_id != bot.chat_id:
                    print(f"    skip: no text or chat mismatch")
                    continue

                existing = await db.execute(
                    select(TelegramMessage).where(
                        TelegramMessage.bot_id == bot.id,
                        TelegramMessage.message_id == msg_id,
                    )
                )
                if existing.scalar_one_or_none():
                    print(f"    already in DB, skip")
                    continue

                parsed = simple_parse(text)
                print(f"    parsed: {parsed}")

                if not parsed.get("amount"):
                    continue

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
                        print(f"    created goal: {goal_name}, target: Rp{goal.target_amount:,.0f}")
                    goal.current_amount += parsed["amount"]
                    if goal.current_amount >= goal.target_amount:
                        goal.is_completed = True
                    goal_id = str(goal.id)
                    print(f"    goal progress: Rp{goal.current_amount:,.0f} / Rp{goal.target_amount:,.0f}")

                # Create transaction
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

                # Reply
                emoji = {"saving": "🏦", "income": "📈", "expense": "💸"}
                label = {"saving": "Tabungan", "income": "Pemasukan", "expense": "Pengeluaran"}
                reply = f"{emoji.get(parsed['type'], '💸')} {label.get(parsed['type'], '')}: Rp{parsed['amount']:,.0f}\n{parsed.get('description', text)}"
                if parsed.get("category"):
                    reply += f"\nKategori: {parsed['category']}"
                if goal_id:
                    reply += f"\n🎯 Goal: {parsed['goal_name']} (progress: Rp{goal.current_amount:,.0f} / Rp{goal.target_amount:,.0f})"

                await client.post(
                    f"https://api.telegram.org/bot{bot.bot_token}/sendMessage",
                    json={"chat_id": chat_id, "text": reply},
                )
                print(f"    replied OK")

asyncio.run(force_process())
