from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from app.core.db import get_db
from app.core.security import verify_token
from app.models.transaction import Transaction
from app.services.sse import sse_manager
from app.schemas.transaction import TransactionCreate, TransactionOut
from datetime import datetime, timezone, timedelta
from collections import defaultdict
from typing import Optional

router = APIRouter()

INCOME_CATEGORIES = ["Gaji", "Freelance", "Bonus", "Hadiah", "Investasi", "Lainnya"]


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    if not token:
        raise HTTPException(status_code=401, detail="Missing token")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


@router.get("/income")
async def list_income(
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    search: Optional[str] = Query(None),
    request: Request = None,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    now = datetime.now(timezone.utc)
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    base = select(Transaction).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
    )
    if search:
        base = base.where(
            Transaction.description.ilike(f"%{search}%") |
            Transaction.category_name.ilike(f"%{search}%")
        )

    count_q = select(func.count()).select_from(base.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    q = base.order_by(Transaction.transaction_date.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    transactions = result.scalars().all()

    items = [
        {
            "id": str(t.id),
            "type": t.type,
            "amount": t.amount,
            "description": t.description,
            "category_name": t.category_name or "Lainnya",
            "source": t.source,
            "transaction_date": t.transaction_date.isoformat(),
            "created_at": t.created_at.isoformat(),
        }
        for t in transactions
    ]

    cat_q = select(
        Transaction.category_name,
        func.count(Transaction.id),
        func.sum(Transaction.amount),
    ).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
    ).group_by(Transaction.category_name)
    cat_result = await db.execute(cat_q)
    categories = [
        {"name": r[0] or "Lainnya", "count": r[1], "total": float(r[2])}
        for r in cat_result
    ]

    month_q = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
        Transaction.transaction_date >= first_of_month,
    )
    monthly_total = float((await db.execute(month_q)).scalar() or 0)

    source_q = select(
        Transaction.source,
        func.count(Transaction.id),
        func.sum(Transaction.amount),
    ).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
        Transaction.transaction_date >= first_of_month,
    ).group_by(Transaction.source)
    source_result = await db.execute(source_q)
    sources = {r[0]: {"count": r[1], "total": float(r[2])} for r in source_result}

    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_q = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
        Transaction.transaction_date >= today,
    )
    today_total = float((await db.execute(today_q)).scalar() or 0)

    yesterday = now - timedelta(hours=24)
    tg_q = select(Transaction).where(
        Transaction.user_id == user_id,
        Transaction.type == "income",
        Transaction.source == "telegram",
        Transaction.created_at >= yesterday,
    ).order_by(Transaction.created_at.desc())
    tg_result = await db.execute(tg_q)
    telegram_recent = [
        {
            "id": str(t.id),
            "amount": t.amount,
            "description": t.description,
            "category_name": t.category_name or "Lainnya",
            "created_at": t.created_at.isoformat(),
        }
        for t in tg_result.scalars().all()
    ]

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "monthly_total": monthly_total,
        "today_total": today_total,
        "all_time_total": float((await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                Transaction.user_id == user_id, Transaction.type == "income"
            )
        )).scalar() or 0),
        "categories": categories,
        "sources": sources,
        "telegram_recent": telegram_recent,
        "summary": {
            "monthly": monthly_total,
            "today": today_total,
            "sources": sources,
        },
    }


@router.get("/")
async def list_transactions(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    type: Optional[str] = Query(None, pattern=r"^(income|expense|saving)?$"),
    request: Request = None,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    query = select(Transaction).where(Transaction.user_id == user_id)
    if type:
        query = query.where(Transaction.type == type)
    query = query.order_by(Transaction.transaction_date.desc())
    query = query.offset((page - 1) * limit).limit(limit)

    result = await db.execute(query)
    transactions = result.scalars().all()

    return [
        {
            "id": str(t.id),
            "type": t.type,
            "amount": t.amount,
            "description": t.description,
            "category_name": t.category_name,
            "transaction_date": t.transaction_date.isoformat(),
            "created_at": t.created_at.isoformat(),
        }
        for t in transactions
    ]


@router.get("/weekly")
async def get_weekly(request: Request, db: AsyncSession = Depends(get_db)):
    """Daily income/expense for the last 7 days."""
    user_id = await get_current_user(request)
    now = datetime.now(timezone.utc)
    day_names = {0: "Min", 1: "Sen", 2: "Sel", 3: "Rab", 4: "Kam", 5: "Jum", 6: "Sab"}

    # Last 7 days (including today)
    result = []
    for i in range(6, -1, -1):  # 7 days ago → today
        day = now - timedelta(days=i)
        d_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        d_end = d_start + timedelta(days=1)

        r = await db.execute(
            select(
                func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0),
                func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0),
            ).where(
                Transaction.user_id == user_id,
                Transaction.transaction_date >= d_start,
                Transaction.transaction_date < d_end,
            )
        )
        inc, exp = r.one()
        result.append({
            "label": day_names[day.weekday()],
            "date": d_start.strftime("%Y-%m-%d"),
            "income": float(inc),
            "expense": float(exp),
        })

    return result


@router.get("/summary")
async def get_summary(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    now = datetime.now(timezone.utc)
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    result = await db.execute(
        select(
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0),
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0),
        ).where(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= first_of_month,
        )
    )
    income, expense = result.one()

    balance_result = await db.execute(
        select(
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0) -
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0)
        ).where(Transaction.user_id == user_id)
    )
    balance = balance_result.scalar() or 0

    return {
        "balance": float(balance),
        "income": float(income),
        "expense": float(expense),
        "month": now.month,
        "year": now.year,
    }


@router.post("/", response_model=dict)
async def create_transaction(
    data: TransactionCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)

    txn_date = datetime.now(timezone.utc)
    if data.transaction_date:
        try:
            txn_date = datetime.fromisoformat(data.transaction_date)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid transaction_date format")

    txn = Transaction(
        user_id=user_id,
        type=data.type,
        amount=data.amount,
        description=data.description,
        category_name=data.category_name,
        source="web",
        currency=data.currency,
        transaction_date=txn_date,
    )
    db.add(txn)
    await db.commit()
    await db.refresh(txn)

    event_data = {
        "id": str(txn.id),
        "type": txn.type,
        "amount": txn.amount,
        "description": txn.description,
        "category_name": txn.category_name,
        "source": "web",
        "transaction_date": txn.transaction_date.isoformat(),
    }
    await sse_manager.publish(user_id, "transaction:created", event_data)

    return event_data
