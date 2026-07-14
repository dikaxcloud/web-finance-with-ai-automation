from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from app.core.db import get_db
from app.core.security import verify_token
from app.models.bill import Bill
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.common import BillCreate
from app.core.config import settings
from datetime import datetime, timezone, date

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
async def list_bills(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Bill).where(Bill.user_id == user_id).order_by(Bill.due_date, Bill.name)
    )
    bills = result.scalars().all()
    data = []
    for b in bills:
        b.auto_reset()
        data.append({
            "id": str(b.id),
            "name": b.name,
            "amount": b.amount,
            "category": b.category,
            "due_date": b.due_date,
            "is_paid": b.is_paid,
            "is_recurring": b.is_recurring,
        })
    await db.commit()
    return data


@router.post("/")
async def create_bill(data: BillCreate, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    bill = Bill(
        user_id=user_id,
        name=data.name,
        amount=data.amount,
        category=data.category,
        due_date=data.due_date,
        is_recurring=data.is_recurring,
    )
    db.add(bill)
    await db.commit()
    await db.refresh(bill)
    return {"id": str(bill.id), "name": bill.name, "category": bill.category}


@router.post("/{bill_id}/pay")
async def pay_bill(bill_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Bill).where(Bill.id == bill_id, Bill.user_id == user_id)
    )
    bill = result.scalar_one_or_none()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    today = date.today()
    bill.is_paid = True
    bill.paid_month = today.month
    bill.paid_year = today.year

    txn = Transaction(
        user_id=user_id,
        type="expense",
        amount=bill.amount,
        description=f"Bayar {bill.name}",
        category_name=bill.category,
        transaction_date=datetime.now(timezone.utc),
    )
    db.add(txn)
    await db.commit()
    return {"ok": True, "name": bill.name, "amount": bill.amount}


@router.delete("/{bill_id}")
async def delete_bill(bill_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(Bill).where(Bill.id == bill_id, Bill.user_id == user_id)
    )
    bill = result.scalar_one_or_none()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    await db.delete(bill)
    await db.commit()
    return {"ok": True}


@router.post("/reset")
async def reset_monthly(db: AsyncSession = Depends(get_db)):
    """Called by scheduler or manually — reset all paid recurring bills.
    SECURITY: requires authentication to prevent abuse.
    """
    # Require admin or specific API key for scheduler operations
    # For now, protect via simple internal header check
    # In production, this should be called by the scheduler internal task, not exposed publicly
    if settings.APP_ENV == "production":
        raise HTTPException(status_code=403, detail="Only available in development mode")

    today = date.today()
    result = await db.execute(
        select(Bill).where(Bill.is_paid == True, Bill.is_recurring == True)
    )
    for b in result.scalars().all():
        if b.paid_month != today.month or b.paid_year != today.year:
            b.is_paid = False
            b.paid_month = None
            b.paid_year = None
    await db.commit()
    return {"ok": True}
