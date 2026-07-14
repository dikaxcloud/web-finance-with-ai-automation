"""
Reminder scheduler — checks every 60 minutes for due reminders and sends Telegram notifications.
Also checks Bills nearing due date.
SECURITY: decrypts bot tokens before sending to Telegram API.
Uses in-memory decryption only — never logs raw tokens.
"""
import asyncio
import httpx
import logging
from datetime import datetime, timezone, date
from sqlalchemy import select
from app.core.db import async_session as get_session
from app.core.security import decrypt_sensitive
from app.models.reminder import Reminder
from app.models.bill import Bill
from app.models.telegram import TelegramBot

logger = logging.getLogger("reminder-scheduler")

CHECK_INTERVAL = 3600  # 60 minutes


async def notify_user(db, user_id: str, message: str):
    """Send Telegram notification to user.
    SECURITY: decrypt the bot token before use — never log it.
    """
    bot_res = await db.execute(
        select(TelegramBot).where(
            TelegramBot.user_id == user_id,
            TelegramBot.is_active == True,
        )
    )
    bot = bot_res.scalar_one_or_none()
    if not bot:
        return

    # ── Decrypt the bot token ──
    try:
        plain_token = decrypt_sensitive(bot.bot_token)
    except Exception as e:
        logger.error(f"Failed to decrypt bot token for user {user_id}: {e}")
        return

    try:
        async with httpx.AsyncClient() as client:
            await client.post(
                f"https://api.telegram.org/bot{plain_token}/sendMessage",
                json={"chat_id": bot.chat_id, "text": message},
                timeout=10,
            )
    except Exception as e:
        logger.error(f"Failed to send notification to user {user_id}: {e}")
    finally:
        # Clear token reference from memory as soon as possible
        plain_token = None


async def check_reminders():
    """Check all active reminders and send notifications if due."""
    try:
        async with get_session() as db:
            now = datetime.now(timezone.utc)
            today = date.today()
            current_day = today.day
            current_month = today.month
            current_year = today.year

            # ── Check Reminders ──
            result = await db.execute(
                select(Reminder).where(Reminder.is_active == True)
            )
            for reminder in result.scalars().all():
                should_trigger = False

                if reminder.reminder_type == "monthly" and reminder.day_of_month:
                    if current_day >= reminder.day_of_month:
                        if reminder.last_triggered is None:
                            should_trigger = True
                        else:
                            last = reminder.last_triggered
                            if last.month != current_month or last.year != current_year:
                                should_trigger = True
                elif reminder.reminder_type == "one_time" and reminder.due_date:
                    if now >= reminder.due_date and reminder.last_triggered is None:
                        should_trigger = True

                if should_trigger:
                    msg = f"Pengingat: {reminder.title}"
                    if reminder.amount > 0:
                        msg += f" sebesar Rp{reminder.amount:,.0f}"
                    if reminder.category:
                        msg += f"\nKategori: {reminder.category}"
                    msg += "\n\nKetik 'catat bayar ...' untuk mencatat."
                    await notify_user(db, reminder.user_id, msg)
                    reminder.last_triggered = now
                    await db.commit()

            # ── Check Bills — remind 3 days before due date ──
            result = await db.execute(
                select(Bill).where(Bill.is_paid == False)
            )
            for bill in result.scalars().all():
                if bill.due_date and bill.due_date >= current_day - 3 and bill.due_date <= current_day + 2:
                    msg = f"🧾 Tagihan {bill.name} sebesar Rp{bill.amount:,.0f} akan jatuh tempo tgl {bill.due_date}!"
                    if current_day >= bill.due_date:
                        msg = f"⚠️ Tagihan {bill.name} Rp{bill.amount:,.0f} belum dibayar! Jatuh tempo tgl {bill.due_date}."
                    msg += "\n\nKetik 'catat bayar {bill.name}' kalo udah bayar ✅"
                    await notify_user(db, bill.user_id, msg)

    except Exception as e:
        logger.error(f"Reminder check error: {e}")


async def run_reminder_scheduler():
    """Main reminder scheduler loop."""
    logger.info("=== Reminder scheduler started ===")
    while True:
        await check_reminders()
        await asyncio.sleep(CHECK_INTERVAL)
