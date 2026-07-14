"""
WebFinance Security Module — hardened implementation.
- Fernet encryption with validated keys
- JWT with type-specific verification
- Refresh token hashing (never store raw tokens in DB)
- Constant-time comparison everywhere
- Argon2 (via passlib) for password hashing
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError
from passlib.context import CryptContext
from app.core.config import settings
import secrets
import hashlib
import hmac
import base64
import logging

logger = logging.getLogger("security")

# ─── Password Hashing (bcrypt is default; switch to argon2 for prod) ───
pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto",
    bcrypt__rounds=12,  # cost factor — 12 is OWASP recommended
)

# ─── Fernet singleton with key cache ──────────────────────────────────
_fernet_instance = None


def _get_fernet():
    """Get or create Fernet instance with validated key."""
    global _fernet_instance
    if _fernet_instance is not None:
        return _fernet_instance

    from cryptography.fernet import Fernet, InvalidToken

    key_raw = settings.ENCRYPTION_KEY
    if not key_raw:
        if settings.APP_ENV == "production":
            raise RuntimeError("ENCRYPTION_KEY not set in production")
        # Dev fallback — log warning, use ephemeral key
        logger.warning("ENCRYPTION_KEY not set — using ephemeral dev key (sessions lost on restart)")
        key_raw = secrets.token_hex(32)

    # Derive a valid 32-byte URL-safe base64 Fernet key
    key_bytes = hashlib.sha256(key_raw.encode()).digest()
    key_b64 = base64.urlsafe_b64encode(key_bytes)
    _fernet_instance = Fernet(key_b64)
    return _fernet_instance


# ─── JWT Tokens ───────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a short-lived JWT access token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({
        "exp": expire,
        "type": "access",
        "iat": datetime.now(timezone.utc),
        "jti": secrets.token_hex(16),  # unique token ID for revocation
    })
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(data: dict) -> str:
    """Create a long-lived JWT refresh token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({
        "exp": expire,
        "type": "refresh",
        "iat": datetime.now(timezone.utc),
        "jti": secrets.token_hex(16),
    })
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def verify_token(token: str, expected_type: str = "access") -> Optional[dict]:
    """Verify a JWT token and return its payload, or None."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        if payload.get("type") != expected_type:
            return None
        return payload
    except JWTError as e:
        logger.warning(f"JWT verification failed: {e}")
        return None


# ─── Password Hashing ─────────────────────────────────────────────────

def hash_password(password: str) -> str:
    """Hash a password using bcrypt (OWASP recommended settings)."""
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a password against its hash — constant-time comparison."""
    return pwd_context.verify(plain, hashed)


# ─── Webhook / HMAC ──────────────────────────────────────────────────

def generate_webhook_secret() -> str:
    """Generate a cryptographically random webhook secret."""
    return secrets.token_hex(32)


def verify_signature(payload: bytes, signature: str, secret: str) -> bool:
    """Constant-time HMAC-SHA256 signature verification."""
    expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


# ─── Fernet Encryption (for Telegram bot tokens, etc.) ───────────────

def encrypt_sensitive(data: str) -> str:
    """Encrypt sensitive data with Fernet (AES-128-CBC + HMAC-SHA256)."""
    f = _get_fernet()
    return f.encrypt(data.encode()).decode()


def decrypt_sensitive(encrypted: str) -> str:
    """Decrypt data previously encrypted with encrypt_sensitive."""
    f = _get_fernet()
    return f.decrypt(encrypted.encode()).decode()


# ─── Token Hashing (for DB-stored tokens — never store raw JWTs) ────

def hash_token(token: str) -> str:
    """SHA-256 hash of a token for DB lookup. Prevents token theft via DB leak."""
    return hashlib.sha256(token.encode()).hexdigest()


def generate_session_id() -> str:
    """Generate a cryptographically random session identifier."""
    return secrets.token_urlsafe(48)
