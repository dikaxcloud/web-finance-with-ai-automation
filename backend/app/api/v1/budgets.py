from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.transaction import Budget, Category
from app.schemas.common import BudgetCreate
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
async def list_budgets(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(select(Budget).where(Budget.user_id == user_id))
    budgets = result.scalars().all()

    from sqlalchemy import func
    from app.models.transaction import Transaction

    out = []
    for b in budgets:
        result = await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                Transaction.user_id == user_id,
                Transaction.type == "expense",
                Transaction.category_name == b.category_name,
                Transaction.transaction_date >= b.start_date,
            )
        )
        spent = result.scalar() or 0
        out.append({
            "id": str(b.id),
            "category_name": b.category_name,
            "amount": b.amount,
            "spent": float(spent),
            "colors": b.colors,
        })
    return out


@router.post("/")
async def create_budget(data: BudgetCreate, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    budget = Budget(
        user_id=user_id,
        category_name=data.category_name,
        amount=data.amount,
        start_date=datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0),
        period="monthly",
    )
    db.add(budget)
    await db.commit()
    await db.refresh(budget)
    return {"id": str(budget.id)}


@router.get("/categories")
async def list_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Category))
    cats = result.scalars().all()
    return [
        {"id": str(c.id), "name": c.name, "type": c.type, "icon": c.icon, "color": c.color}
        for c in cats
    ]
