from pydantic import BaseModel, Field
from typing import Optional


class DetectChatRequest(BaseModel):
    bot_token: str = Field(..., min_length=1)


class ConnectTelegramRequest(BaseModel):
    bot_token: str = Field(..., min_length=1)
    chat_id: str = Field(..., min_length=1)


class FeedbackIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=500)
