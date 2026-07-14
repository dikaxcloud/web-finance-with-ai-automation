from pydantic import BaseModel, Field, validator
from typing import Optional


class BillCreate(BaseModel):
    name: str = Field(default="Tagihan", max_length=255)
    amount: float = Field(..., gt=0, le=9_999_999_999)
    category: str = Field(default="other", max_length=100)
    due_date: int = Field(default=1, ge=1, le=31)
    is_recurring: bool = Field(default=True)

    @validator("amount")
    def sanitize_amount(cls, v):
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)


class ReminderCreate(BaseModel):
    title: str = Field(default="", max_length=500)
    description: Optional[str] = Field(default=None, max_length=1000)
    amount: float = Field(default=0, ge=0, le=9_999_999_999)
    category: str = Field(default="Lainnya", max_length=100)
    reminder_type: str = Field(default="one_time", pattern=r"^(one_time|monthly|weekly|yearly)$")
    day_of_month: Optional[int] = Field(default=None, ge=1, le=31)
    due_date: Optional[str] = Field(default=None)

    @validator("amount")
    def sanitize_amount(cls, v):
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)


class BudgetCreate(BaseModel):
    category_name: Optional[str] = Field(default=None, max_length=100)
    amount: float = Field(..., gt=0, le=9_999_999_999)

    @validator("amount")
    def sanitize_amount(cls, v):
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=255)
    currency: Optional[str] = Field(default=None, max_length=3, min_length=3)
    locale: Optional[str] = Field(default=None, max_length=10)
    preferences: Optional[dict] = None
