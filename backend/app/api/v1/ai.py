from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.db import get_db
from app.core.security import verify_token
from app.models.transaction import Transaction
from app.core.config import settings
from datetime import datetime, timezone, timedelta
from openai import AsyncOpenAI
import logging

router = APIRouter()
logger = logging.getLogger("api.ai")

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


@router.post("/ask")
async def ask_ai(
    question: str = Query(..., min_length=1, max_length=500),
    request: Request = None,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)

    now = datetime.now(timezone.utc)
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    result = await db.execute(
        select(
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0),
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0),
        ).where(Transaction.user_id == user_id, Transaction.transaction_date >= first_of_month)
    )
    income, expense = result.one()

    result = await db.execute(
        select(
            Transaction.category_name,
            func.sum(Transaction.amount).label("total"),
        ).where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= first_of_month,
        ).group_by(Transaction.category_name).order_by(func.sum(Transaction.amount).desc()).limit(5)
    )
    top_expenses = [{"category": r[0], "total": float(r[1])} for r in result]

    if client:
        context = f"""
User financial data (this month):
- Income: Rp{float(income):,.0f}
- Expense: Rp{float(expense):,.0f}
- Top expenses: {top_expenses}
Question: {question}
Answer in Indonesian, be helpful and concise.
"""
        try:
            response = await client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[
                    {"role": "system", "content": "You are an AI financial assistant. Be friendly and data-driven."},
                    {"role": "user", "content": context},
                ],
                max_tokens=500,
            )
            return {"answer": response.choices[0].message.content}
        except Exception as e:
            logger.error(f"AI error: {e}")
            raise HTTPException(status_code=500, detail="AI service temporarily unavailable")
    else:
        ratio = float(expense) / float(income) * 100 if float(income) > 0 else 0
        return {
            "answer": (
                f"📊 Ringkasan keuangan bulan ini:\n"
                f"• Pemasukan: Rp{float(income):,.0f}\n"
                f"• Pengeluaran: Rp{float(expense):,.0f}\n"
                f"• Rasio: {ratio:.0f}%\n\n"
                f"💡 Saran: Coba catat setiap transaksi agar AI bisa memberikan analisis lebih akurat. "
                f"Set kunci API OpenAI di .env untuk jawaban AI yang lebih cerdas!"
            )
        }


@router.get("/insights")
async def get_insights(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    now = datetime.now(timezone.utc)
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    result = await db.execute(
        select(
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0),
            func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0),
        ).where(Transaction.user_id == user_id, Transaction.transaction_date >= first_of_month)
    )
    income, expense = result.one()

    savings_rate = ((float(income) - float(expense)) / float(income) * 100) if float(income) > 0 else 0

    return {
        "savings_rate": round(savings_rate, 1),
        "total_income": float(income),
        "total_expense": float(expense),
        "health_score": min(100, int(savings_rate * 1.5 + 50)),
        "tips": [
            "Coba kurangi makan di luar untuk hemat hingga 30%",
            "Sisihkan 20% pendapatan untuk tabungan",
            "Bayar tagihan tepat waktu hindari denda",
        ],
    }
