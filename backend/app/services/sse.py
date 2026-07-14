import asyncio
import json
from typing import Dict, Set

class SSEManager:
    """Simple SSE (Server-Sent Events) manager — one event bus per user."""

    def __init__(self):
        self._users: Dict[str, Set[asyncio.Queue]] = {}

    def subscribe(self, user_id: str) -> asyncio.Queue:
        if user_id not in self._users:
            self._users[user_id] = set()
        q: asyncio.Queue = asyncio.Queue()
        self._users[user_id].add(q)
        return q

    def unsubscribe(self, user_id: str, q: asyncio.Queue):
        if user_id in self._users:
            self._users[user_id].discard(q)
            if not self._users[user_id]:
                del self._users[user_id]

    async def publish(self, user_id: str, event: str, data: dict):
        if user_id not in self._users:
            return
        payload = f"event: {event}\ndata: {json.dumps(data)}\n\n"
        for q in self._users[user_id].copy():
            try:
                await q.put(payload)
            except Exception:
                pass

sse_manager = SSEManager()
