from pydantic import BaseModel, Field, validator
from typing import Optional


class TransactionCreate(BaseModel):
    type: str = Field(default="expense", pattern=r"^(income|expense|saving)$")
    amount: float = Field(..., gt=0, le=9_999_999_999, description="Transaction amount must be positive and ≤ 10B")
    description: str = Field(default="", max_length=500)
    category_name: Optional[str] = Field(default=None, max_length=100)
    currency: str = Field(default="IDR", max_length=3, min_length=3)
    transaction_date: Optional[str] = Field(default=None)

    @validator("amount")
    def sanitize_amount(cls, v):
        # Reject NaN, Infinity, negative zero
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)


class TransactionOut(BaseModel):
    id: str
    type: str
    amount: float
    description: str
    category_name: Optional[str] = None
    transaction_date: str
    created_at: str
