"""
Database engine and session factory.
SQLite for development, PostgreSQL for production.
All query parameters are parameterized via SQLAlchemy ORM (no raw SQL injection risk).
"""
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings
import logging

logger = logging.getLogger("db")

# Create engine — echo only in debug mode
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.APP_DEBUG,
    # Connection pool settings
    pool_size=10 if "postgresql" in settings.DATABASE_URL else 1,
    max_overflow=20 if "postgresql" in settings.DATABASE_URL else 0,
    pool_pre_ping=True,  # verify connection before use
)

# Session factory — single definition (was duplicated)
async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    """Dependency injection for database session."""
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()
