from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.bill import Bill
from app.models.reminder import Reminder
from app.models.goal import SavingGoal
from app.models.transaction import Transaction
from datetime import datetime, timezone, date
from typing import Optional

router = APIRouter()


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


@router.get("/events")
async def get_calendar_events(
    request: Request,
    month: Optional[int] = None,
    year: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    today = date.today()
    m = month or today.month
    y = year or today.year

    events = []

    # ─── Bills ───
    result = await db.execute(
        select(Bill).where(Bill.user_id == user_id).order_by(Bill.due_date)
    )
    for b in result.scalars().all():
        b.auto_reset()
        events.append({
            "id": str(b.id),
            "type": "bill",
            "title": b.name,
            "amount": b.amount,
            "category": b.category,
            "day": b.due_date,
            "is_paid": b.is_paid,
            "icon": "📄",
        })

    # ─── Reminders ───
    result = await db.execute(
        select(Reminder).where(
            Reminder.user_id == user_id,
            Reminder.is_active == True,
        )
    )
    for r in result.scalars().all():
        if r.day_of_month:
            events.append({
                "id": str(r.id),
                "type": "reminder",
                "title": r.title,
                "amount": r.amount,
                "category": r.category or "Lainnya",
                "day": r.day_of_month,
                "is_paid": False,
                "icon": "🔔",
            })

    # ─── Goals with deadlines this month ───
    result = await db.execute(
        select(SavingGoal).where(
            SavingGoal.user_id == user_id,
            SavingGoal.is_completed == False,
        )
    )
    for g in result.scalars().all():
        if g.deadline:
            d = g.deadline
            if d.year == y and d.month == m:
                events.append({
                    "id": str(g.id),
                    "type": "goal",
                    "title": f"🎯 {g.name}",
                    "amount": g.target_amount - g.current_amount,
                    "category": "Tabungan",
                    "day": d.day,
                    "is_paid": False,
                    "icon": "🎯",
                })

    # ─── Recurring transactions this month (by pattern) ───
    result = await db.execute(
        select(Transaction).where(
            Transaction.user_id == user_id,
            Transaction.is_recurring == True,
        )
    )
    for t in result.scalars().all():
        d = t.transaction_date
        if d.month == m:  # show on original day
            icon = "📈" if t.type == "income" else "💸"
            events.append({
                "id": str(t.id),
                "type": "transaction",
                "title": t.description[:60],
                "amount": t.amount,
                "category": t.category_name or "Lainnya",
                "day": d.day,
                "is_paid": t.type == "income",
                "icon": icon,
            })

    await db.commit()
    return events
