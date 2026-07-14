from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.db import get_db
from app.core.security import verify_token
from app.models.user import User
from app.schemas.common import UserProfileUpdate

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


@router.get("/profile")
async def get_profile(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "avatar": user.avatar,
        "locale": user.locale or "id",
        "currency": user.currency or "IDR",
        "preferences": user.preferences or {},
    }


@router.put("/profile")
async def update_profile(
    data: UserProfileUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if data.name is not None:
        user.name = data.name
    if data.currency is not None:
        user.currency = data.currency
    if data.locale is not None:
        user.locale = data.locale
    if data.preferences is not None:
        user.preferences = data.preferences

    await db.commit()
    return {"message": "Profile updated"}
