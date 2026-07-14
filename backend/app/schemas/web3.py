from pydantic import BaseModel, Field, validator
from typing import Optional


class WalletConnectRequest(BaseModel):
    wallet_address: str = Field(..., min_length=10, max_length=255)
    chain: str = Field(default="ethereum", pattern=r"^(ethereum|polygon|bsc|solana|avalanche)$")


class GoalCreate(BaseModel):
    name: str = Field(default="Goal", max_length=255)
    target_amount: float = Field(..., gt=0, le=9_999_999_999_999)
    current_amount: float = Field(default=0, ge=0, le=9_999_999_999_999)
    category: str = Field(default="general", max_length=50)
    icon: str = Field(default="piggy-bank", max_length=50)
    color: str = Field(default="#8b5cf6", pattern=r"^#[0-9a-fA-F]{6}$")
    notes: Optional[str] = Field(default=None, max_length=1000)
    deadline: Optional[str] = Field(default=None)

    @validator("target_amount", "current_amount")
    def sanitize_amounts(cls, v):
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)


class GoalContribute(BaseModel):
    amount: float = Field(..., gt=0, le=9_999_999_999)
    description: Optional[str] = Field(default=None, max_length=500)

    @validator("amount")
    def sanitize_amount(cls, v):
        if v != v or v == float("inf") or v == float("-inf"):
            raise ValueError("Amount must be a valid number")
        return round(v, 2)
