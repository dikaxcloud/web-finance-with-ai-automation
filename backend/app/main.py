import asyncio
from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.db import engine, Base
from app.api.v1 import auth, users, transactions, telegram, ai, webhooks, budgets, seed, realtime, reminders, goals, bills, feedback, web3, calendar
from app.core.middleware import RateLimitMiddleware, SecurityHeadersMiddleware
from app.workers.telegram_polling import run_polling_loop
from app.workers.reminder_scheduler import run_reminder_scheduler
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Production guard ──
    if settings.APP_ENV == "production" and "sqlite" in settings.DATABASE_URL:
        logger.warning("SQLite in production detected — switch to PostgreSQL")

    # ── Startup: sync DB tables ──
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("✓ Database connected & tables synced")
    except Exception as e:
        logger.warning(f"Database unavailable: {e}")
        if settings.APP_ENV == "production":
            raise RuntimeError("Database connection failed in production") from e

    # ── Background workers ──
    polling_task = asyncio.create_task(run_polling_loop())
    reminder_task = asyncio.create_task(run_reminder_scheduler())

    yield

    # ── Shutdown ──
    polling_task.cancel()
    reminder_task.cancel()
    try:
        await polling_task
        await reminder_task
    except (asyncio.CancelledError, Exception):
        pass
    try:
        await engine.dispose()
    except Exception:
        pass


app = FastAPI(
    title="WebFinance API",
    version="1.0.0",
    docs_url="/api/docs" if settings.APP_ENV == "development" else None,
    redoc_url="/api/redoc" if settings.APP_ENV == "development" else None,
    lifespan=lifespan,
)

# ─── CORS (tightened) ────────────────────────────────────────────────
cors_origins = settings.CORS_ORIGINS.copy()
# In production, only allow the explicit frontend URL
if settings.APP_ENV == "production" and settings.FRONTEND_URL not in cors_origins:
    cors_origins.append(settings.FRONTEND_URL)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],  # explicit, not ["*"]
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
    expose_headers=["X-RateLimit-Limit", "X-RateLimit-Reset"],
)

# ─── Security Middleware ──────────────────────────────────────────────
app.add_middleware(SecurityHeadersMiddleware)

# Host validation
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=settings.ALLOWED_HOSTS,
)

# Rate limiter
app.add_middleware(RateLimitMiddleware)

# ─── API Router ──────────────────────────────────────────────────────
api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_v1.include_router(users.router, prefix="/users", tags=["Users"])
api_v1.include_router(transactions.router, prefix="/transactions", tags=["Transactions"])
api_v1.include_router(telegram.router, prefix="/telegram", tags=["Telegram"])
api_v1.include_router(ai.router, prefix="/ai", tags=["AI"])
api_v1.include_router(webhooks.router, prefix="/webhooks", tags=["Webhooks"])
api_v1.include_router(budgets.router, prefix="/budgets", tags=["Budgets"])
api_v1.include_router(seed.router, prefix="/seed", tags=["Seed"])
api_v1.include_router(realtime.router, prefix="/realtime", tags=["Real-time"])
api_v1.include_router(reminders.router, prefix="/reminders", tags=["Reminders"])
api_v1.include_router(goals.router, prefix="/goals", tags=["Saving Goals"])
api_v1.include_router(bills.router, prefix="/bills", tags=["Bills"])
api_v1.include_router(feedback.router, prefix="/feedback", tags=["Feedback"])
api_v1.include_router(web3.router, prefix="/web3", tags=["Web3 & Investments"])
api_v1.include_router(calendar.router, prefix="/calendar", tags=["Calendar"])
app.include_router(api_v1)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "web-finance-api"}
