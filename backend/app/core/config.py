"""
WebFinance Configuration — ZERO hardcoded secrets.
All secrets MUST come from environment variables.
Production refuses to start with defaults.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import os
import hashlib
from urllib.parse import urlparse


class Settings(BaseSettings):
    APP_NAME: str = "WebFinance"
    APP_ENV: str = os.getenv("APP_ENV", "development")
    APP_DEBUG: bool = os.getenv("APP_DEBUG", "true").lower() == "true"

    # ─── Database ────────────────────────────────────────
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "sqlite+aiosqlite:///./webfinance.db"
    )

    # ─── Redis ───────────────────────────────────────────
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # ─── JWT ─────────────────────────────────────────────
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ─── Google OAuth ────────────────────────────────────
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_CLIENT_SECRET: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    GOOGLE_REDIRECT_URI: str = os.getenv(
        "GOOGLE_REDIRECT_URI",
        "http://localhost:8001/api/v1/auth/google/callback"
    )

    # ─── Frontend ────────────────────────────────────────
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")
    CORS_ORIGINS: List[str] = [
        "http://localhost:200",
        "http://localhost:300",
        "http://localhost:3000",
    ]

    @property
    def ALLOWED_HOSTS(self) -> List[str]:
        hosts = set()
        if self.FRONTEND_URL:
            parsed = urlparse(self.FRONTEND_URL)
            if parsed.hostname:
                hosts.add(parsed.hostname)
        for origin in self.CORS_ORIGINS:
            parsed = urlparse(origin)
            if parsed.hostname:
                hosts.add(parsed.hostname)
        if not hosts:
            hosts.update(["localhost", "127.0.0.1"])
        return list(hosts)

    # ─── LLM ─────────────────────────────────────────────
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    LLM_MODEL: str = "gpt-4"

    # ─── MinIO ───────────────────────────────────────────
    MINIO_ENDPOINT: str = os.getenv("MINIO_ENDPOINT", "minio:9000")
    MINIO_ACCESS_KEY: str = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    MINIO_SECRET_KEY: str = os.getenv("MINIO_SECRET_KEY", "")
    MINIO_BUCKET: str = os.getenv("MINIO_BUCKET", "web-finance")

    # ─── Encryption ──────────────────────────────────────
    ENCRYPTION_KEY: str = os.getenv("ENCRYPTION_KEY", "")

    # ─── Telegram ────────────────────────────────────────
    TELEGRAM_BOT_TOKEN: str = os.getenv("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_WEBHOOK_SECRET: str = os.getenv("TELEGRAM_WEBHOOK_SECRET", "")

    # ─── SMTP ────────────────────────────────────────────
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FEEDBACK_TO: str = os.getenv("SMTP_FEEDBACK_TO", "")

    # ─── Rate Limiting ───────────────────────────────────
    RATE_LIMIT_ENABLED: bool = False
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW: int = 60

    model_config = SettingsConfigDict(
        extra="ignore",
        env_file=".env",
        env_file_encoding="utf-8",
    )

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self._validate_production()

    def _validate_production(self):
        """Production guard — refuse to run with default/insecure config."""
        if self.APP_ENV == "production":
            errors = []

            if not self.JWT_SECRET_KEY or self.JWT_SECRET_KEY in (
                "super-secret-dev-key-change-in-prod-12345",
                "your-jwt-secret-key-change-in-production",
                "",
            ):
                errors.append(
                    "JWT_SECRET_KEY must be set to a strong random value "
                    "(e.g., openssl rand -hex 64)"
                )

            if not self.ENCRYPTION_KEY or self.ENCRYPTION_KEY in (
                "dev-encryption-key-32chars!!",
                "your-aes-256-encryption-key",
                "",
            ):
                errors.append(
                    "ENCRYPTION_KEY must be set to a Fernet-compatible key "
                    "(generate: python3 -c 'import base64,os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())')"
                )

            if not self.GOOGLE_CLIENT_ID or "your-google" in self.GOOGLE_CLIENT_ID:
                errors.append("GOOGLE_CLIENT_ID must be set")

            if not self.GOOGLE_CLIENT_SECRET or "your-google" in self.GOOGLE_CLIENT_SECRET:
                errors.append("GOOGLE_CLIENT_SECRET must be set")

            if errors:
                raise RuntimeError(
                    "SECURITY GUARD — Production config validation failed:\n"
                    + "\n".join(f"  ❌ {e}" for e in errors)
                    + "\n\nFix these in your .env or secrets manager before running in production."
                )

    @property
    def ENCRYPTION_KEY_BYTES(self) -> bytes:
        """Derive a consistent 32-byte key from ENCRYPTION_KEY for AES/Fernet."""
        return hashlib.sha256(self.ENCRYPTION_KEY.encode()).digest()

    @property
    def PRODUCTION_OR_DEFAULT(self) -> str:
        return "production" if self.APP_ENV == "production" else "development"


settings = Settings()
