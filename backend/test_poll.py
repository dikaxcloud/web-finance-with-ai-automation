"""Test polling flow directly."""
import asyncio
import httpx

TOKEN = "8690855589:AAH_QQmK41TQSjxm5bKBc-PY2yj0llh2kFE"
CHAT_ID = "8404114198"


async def test():
    async with httpx.AsyncClient() as client:
        # 1. Fetch messages from Telegram
        resp = await client.get(
            f"https://api.telegram.org/bot{TOKEN}/getUpdates",
            params={"offset": -1, "timeout": 5},
        )
        data = resp.json()
        print("getUpdates response:", data.get("ok"))

        if not data.get("ok") or not data.get("result"):
            print("No messages")
            return

        for update in data["result"]:
            msg = update.get("message", {})
            text = msg.get("text", "")
            chat_id = str(msg.get("chat", {}).get("id", ""))
            msg_id = msg.get("message_id")

            print(f"Message: {text}")
            print(f"Chat ID: {chat_id} (ours: {CHAT_ID})")
            print(f"Match: {chat_id == CHAT_ID}")

            # 2. Simple parse (inline to avoid import issues)
            import re
            original = text
            t = original.lower().strip()

            tipe = "expense"
            if any(w in t.split() or t.startswith(w) for w in ["pemasukan", "pendapatan", "gaji", "bonus", "masuk"]):
                tipe = "income"
            if any(w in t.split() or t.startswith(w) for w in ["pengeluaran", "bayar", "beli", "makan", "habis", "keluar"]):
                tipe = "expense"

            amount = 0
            m = re.search(r"(\d+)\s*(jt|juta)", text)
            if m:
                amount = int(m.group(1)) * 1000000
            m = re.search(r"(\d+)\s*(rb|ribu|ratus)", text)
            if m and amount == 0:
                amount = int(m.group(1)) * 1000
            if amount == 0:
                nums = re.findall(r"(\d[\d.]*)", text)
                for n in nums:
                    val = int(n.replace(".", ""))
                    if val > amount:
                        amount = val

            print(f"Parsed: type={tipe}, amount={amount}")

            # 3. Reply
            if amount > 0:
                reply = f"Test: type={tipe}, amount={amount}, parsed OK"
            else:
                reply = "Test: could not parse"

            r = await client.post(
                f"https://api.telegram.org/bot{TOKEN}/sendMessage",
                json={"chat_id": chat_id, "text": reply},
            )
            print(f"Reply sent: {r.json().get('ok')}")

            # 4. Print full update for debugging
            print(f"Full update: {json.dumps(update, indent=2)}")


if __name__ == "__main__":
    import json
    asyncio.run(test())
