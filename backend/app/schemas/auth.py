from pydantic import BaseModel, Field
from typing import Optional


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=1, description="JWT refresh token")


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserProfile(BaseModel):
    id: str
    email: str
    name: str
    avatar: Optional[str] = None
    currency: str = "IDR"
    locale: str = "id"
