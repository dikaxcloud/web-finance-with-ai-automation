import sys; sys.path.insert(0,'.')
import asyncio, httpx, re
from datetime import datetime, timezone, date
from sqlalchemy import select
from app.core.db import async_session
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.bill import Bill

async def force():
    async with async_session() as db:
        r = await db.execute(select(TelegramBot).where(TelegramBot.is_active == True))
        bot = r.scalar_one_or_none()
        if not bot:
            print("No bot")
            return

        async with httpx.AsyncClient() as client:
            # Get update 375250819 specifically
            resp = await client.get(
                f"https://api.telegram.org/bot{bot.bot_token}/getUpdates",
                params={"offset": 375250819, "timeout": 5},
            )
            data = resp.json()
            print(f"Updates: {len(data.get('result',[]))}")
            for update in data["result"]:
                msg = update.get("message", {})
                text = msg.get("text", "")
                msg_id = msg.get("message_id")
                chat_id = str(msg.get("chat", {}).get("id", ""))
                print(f"Processing msg {msg_id}: {text}")

                if chat_id != bot.chat_id:
                    print("Chat mismatch")
                    continue

                # Check duplicate
                r2 = await db.execute(select(TelegramMessage).where(TelegramMessage.bot_id == bot.id, TelegramMessage.message_id == msg_id))
                if r2.scalar_one_or_none():
                    print("Already in DB")
                    continue

                t = text.lower().strip()
                is_bill = any(w in t for w in ["tagihan", "bayar"]) and any(w in t for w in ["ingatkan", "ingetin", "inget", "reminder", "pengingat", "jangan lupa", "notifikasi", "penginget"])
                print(f"is_bill={is_bill}")

                if is_bill:
                    day_of_month = None; amount = 0
                    m = re.search(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*(\d+)", t)
                    if m:
                        day_of_month = int(m.group(1))
                        t_clean = re.sub(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*\d+\s*", "", text, flags=re.IGNORECASE)
                    else:
                        day_of_month = datetime.now(timezone.utc).day; t_clean = text
                    am = re.search(r"(\d[\d.]*)\s*(rb|ribu|jt|juta|ratus)?", t_clean)
                    if am:
                        v = int(am.group(1)); sfx = (am.group(2) or "").lower()
                        mult = 1000 if sfx in ("rb","ribu") else 1000000 if sfx in ("jt","juta") else 100 if sfx=="ratus" else 1
                        amount = v * mult
                    bill_name = re.sub(r"^(ingatkan\s+saya\s+untuk\s*|ingatkan\s+saya\s*|ingetin\s+saya\s*|ingetin\s+gw\s*|inget\s+gw\s*|inget\s+saya\s*|reminder\s*|pengingat\s*|jangan\s+lupa\s*)", "", text, flags=re.IGNORECASE)
                    bill_name = re.sub(r"\b(bayar|bayarin)\s*", "", bill_name, flags=re.IGNORECASE).strip()
                    bill_name = re.sub(r"(?:tanggal|tgl)\s*\d+\s*", "", bill_name, flags=re.IGNORECASE)
                    bill_name = re.sub(r"\d[\d.]*\s*(jt|juta|rb|ribu|ratus)?\s*", "", bill_name)
                    bill_name = re.sub(r"\s+", " ", bill_name).strip().strip(",-– ").strip()[:200]
                    cat = "other"
                    if any(w in t for w in ["listrik","token"]): cat="Listrik"
                    elif any(w in t for w in ["wifi","internet","indihome"]): cat="Internet"
                    elif any(w in t for w in ["air","pdam"]): cat="Air"
                    elif any(w in t for w in ["bpjs"]): cat="BPJS"
                    elif any(w in t for w in ["netflix","spotify","disney","youtube"]): cat="Hiburan"
                    elif any(w in t for w in ["sekolah","kuliah","spp","ukt","les","bimbel","privat"]): cat="Pendidikan"
                    elif any(w in t for w in ["kos","kontrakan","sewa"]): cat="Tempat Tinggal"
                    elif any(w in t for w in ["pajak"]): cat="Pajak"
                    elif any(w in t for w in ["kartu","cc","kredit"]): cat="Kartu Kredit"
                    if cat=="other" and bill_name: cat=bill_name
                    print(f"Creating bill: name={bill_name}, amount={amount}, date={day_of_month}, cat={cat}")
                    bill = Bill(user_id=bot.user_id, name=bill_name or "Tagihan", amount=amount or 0, category=cat, due_date=day_of_month or 1, is_recurring=True)
                    db.add(bill); await db.flush()
                    msg_rec = TelegramMessage(bot_id=bot.id, message_id=msg_id, text=text, parsed_data={"type":"bill","bill_id":bill.id}, is_processed=True)
                    db.add(msg_rec); await db.commit()
                    reply = f"Tagihan berhasil dicatat! 🧾\n{bill.name}"
                    if bill.amount>0: reply += f" - Rp{bill.amount:,.0f}"
                    reply += f"\nJatuh tempo tgl {bill.due_date} setiap bulan\n\nKetik 'catat bayar {bill.name}' kalo udah bayar ✅"
                    await client.post(f"https://api.telegram.org/bot{bot.bot_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    print(f"Reply sent: {reply}")

asyncio.run(force())
