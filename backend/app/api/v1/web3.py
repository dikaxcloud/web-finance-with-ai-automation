from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.db import get_db
from app.core.security import verify_token
from app.models.web3 import UserWallet, CryptoHolding, CryptoPrice
from app.schemas.web3 import WalletConnectRequest
from datetime import datetime, timezone, timedelta
from typing import Optional
import re
import httpx
import logging

router = APIRouter()
logger = logging.getLogger("api.web3")

# ─── Known token IDs for CoinGecko ───
COINGECKO_IDS = {
    "ETH": "ethereum", "WETH": "ethereum", "MATIC": "matic-network",
    "BNB": "binancecoin", "SOL": "solana", "AVAX": "avalanche-2",
    "USDC": "usd-coin", "USDT": "tether", "DAI": "dai",
    "WBTC": "wrapped-bitcoin", "LINK": "chainlink", "UNI": "uniswap",
    "ARB": "arbitrum", "OP": "optimism", "TON": "the-open-network",
}

PRICE_CACHE: dict[str, dict] = {}
PRICE_CACHE_TTL = 120  # seconds


async def get_current_user(request: Request):
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = auth[len("Bearer "):]
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


def validate_wallet_address(address: str, chain: str) -> bool:
    if not address or len(address) < 10:
        return False
    if chain in ("ethereum", "polygon", "bsc", "arbitrum", "optimism", "avalanche"):
        return bool(re.match(r"^0x[a-fA-F0-9]{40}$", address))
    if chain == "solana":
        return bool(re.match(r"^[1-9A-HJ-NP-Za-km-z]{32,44}$", address))
    return True


async def fetch_prices(symbols: list[str]) -> dict:
    """Fetch real-time prices & 24h change from CoinGecko."""
    need = []
    for s in symbols:
        if s not in PRICE_CACHE or (datetime.now(timezone.utc) - PRICE_CACHE[s]["ts"]).total_seconds() > PRICE_CACHE_TTL:
            need.append(s)
    if not need:
        return {s: PRICE_CACHE[s]["data"] for s in symbols if s in PRICE_CACHE}

    ids = [COINGECKO_IDS.get(s, s.lower()) for s in need if s in COINGECKO_IDS or s == s.upper()]
    if not ids:
        return {}

    async with httpx.AsyncClient(timeout=10) as client:
        url = f"https://api.coingecko.com/api/v3/simple/price?ids={','.join(ids)}&vs_currencies=usd&include_24hr_change=true"
        try:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                # Map back to symbol
                sym_to_id = {v: k for k, v in COINGECKO_IDS.items()}
                for cg_id, prices in data.items():
                    sym = sym_to_id.get(cg_id, cg_id.upper())
                    if sym in need:
                        PRICE_CACHE[sym] = {
                            "data": {
                                "price_usd": prices.get("usd", 0),
                                "change_24h": prices.get("usd_24h_change", 0),
                            },
                            "ts": datetime.now(timezone.utc),
                        }
                # Set defaults for symbols not returned
                for s in need:
                    if s not in PRICE_CACHE:
                        PRICE_CACHE[s] = {"data": {"price_usd": 0, "change_24h": 0}, "ts": datetime.now(timezone.utc)}
            else:
                logger.warning(f"CoinGecko returned {resp.status_code}")
        except Exception as e:
            logger.error(f"CoinGecko fetch error: {e}")

    return {s: PRICE_CACHE[s]["data"] for s in symbols if s in PRICE_CACHE}


@router.post("/sync/prices")
async def sync_prices(request: Request):
    """Manually trigger price sync."""
    user_id = await get_current_user(request)
    # Clear cache to force refresh
    global PRICE_CACHE
    PRICE_CACHE = {}
    return {"success": True, "message": "Price cache cleared. Next fetch will get fresh data."}


@router.get("/prices")
async def get_prices():
    """Get current prices for known tokens."""
    symbols = list(COINGECKO_IDS.keys())
    prices = await fetch_prices(symbols)
    return [
        {
            "symbol": sym,
            "name": COINGECKO_IDS.get(sym, sym).replace("-", " ").title(),
            "price_usd": p["price_usd"],
            "change_24h": p["change_24h"],
        }
        for sym, p in prices.items()
    ]


@router.post("/wallets/connect")
async def connect_wallet(
    body: WalletConnectRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    wallet_address = body.wallet_address.lower()
    chain = body.chain

    if not validate_wallet_address(wallet_address, chain):
        raise HTTPException(status_code=400, detail=f"Invalid {chain} wallet address format")

    result = await db.execute(
        select(UserWallet).where(
            UserWallet.user_id == user_id,
            UserWallet.wallet_address == wallet_address,
            UserWallet.chain == chain,
        )
    )
    existing = result.scalar_one_or_none()

    if existing:
        existing.is_active = True
        existing.connected_at = datetime.now(timezone.utc)
    else:
        wallet = UserWallet(
            user_id=user_id,
            wallet_address=wallet_address,
            chain=chain,
            connected_at=datetime.now(timezone.utc),
        )
        db.add(wallet)

    await db.commit()
    return {"success": True, "message": "Wallet connected", "wallet_address": wallet_address, "chain": chain}


@router.get("/wallets")
async def list_wallets(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)

    result = await db.execute(
        select(UserWallet).where(
            UserWallet.user_id == user_id,
            UserWallet.is_active == True,
        )
    )
    wallets = result.scalars().all()

    # Fetch fresh prices for native symbols
    chain_native = {"ethereum": "ETH", "polygon": "MATIC", "bsc": "BNB", "solana": "SOL", "avalanche": "AVAX"}
    native_syms = list({chain_native.get(w.chain, "ETH") for w in wallets})
    prices = await fetch_prices(native_syms) if native_syms else {}

    data = []
    for w in wallets:
        nsym = chain_native.get(w.chain, "ETH")
        p = prices.get(nsym, {})
        data.append({
            "id": w.id,
            "wallet_address": w.wallet_address,
            "chain": w.chain,
            "balance_usd": float(w.balance_usd),
            "balance_native": float(w.balance_native),
            "native_price_usd": p.get("price_usd", 0),
            "native_change_24h": p.get("change_24h", 0),
            "connected_at": w.connected_at.isoformat(),
            "last_synced": w.last_synced.isoformat() if w.last_synced else None,
        })
    return data


@router.delete("/wallets/{wallet_id}")
async def disconnect_wallet(wallet_id: str, request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    result = await db.execute(
        select(UserWallet).where(UserWallet.id == wallet_id, UserWallet.user_id == user_id)
    )
    wallet = result.scalar_one_or_none()
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")
    wallet.is_active = False
    await db.commit()
    return {"success": True, "message": "Wallet disconnected"}


@router.get("/portfolio/summary")
async def get_portfolio_summary(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)

    wallets_result = await db.execute(
        select(UserWallet).where(UserWallet.user_id == user_id, UserWallet.is_active == True)
    )
    wallets = wallets_result.scalars().all()

    if not wallets:
        return {"total_balance_usd": 0.0, "wallets": [], "top_holdings": [], "chains": [], "total_change_24h": 0}

    total_balance = 0.0
    total_change = 0.0
    chains = set()
    wallet_balances = []

    for wallet in wallets:
        chains.add(wallet.chain)
        balance = float(wallet.balance_usd or 0)
        total_balance += balance
        wallet_balances.append({
            "id": wallet.id,
            "address": f"{wallet.wallet_address[:6]}...{wallet.wallet_address[-4:]}",
            "chain": wallet.chain,
            "balance_usd": balance,
        })

    holdings_result = await db.execute(
        select(CryptoHolding).where(
            CryptoHolding.user_id == user_id,
        ).order_by(CryptoHolding.balance_usd.desc()).limit(10)
    )
    top_holdings = holdings_result.scalars().all()

    # Fetch live prices for top holdings
    syms = list({h.token_symbol for h in top_holdings})
    live_prices = await fetch_prices(syms) if syms else {}

    top_data = []
    for h in top_holdings:
        lp = live_prices.get(h.token_symbol, {})
        change = lp.get("change_24h", 0)
        total_change += float(h.balance_usd or 0) * (change / 100) if change else 0
        top_data.append({
            "token_symbol": h.token_symbol,
            "token_name": h.token_name,
            "balance": float(h.balance),
            "balance_usd": float(h.balance_usd),
            "price_usd": lp.get("price_usd", float(h.price_usd)),
            "change_24h": change,
            "chain": h.chain,
        })

    return {
        "total_balance_usd": total_balance,
        "total_change_24h": total_change,
        "wallets": wallet_balances,
        "chains": list(chains),
        "top_holdings": top_data,
    }


@router.get("/portfolio/holdings")
async def get_portfolio_holdings(
    request: Request,
    wallet_id: Optional[str] = Query(None),
    chain: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    user_id = await get_current_user(request)
    query = select(CryptoHolding).where(CryptoHolding.user_id == user_id)
    if wallet_id:
        query = query.where(CryptoHolding.wallet_id == wallet_id)
    if chain:
        query = query.where(CryptoHolding.chain == chain)
    query = query.order_by(CryptoHolding.balance_usd.desc())
    result = await db.execute(query)
    holdings = result.scalars().all()

    syms = list({h.token_symbol for h in holdings})
    live_prices = await fetch_prices(syms) if syms else {}

    return [
        {
            "id": h.id,
            "token_symbol": h.token_symbol,
            "token_name": h.token_name,
            "token_address": h.token_address,
            "chain": h.chain,
            "balance": float(h.balance),
            "balance_usd": float(h.balance_usd),
            "price_usd": live_prices.get(h.token_symbol, {}).get("price_usd", float(h.price_usd)),
            "change_24h": live_prices.get(h.token_symbol, {}).get("change_24h", 0),
            "last_updated": h.last_updated.isoformat(),
        }
        for h in holdings
    ]


@router.get("/portfolio/allocation")
async def get_portfolio_allocation(request: Request, db: AsyncSession = Depends(get_db)):
    user_id = await get_current_user(request)
    by_chain = await db.execute(
        select(
            CryptoHolding.chain,
            func.sum(CryptoHolding.balance_usd).label("total")
        ).where(CryptoHolding.user_id == user_id).group_by(CryptoHolding.chain)
    )
    chain_data = by_chain.all()
    total = sum(row[1] or 0 for row in chain_data)

    return {
        "by_chain": [
            {
                "chain": row[0],
                "balance_usd": float(row[1] or 0),
                "percentage": float((row[1] or 0) / total * 100) if total > 0 else 0,
            }
            for row in chain_data
        ],
        "total_usd": float(total),
    }
