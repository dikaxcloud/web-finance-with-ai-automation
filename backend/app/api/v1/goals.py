from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.goal import SavingGoal
from app.models.transaction import Transaction
from app.schemas.web3 import GoalCreate, GoalContribute
from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field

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


class GoalUpdate(BaseModel):
    """Typed schema for goal updates — NOT raw dict."""
    name: Optional[str] = Field(default=None, max_length=255)
    target_amount: Optional[float] = Field(default=None, gt=0)
    current_amount: Optional[float] = Field(default=None, ge=0)
    category: Optional[str] = Field(default=None, max_length=50)
    icon: Optional[str] = Field(default=None, max_length=50)
    color: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    notes: Optional[str] = Field(default=None, max_length=1000)
    deadline: Optional[str] = Field(default=None)
    is_completed: Optional[bool] = Field(default=None)


@router.get("/")
async def list_goals(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(SavingGoal).where(SavingGoal.user_id == user_id).order_by(SavingGoal.created_at.desc())
    )
    goals = result.scalars().all()
    return [
        {
            "id": str(g.id),
            "name": g.name,
            "target_amount": g.target_amount,
            "current_amount": g.current_amount,
            "category": g.category,
            "icon": g.icon,
            "color": g.color,
            "deadline": g.deadline.isoformat() if g.deadline else None,
            "notes": g.notes,
            "is_completed": g.is_completed,
            "created_at": g.created_at.isoformat(),
        }
        for g in goals
    ]


@router.post("/")
async def create_goal(data: GoalCreate, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)

    deadline = None
    if data.deadline:
        try:
            deadline = datetime.fromisoformat(data.deadline)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid deadline format")

    goal = SavingGoal(
        user_id=user_id,
        name=data.name,
        target_amount=data.target_amount,
        current_amount=data.current_amount,
        category=data.category,
        icon=data.icon,
        color=data.color,
        notes=data.notes,
        deadline=deadline,
    )
    db.add(goal)
    await db.commit()
    await db.refresh(goal)
    return {"id": str(goal.id), "name": goal.name, "category": goal.category}


@router.put("/{goal_id}")
async def update_goal(
    goal_id: str,
    data: GoalUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(SavingGoal).where(SavingGoal.id == goal_id, SavingGoal.user_id == user_id)
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    # Apply only provided fields (Pydantic excludes None by default)
    if data.name is not None:
        goal.name = data.name
    if data.target_amount is not None:
        goal.target_amount = data.target_amount
    if data.current_amount is not None:
        goal.current_amount = data.current_amount
    if data.category is not None:
        goal.category = data.category
    if data.icon is not None:
        goal.icon = data.icon
    if data.color is not None:
        goal.color = data.color
    if data.notes is not None:
        goal.notes = data.notes
    if data.is_completed is not None:
        goal.is_completed = data.is_completed
    if data.deadline is not None:
        try:
            goal.deadline = datetime.fromisoformat(data.deadline) if data.deadline else None
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="Invalid deadline format")

    await db.commit()
    return {"ok": True}


@router.delete("/{goal_id}")
async def delete_goal(goal_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(SavingGoal).where(SavingGoal.id == goal_id, SavingGoal.user_id == user_id)
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    user_id_check = goal.user_id
    if user_id_check != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    await db.delete(goal)
    await db.commit()
    return {"ok": True}


@router.post("/{goal_id}/contribute")
async def contribute_to_goal(
    goal_id: str,
    data: GoalContribute,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(SavingGoal).where(SavingGoal.id == goal_id, SavingGoal.user_id == user_id)
    )
    goal = result.scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    goal.current_amount += data.amount
    if goal.current_amount >= goal.target_amount:
        goal.is_completed = True

    txn = Transaction(
        user_id=user_id,
        type="saving",
        amount=data.amount,
        description=data.description or f"Nabung untuk {goal.name}",
        category_name=goal.category or goal.name,
        transaction_date=datetime.now(timezone.utc),
    )
    db.add(txn)
    await db.commit()

    pct = min(100, (goal.current_amount / goal.target_amount) * 100) if goal.target_amount > 0 else 0
    return {
        "ok": True,
        "current_amount": goal.current_amount,
        "is_completed": goal.is_completed,
        "progress_pct": round(pct, 1),
    }
