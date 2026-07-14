from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.transaction import Transaction, Category, Budget
from app.models.user import User
from app.core.config import settings
from datetime import datetime, timezone, timedelta
import random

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


sample_expenses = [
    ("GoFood", "Makanan", 45000),
    ("Bensin", "Transportasi", 75000),
    ("Indomie + Telur", "Makanan", 25000),
    ("Listrik", "Tagihan", 350000),
    ("Netflix", "Hiburan", 185000),
    ("Beli baju", "Belanja", 250000),
    ("Minum kopi", "Makanan", 35000),
    ("Grab ke kantor", "Transportasi", 28000),
    ("Topup pulsa", "Tagihan", 50000),
    ("Makan di KFC", "Makanan", 85000),
    ("Beli sepatu", "Belanja", 450000),
    ("Token listrik", "Tagihan", 200000),
    ("Gojek", "Transportasi", 32000),
    ("Beli buku", "Pendidikan", 120000),
    ("Nonton bioskop", "Hiburan", 65000),
    ("Bayar air", "Tagihan", 85000),
    ("Beli skincare", "Belanja", 175000),
    ("Parkir", "Transportasi", 10000),
    ("Jajan pasar", "Makanan", 55000),
    ("Beli kado", "Belanja", 150000),
]

sample_incomes = [
    ("Gaji Bulanan", "Gaji", 5000000),
    ("Freelance Project", "Freelance", 1500000),
    ("Bonus", "Bonus", 750000),
    ("Hasil Jualan", "Freelance", 500000),
    ("Dividen", "Investasi", 200000),
]


@router.post("/seed")
async def seed_data(request: Request, db: AsyncSession = Depends(get_db)):
    # Only allow in development mode
    if settings.APP_ENV == "production":
        raise HTTPException(status_code=403, detail="Seed only available in development")

    user_id = await get_current_user(request)

    result = await db.execute(select(Transaction).where(Transaction.user_id == user_id).limit(1))
    if result.scalar_one_or_none():
        return {"message": "Data already seeded"}

    now = datetime.now(timezone.utc)

    for desc, cat, amount in sample_expenses:
        days_ago = random.randint(0, 30)
        txn = Transaction(
            user_id=user_id,
            type="expense",
            amount=amount,
            description=desc,
            category_name=cat,
            currency="IDR",
            transaction_date=now - timedelta(days=days_ago, hours=random.randint(0, 23)),
        )
        db.add(txn)

    for desc, cat, amount in sample_incomes:
        days_ago = random.randint(0, 30)
        txn = Transaction(
            user_id=user_id,
            type="income",
            amount=amount,
            description=desc,
            category_name=cat,
            currency="IDR",
            transaction_date=now - timedelta(days=days_ago, hours=random.randint(0, 23)),
        )
        db.add(txn)

    today = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    budgets_data = [
        ("Makanan", 2500000, "#3b82f6"),
        ("Transportasi", 1500000, "#22c55e"),
        ("Belanja", 2000000, "#a855f7"),
        ("Tagihan", 1000000, "#f97316"),
        ("Hiburan", 800000, "#ec4899"),
    ]
    for name, amount, color in budgets_data:
        budget = Budget(
            user_id=user_id,
            category_name=name,
            amount=amount,
            colors=color,
            start_date=today,
            period="monthly",
        )
        db.add(budget)

    await db.commit()
    total = len(sample_expenses) + len(sample_incomes)
    return {"message": f"Seeded {total} transactions and {len(budgets_data)} budgets"}
