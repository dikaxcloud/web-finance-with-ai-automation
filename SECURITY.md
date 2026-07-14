# WebFinance Security Architecture

## 🛡️ Defense-in-Depth Layers

```
┌────────────────────────────────────────────────────────┐
│  Layer 1: Nginx Reverse Proxy                          │
│  - TLS 1.2/1.3, HSTS preload, OCSP stapling           │
│  - Rate limiting (30 req/s API, 5 req/min login)      │
│  - Connection limiting (50 conn/IP)                    │
│  - CSP, XFO, XSS, Referrer-Policy headers              │
│  - hide upstream Server/X-Powered-By                   │
│  - Deny access to .env, .git, node_modules             │
├────────────────────────────────────────────────────────┤
│  Layer 2: Backend (FastAPI)                            │
│  - CORS whitelist (explicit origins, no wildcard)      │
│  - TrustedHost validation                               │
│  - SecurityHeadersMiddleware (all responses)           │
│  - RateLimiter (Redis + in-memory fallback)            │
│  - Pydantic schema validation on ALL inputs            │
│  - Production config guard (refuses weak defaults)     │
│  - Fernet AES-128-CBC + HMAC encryption                │
│  - Refresh token rotation + reuse detection            │
├────────────────────────────────────────────────────────┤
│  Layer 3: Application Security                         │
│  - JWT with jti (unique token ID)                      │
│  - Refresh tokens stored as SHA-256 hash (not raw)     │
│  - Session revocation on token reuse                   │
│  - Dev mode blocked in production                      │
│  - Webhook HMAC verification                           │
│  - Telegram replay attack protection (timestamp)       │
│  - Input validation with Pydantic schemas              │
├────────────────────────────────────────────────────────┤
│  Layer 4: Frontend (Next.js)                           │
│  - CSP with tight connect-src                          │
│  - Tokens in memory (not localStorage)                 │
│  - sessionStorage fallback (cleared on tab close)      │
│  - URL parameter cleanup (no tokens in browser history)│
│  - XSS-resistant architecture                          │
├────────────────────────────────────────────────────────┤
│  Layer 5: Infrastructure (Docker)                      │
│  - All services: no-new-privileges                     │
│  - Read-only root filesystems                          │
│  - Internal network (bridge, no host exposure)         │
│  - Redis: protected mode, requirepass                  │
│  - PostgreSQL: no exposed ports                        │
│  - MinIO: no exposed ports in production               │
└────────────────────────────────────────────────────────┘
```

## 🔑 Credential Management

| Secret | Storage | Rotation |
|--------|---------|----------|
| JWT_SECRET_KEY | Env var (openssl rand -hex 64) | Every deployment |
| ENCRYPTION_KEY | Env var (Fernet key) | Every quarter |
| Google OAuth | Env var | Revoke + regen if leaked |
| SMTP Password | Env var (Gmail App Password) | Every quarter |
| Telegram Bot Tokens | AES-256 encrypted in DB | Per bot |
| Refresh Tokens | SHA-256 hash in DB | Every rotation |
| PostgreSQL Password | Env var | Every deployment |
| Redis Password | Env var | Every deployment |

## 🚨 Production Checklist

- [ ] JWT_SECRET_KEY set (min 64 hex chars)
- [ ] ENCRYPTION_KEY set (Fernet-compatible)
- [ ] GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET set
- [ ] DATABASE_URL uses PostgreSQL (not SQLite)
- [ ] REDIS_URL points to Docker Redis (not localhost)
- [ ] APP_ENV=production
- [ ] APP_DEBUG=false
- [ ] CORS_ORIGINS limited to production domain
- [ ] Nginx SSL certs installed
- [ ] .env files NOT in git tracking
- [ ] SMTP credentials valid
- [ ] Rate limiting enabled

## ⚡ Incident Response

1. **Credential leak**: Revoke immediately. Rotate JWT_SECRET_KEY. Invalidate all sessions.
2. **Suspicious activity**: Check /auth/logout to revoke all sessions. Check DB for unauthorized access.
3. **DB breach**: Refresh tokens hashed (not readable). Bot tokens encrypted. User data limited.
4. **XSS found**: Tokens in memory only (not localStorage). Refresh token rotation limits damage.

## 📊 Security Headers (verified)

```bash
curl -sI https://yourdomain.com | grep -i 'strict-transport-security\|x-content-type\|x-frame\|content-security-policy\|referrer-policy\|permissions-policy\|x-xss'
```
