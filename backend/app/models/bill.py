import uuid
from datetime import datetime, timezone, date
from sqlalchemy import String, Boolean, DateTime, ForeignKey, Float, Integer
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base

class Bill(Base):
    __tablename__ = "bills"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="other")
    due_date: Mapped[int] = mapped_column(Integer, nullable=False)  # day of month 1-31
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False)
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=True)
    reminder_days: Mapped[int] = mapped_column(Integer, default=3)
    paid_month: Mapped[int] = mapped_column(Integer, nullable=True)  # month when paid
    paid_year: Mapped[int] = mapped_column(Integer, nullable=True)   # year when paid
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def auto_reset(self):
        """Reset is_paid flag if new month."""
        today = date.today()
        if self.is_paid and self.is_recurring and (self.paid_month != today.month or self.paid_year != today.year):
            self.is_paid = False
            self.paid_month = None
            self.paid_year = None
