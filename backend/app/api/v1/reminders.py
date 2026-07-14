from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.reminder import Reminder
from app.schemas.common import ReminderCreate
from datetime import datetime, timezone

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


@router.get("/")
async def list_reminders(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Reminder).where(
            Reminder.user_id == user_id,
            Reminder.is_active == True,
        ).order_by(Reminder.created_at.desc())
    )
    reminders = result.scalars().all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "amount": r.amount,
            "category": r.category,
            "reminder_type": r.reminder_type,
            "day_of_month": r.day_of_month,
            "due_date": r.due_date.isoformat() if r.due_date else None,
            "is_active": r.is_active,
            "last_triggered": r.last_triggered.isoformat() if r.last_triggered else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in reminders
    ]


@router.post("/")
async def create_reminder(data: ReminderCreate, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)

    due_date = None
    if data.due_date:
        try:
            due_date = datetime.fromisoformat(data.due_date)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid due_date format")

    reminder = Reminder(
        user_id=user_id,
        title=data.title,
        description=data.description,
        amount=data.amount,
        category=data.category,
        reminder_type=data.reminder_type,
        day_of_month=data.day_of_month,
        due_date=due_date,
    )
    db.add(reminder)
    await db.commit()
    await db.refresh(reminder)
    return {"id": reminder.id}


@router.put("/{reminder_id}/toggle")
async def toggle_reminder(reminder_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Reminder).where(Reminder.id == reminder_id, Reminder.user_id == user_id)
    )
    reminder = result.scalar_one_or_none()
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    reminder.is_active = not reminder.is_active
    await db.commit()
    return {"id": reminder.id, "is_active": reminder.is_active}


@router.delete("/{reminder_id}")
async def delete_reminder(reminder_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Reminder).where(Reminder.id == reminder_id, Reminder.user_id == user_id)
    )
    reminder = result.scalar_one_or_none()
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    await db.delete(reminder)
    await db.commit()
    return {"message": "Reminder deleted"}
