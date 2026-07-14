"""
Background polling worker — checks Telegram for new messages.
Uses the SAME async_session as the main app (no separate engine).
SECURITY: decrypts bot tokens from DB before sending to Telegram API.
"""
import asyncio
import httpx
import json
import logging
import re
from datetime import datetime, timezone, date
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.db import async_session as get_session
from app.core.security import decrypt_sensitive
from app.models.telegram import TelegramBot, TelegramMessage
from app.models.transaction import Transaction
from app.models.goal import SavingGoal
from app.models.bill import Bill
from app.services.sse import sse_manager

logger = logging.getLogger("telegram-polling")

POLL_INTERVAL = 10  # seconds

STOP_WORDS = {"beli", "buat", "untuk", "saya", "gw", "gue", "yang", "dan", "di", "ke", "sama", "yg", "nya", "ini", "itu", "dengan"}


def _goal_keywords(name: str) -> set:
    return {w for w in re.findall(r"[a-z0-9]+", name.lower()) if w not in STOP_WORDS and len(w) > 1}


async def match_goal(db, user_id: str, keywords: list[str]):
    """Find best matching SavingGoal by keyword overlap. Match ALL goals (inc. completed)."""
    from sqlalchemy import select
    r = await db.execute(
        select(SavingGoal).where(SavingGoal.user_id == user_id)
    )
    goals = r.scalars().all()
    if not goals or not keywords:
        return None

    kw_set = set(keywords)
    best = None
    best_score = 0
    for g in goals:
        gk = _goal_keywords(g.name)
        if not gk:
            continue
        overlap = len(kw_set & gk)
        if overlap > best_score:
            best_score = overlap
            best = g
    return best if best_score >= 1 else None


def simple_parse(text: str) -> dict:
    """Parse Indonesian financial text — smart inference for any format."""
    original = text.strip()
    t = original.lower().strip()

    # --- Extract amount ---
    amount = 0
    clean_text = original

    for pattern, multiplier in [
        (r"(\d+)\s*(?:jt|juta)", 1_000_000),
        (r"(\d+)\s*(?:rb|ribu|ratus)", 1_000),
    ]:
        if amount == 0:
            m = re.search(pattern, t)
            if m:
                amount = int(m.group(1)) * multiplier
                clean_text = re.sub(r"\d+\s*(?:jt|juta|rb|ribu|ratus)\s*", "", clean_text, flags=re.IGNORECASE)

    if amount == 0:
        nums = re.findall(r"(\d[\d.]*)", t)
        for n in nums:
            val = int(n.replace(".", ""))
            if val > amount:
                amount = val
                clean_text = re.sub(re.escape(n), "", clean_text, count=1)

    if amount == 0:
        m = re.search(r"rp\s*(\d[\d.]*)", t, re.IGNORECASE)
        if m:
            amount = int(m.group(1).replace(".", ""))
            clean_text = re.sub(r"rp\s*\d[\d.]*\s*", "", clean_text, flags=re.IGNORECASE)

    if amount == 0:
        return {"error": "no_amount_found"}

    # Cap ridiculous amounts (prevent overflow/abuse)
    if amount > 9_999_999_999:  # 10B — sanity check
        return {"error": "amount_too_large"}

    # --- Clean description ---
    desc = re.sub(r"\brp\b", "", clean_text, flags=re.IGNORECASE)
    desc = re.sub(r"[,;:!?]+", "", desc)
    desc = re.sub(r"\s+", " ", desc).strip()
    desc = desc.strip("-–.").strip()
    desc = re.sub(r"^\d+\s*", "", desc).strip()

    if not desc or len(desc) < 2:
        m = re.search(r"\d[\d]*\s+(.+)", original)
        if m:
            desc = m.group(1).strip()
        else:
            desc = original.strip()

    tl = t.lower()

    # --- SMART TYPE INFERENCE ---
    income_signals = [
        "dikasih", "diberi", "di kasih", "di beri", "dapat", "dapet",
        "nemu", "ketemu", "tamabahan", "tambahan",
        "bonus", "hadiah", "kaget", "rejeki", "rezeki", "recehan",
        "pemberian", "kiriman", "transfer masuk", "cair", "dicairkan",
        "pemasukan", "pendapatan", "gaji", "honor", "fee", "commission",
        "dividen", "bagi hasil", "masuk", "uang masuk",
        "hasil", "keuntungan", "untung", "profit",
        "dapet duit", "dapat uang", "dapat duit", "terima uang", "menerima",
        "transferan", "kiriman", "dikirim", "dari mama", "dari papa",
        "dari bos", "dari kantor", "cairan", "dana masuk",
        "rejeki nomplok", "dapat bonus", "thr", "tunjangan",
    ]

    expense_signals = [
        "pengeluaran", "bayar", "beli", "makan", "habis", "keluar",
        "tagihan", "belanja", "bensin", "parkir", "tol",
        "gofood", "grabfood", "gojek", "grab",
        "bayarin", "transfer keluar", "transfer",
        "cicilan", "angsuran", "bayar utang", "utang",
        "is ulang", "topup", "top up", "belikan",
        "keluar uang", "uang keluar", "keluar duit",
        "jajan", "ngopi", "makan siang", "makan malam",
        "demi", "buat bayar", "keperluan", "belanja bulanan",
        "langganan", "subscribe", "subs",
        "beli token", "token listrik", "isi pulsa", "pulsa",
    ]

    is_income = False
    is_expense = False

    receiving_patterns = [
        r"dikasih\s+uang", r"di\s*kasih\s+uang", r"diberi\s+uang", r"di\s*beri\s+uang",
        r"dapet\s+uang", r"da[pt]et\s+uang", r"dapat\s+uang",
        r"nemu\s+uang", r"ketemu\s+uang",
        r"tambahan\s+uang", r"uang\s+tambahan",
        r"dikasih.*(?:uang|duit|rp|duid)", r"di\s*kasih.*(?:uang|duit|rp|duid)",
        r"diberi.*(?:uang|duit|rp)", r"dapet.*(?:uang|duit|rp)",
        r"dapat.*(?:uang|duit|rp)", r"nemu.*(?:uang|duit|rp)",
        r"terima\s+.*(?:uang|duit|rp|dana)", r"menerima\s+.*(?:uang|duit|dana)",
        r"(?:dari|transfer)\s+.*(?:mama|papa|bos|kantor|orang)", r"rejeki|rezeki",
        r"dapat\s+bonus|dapet\s+bonus",
        r"thr|tunjangan|cairan",
        r"kiriman\s+dari|transferan\s+dari",
    ]
    for pat in receiving_patterns:
        if re.search(pat, tl):
            is_income = True
            break

    if not is_income:
        for w in income_signals:
            if w in tl.split() or tl.startswith(w):
                is_income = True
                break

    for w in expense_signals:
        if w in tl.split() or tl.startswith(w):
            is_expense = True
            break

    if re.search(r"(transfer|kiriman|kirim|terima)\s+(dari|orang)", tl):
        is_income = True
        is_expense = False

    if re.search(r"(uang\s+(jajan|saku)|untuk|son|anak|adik)", tl) and not re.search(r"(dikasih|diberi|dapet|dapat|nemu)", tl):
        is_expense = True
        is_income = False

    if re.search(r"^transfer\s+\d", tl) and not re.search(r"dari", tl):
        is_expense = True
        is_income = False

    if is_income and not is_expense:
        tipe = "income"
    elif is_expense and not is_income:
        tipe = "expense"
    elif is_income and is_expense:
        tipe = "income"
    else:
        receiving_words = ["dikasih", "diberi", "dapat", "dapet", "nemu", "tambahan", "bonus", "hadiah", "rejeki", "kiriman", "transfer"]
        spending_words = ["bayar", "beli", "makan", "bensin", "parkir", "belanja", "jajan", "son", "untuk"]

        if any(w in tl for w in receiving_words):
            tipe = "income"
        elif any(w in tl.split() for w in spending_words):
            tipe = "expense"
        elif tl.startswith("uang "):
            if any(w in tl for w in ["son", "untuk", "adik", "kakak", "anak"]):
                tipe = "expense"
            else:
                tipe = "income"
        else:
            tipe = "expense"

    # --- Extract goal name from saving patterns ---
    goal_name = None
    goal_keywords = None
    goal_match = re.search(
        r"(?:nabung|menabung|tabungan|saving|nabungin|ditabung|ditabungin|simpan)\s*"
        r"(?:\d[\d.]*\s*(?:jt|juta|rb|ribu|ratus|k)\s*)?"
        r"(?:buat|untuk|beli|biarin|bikinin|nyicil|cicil|ke)"
        r"\s+(.+)",
        tl,
    )
    if goal_match:
        raw = goal_match.group(1).strip()
        raw = re.sub(r"\brp\b", "", raw).strip()
        for sep in [" dan ", " serta ", " trus ", " terus ", " lalu "]:
            raw = raw.split(sep)[0]
        goal_name = raw.strip().title()
        STOP = {"beli", "buat", "untuk", "saya", "gw", "gue", "yang", "dan", "di", "ke", "sama"}
        goal_keywords = [w for w in re.findall(r"[a-z0-9]+", raw.lower()) if w not in STOP and len(w) > 1]

    # --- Determine category ---
    category = "Lainnya"

    if any(w in tl for w in ["nabung", "menabung", "tabungan", "simpan", "menyimpan", "saving", "ditabung", "ditabungkan", "nabungin", "ditabungin"]):
        category = "Tabungan"
        tipe = "saving"
    elif any(w in tl for w in ["gaji", "honor", "freelance", "proyek", "project", "pendapatan"]):
        category = "Gaji"
    elif any(w in tl for w in ["dikasih", "diberi", "di kasih", "dapet", "dapat", "nemu", "hadiah", "bonus", "rejeki", "rezeki"]):
        category = "Hadiah"
        tipe = "income"
    elif any(w in tl for w in ["makan", "kfc", "gofood", "grabfood", "kopi", "ngopi", "nasi", "restoran", "cafe", "soto", "bakso", "ayam", "nasgor", "mie", "sate", "gado", "jus", "teh", "minum", "jajan", "snack", "camilan"]):
        category = "Makanan"
    elif any(w in tl for w in ["bensin", "gojek", "grab", "taxi", "angkot", "bus", "bbm", "solar", "parkir", "toll", "tol", "bahan bakar", "naik"]):
        category = "Transportasi"
    elif any(w in tl for w in ["listrik", "air", "pulsa", "internet", "bpjs", "wifi", "telkom", "pdam", "telpon", "token listrik", "token"]):
        category = "Tagihan"
    elif any(w in tl for w in ["beli", "sepatu", "baju", "tas", "skincare", "cosmetic", "belanja", "buku", "thrift", "fashion"]):
        category = "Belanja"
    elif any(w in tl for w in ["nonton", "film", "game", "netflix", "spotify", "hiburan", "bioskop", "playstation", "steam"]):
        category = "Hiburan"
    elif any(w in tl for w in ["obat", "dokter", "rumah sakit", "klinik", "rs", "spesialis", "berobat", "sakit", "vaksin"]):
        category = "Kesehatan"
    elif any(w in tl for w in ["buku", "kursus", "les", "kuliah", "sekolah", "uang saku", "modul", "training", "belajar", "kelas"]):
        category = "Pendidikan"
    elif any(w in tl for w in ["saham", "crypto", "investasi", "dividen", "reksadana", "emas", "kripto", "bitcoin"]):
        category = "Investasi"

    if tipe == "expense" and category in ["Gaji", "Hadiah", "Bonus"]:
        tipe = "income"

    if goal_name and tipe == "saving":
        desc = goal_name

    logger.info(f"Parse OK: type={tipe}, amount={amount}, desc='{desc}', cat={category}, goal='{goal_name}'")

    return {
        "type": tipe,
        "amount": amount,
        "description": desc[:200],
        "category": category,
        "goal_name": goal_name,
        "goal_keywords": goal_keywords,
    }


async def poll_bot(db: AsyncSession, bot: TelegramBot, client: httpx.AsyncClient):
    """Check for new messages from this bot.
    SECURITY: decrypt the bot token before sending to Telegram API.
    """
    # ⚠️  bot.bot_token is ENCRYPTED in DB — decrypt before use
    try:
        plain_token = decrypt_sensitive(bot.bot_token)
    except Exception as e:
        logger.error(f"Failed to decrypt bot token for bot {bot.id}: {e}")
        return

    try:
        offset = bot.last_update_id + 1 if bot.last_update_id else None
        params = {"timeout": 5}
        if offset:
            params["offset"] = offset
        resp = await client.get(
            f"https://api.telegram.org/bot{plain_token}/getUpdates",
            params=params,
        )
        if resp.status_code != 200:
            return

        data = resp.json()
        if not data.get("ok") or not data.get("result"):
            return

        for update in data["result"]:
            message = update.get("message", {})
            text = message.get("text", "")
            message_id = message.get("message_id")
            chat_id = str(message.get("chat", {}).get("id", ""))

            if not text or not message_id or chat_id != bot.chat_id:
                continue

            # Check duplicate
            existing = await db.execute(
                select(TelegramMessage).where(
                    TelegramMessage.bot_id == bot.id,
                    TelegramMessage.message_id == message_id,
                )
            )
            if existing.scalar_one_or_none():
                continue

            t = text.lower().strip()

            # ─── SPLIT MULTI-INTENT MESSAGES ───
            parts = [text]
            if "," in text or ";" in text or " dan " in text.lower() or " terus " in text.lower():
                split = re.split(r"\s*[,;]\s*|\s+dan\s+|\s+terus\s+", text)
                split = [s.strip() for s in split if s.strip()]
                if len(split) > 1:
                    parts = split

            for part_text in parts:
                t = part_text.lower().strip()

                # ─── BILL / TAGIHAN DETECTION ───
                is_bill = any(w in t for w in ["tagihan", "bayar"]) and any(w in t for w in ["ingatkan", "ingetin", "inget", "reminder", "pengingat", "jangan lupa", "notifikasi", "penginget"])

                if is_bill:
                    day_of_month = None; amount = 0
                    m = re.search(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*(\d+)", t)
                    if m:
                        day_of_month = int(m.group(1))
                        t_clean = re.sub(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*\d+\s*", "", part_text, flags=re.IGNORECASE)
                    else:
                        day_of_month = datetime.now(timezone.utc).day; t_clean = part_text
                    am = re.search(r"(\d[\d.]*)\s*(rb|ribu|jt|juta|ratus)?", t_clean)
                    if am:
                        v = int(am.group(1)); sfx = (am.group(2) or "").lower()
                        mult = 1000 if sfx in ("rb","ribu") else 1000000 if sfx in ("jt","juta") else 100 if sfx=="ratus" else 1
                        amount = v * mult
                        if amount > 9_999_999_999:
                            amount = 0  # sanity cap
                    bill_name = re.sub(r"^(ingatkan\s+saya\s+untuk\s*|ingatkan\s+saya\s*|ingetin\s+saya\s*|ingetin\s+gw\s*|inget\s+gw\s*|inget\s+saya\s*|reminder\s*|pengingat\s*|jangan\s+lupa\s*)", "", part_text, flags=re.IGNORECASE)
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
                    bill = Bill(user_id=bot.user_id, name=bill_name or "Tagihan", amount=min(amount or 0, 9_999_999_999), category=cat, due_date=day_of_month or 1, is_recurring=True)
                    db.add(bill); await db.flush()
                    msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"bill","bill_id":bill.id,"name":bill.name,"amount":bill.amount}, is_processed=True)
                    db.add(msg_rec); await db.commit()
                    reply = f"Tagihan berhasil dicatat! 🧾\n{bill.name}"
                    if bill.amount>0: reply += f" - Rp{bill.amount:,.0f}"
                    reply += f"\nJatuh tempo tgl {bill.due_date} setiap bulan\n\nKetik 'catat bayar {bill.name}' kalo udah bayar ✅"
                    await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    continue

                # ─── LIST REMINDERS ───
                if any(w in t for w in ["reminderku","reminder saya","daftar reminder","pengingat","tunjukin reminder"]):
                    from app.models.reminder import Reminder as R2
                    rr = await db.execute(select(R2).where(R2.user_id==bot.user_id, R2.is_active==True))
                    rlist = rr.scalars().all()
                    reply = "Reminder aktif Anda:\n\n" if rlist else "Belum ada reminder aktif."
                    for i,r2 in enumerate(rlist,1):
                        reply += f"{i}. {r2.title}"
                        if r2.amount: reply += f" (Rp{r2.amount:,.0f})"
                        if r2.day_of_month: reply += f" - Tgl {r2.day_of_month}"
                        reply += "\n"
                    msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"list_reminders"}, is_processed=True)
                    db.add(msg_rec); await db.commit()
                    await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    continue

                # ─── MARK BILL AS PAID ───
                if re.search(r"catat\s+bayar\s+",t) or re.search(r"udah\s+bayar\s+",t) or re.search(r"sudah\s+dibayar\s+",t):
                    bill_kw = re.sub(r"(catat\s+bayar\s*|udah\s+bayar\s*|sudah\s+dibayar\s*)","",t,flags=re.IGNORECASE).strip()
                    r = await db.execute(select(Bill).where(Bill.user_id==bot.user_id, Bill.name.ilike(f"%{bill_kw}%"), Bill.is_paid==False).limit(1))
                    bill = r.scalar_one_or_none()
                    if bill:
                        today = date.today(); bill.is_paid=True; bill.paid_month=today.month; bill.paid_year=today.year
                        txn = Transaction(user_id=bot.user_id, type="expense", amount=bill.amount, description=f"Bayar {bill.name}", category_name=bill.category, source="telegram", transaction_date=datetime.now(timezone.utc))
                        db.add(txn); await db.flush()
                        msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"bill_paid","bill_id":bill.id}, is_processed=True)
                        db.add(msg_rec); await db.commit()
                        reply = f"✅ {bill.name} sudah dibayar! Rp{bill.amount:,.0f}\nBulan depan bakal ingetin lagi ya 🗓️"
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    else:
                        reply = f"Tagihan '{bill_kw}' gak ketemu atau udah dibayar."
                        msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"bill_paid_error"}, is_processed=True)
                        db.add(msg_rec); await db.commit()
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    continue

                # ─── REMINDER (non-bill) ───
                if any(w in t for w in ["ingatkan","ingetin","inget","reminder","pengingat","jangan lupa","notifikasi","penginget"]) and not is_bill:
                    from app.models.reminder import Reminder as RemindModel
                    amount=0; day_of_month=None; rtype="monthly" if any(w in t for w in ["setiap","tiap","bulan"]) else "one_time"
                    m = re.search(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*(\d+)",t)
                    if m:
                        day_of_month=int(m.group(1)); rtype="monthly"
                        t_clean = re.sub(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*\d+\s*","",part_text,flags=re.IGNORECASE)
                    else: t_clean=part_text
                    am = re.search(r"(\d[\d.]*)\s*(rb|ribu|jt|juta|ratus)?",t_clean)
                    if am:
                        v=int(am.group(1)); sfx=(am.group(2) or "").lower()
                        mult=1000 if sfx in ("rb","ribu") else 1000000 if sfx in ("jt","juta") else 100 if sfx=="ratus" else 1
                        amount=min(v*mult, 9_999_999_999)
                    title = re.sub(r"^(ingatkan\s+saya\s+untuk\s*|ingatkan\s+saya\s*|ingetin\s+gw\s*|ingetin\s+saya\s*|inget\s+gw\s*|inget\s+saya\s*|reminder\s*|pengingat\s*)","",part_text,flags=re.IGNORECASE)
                    title = re.sub(r"(?:tanggal|tgl)\s*\d+\s*","",title,flags=re.IGNORECASE)
                    title = re.sub(r",?\s*(setiap|tiap)\s*(bulan|hari|minggu|tanggal\s*\d+)","",title,flags=re.IGNORECASE)
                    title = re.sub(r"\s+(paling lambat|sebelum)\s+(tanggal|tgl)?\s*\d+","",title,flags=re.IGNORECASE)
                    title = re.sub(r"\s+di setiap bulannya","",title,flags=re.IGNORECASE)
                    title = re.sub(r"\d[\d.]*\s*(jt|juta|rb|ribu|ratus)?\s*","",title)
                    title = re.sub(r"\s+"," ",title).strip()
                    reminder = RemindModel(user_id=bot.user_id, title=title, description=part_text, amount=amount, category="Lainnya", reminder_type=rtype, day_of_month=day_of_month or None, is_active=True)
                    db.add(reminder); await db.flush()
                    msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"reminder","reminder_id":reminder.id}, is_processed=True)
                    db.add(msg_rec); await db.commit()
                    reply = f"Reminder berhasil dibuat!"
                    if day_of_month: reply += f" Saya akan ingatkan setiap tanggal {day_of_month}"
                    if amount: reply += f" sebesar Rp{amount:,.0f}"
                    await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply+"."})
                    continue

                # ─── BUDGET DETECTION ───
                if any(w in t for w in ["budget", "anggaran", "buget", "budgeting"]):
                    from app.models.transaction import Budget as BudgetModel
                    bud_text = re.sub(r"(buat|bikin|set|setting|simpan|tambah|add|create)\s*(budget|anggaran|buget|budgeting)?\s*", "", part_text, flags=re.IGNORECASE)
                    bud_text = bud_text.strip().strip(",;:-–").strip()
                    bud_amount = 0
                    for pat, mult in [(r"(\d+)\s*(?:jt|juta)", 1_000_000), (r"(\d+)\s*(?:rb|ribu|ratus)", 1_000)]:
                        m = re.search(pat, bud_text.lower())
                        if m: bud_amount = int(m.group(1)) * mult; bud_text = re.sub(pat, "", bud_text, flags=re.IGNORECASE); break
                    if bud_amount == 0:
                        nums = re.findall(r"(\d[\d.]*)", bud_text)
                        for n in nums: bud_amount = max(bud_amount, int(n.replace(".", "")))
                    if bud_amount == 0:
                        m = re.search(r"rp\s*(\d[\d.]*)", bud_text, re.IGNORECASE)
                        if m: bud_amount = int(m.group(1).replace(".", ""))
                    bud_cat = re.sub(r"\d[\d.]*\s*(jt|juta|rb|ribu|ratus|k)?\s*", "", bud_text, flags=re.IGNORECASE)
                    bud_cat = re.sub(r"rp\s*", "", bud_cat, flags=re.IGNORECASE)
                    bud_cat = re.sub(r"\s+", " ", bud_cat).strip().strip(",-–").strip().title()
                    if not bud_cat or bud_amount <= 0 or bud_amount > 9_999_999_999:
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id": chat_id, "text": "Contoh: 'budget makanan 500 ribu' atau 'budget transportasi 1jt'"})
                        continue
                    existing_r = await db.execute(select(BudgetModel).where(BudgetModel.user_id == bot.user_id, BudgetModel.category_name == bud_cat))
                    existing = existing_r.scalar_one_or_none()
                    if existing:
                        existing.amount = bud_amount
                        await db.flush()
                        reply = f"✏️ Budget {bud_cat} diupdate jadi Rp{bud_amount:,.0f}"
                    else:
                        from datetime import datetime, timezone
                        budget = BudgetModel(user_id=bot.user_id, category_name=bud_cat, amount=bud_amount, start_date=datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0), period="monthly")
                        db.add(budget); await db.flush()
                        reply = f"✅ Budget {bud_cat} Rp{bud_amount:,.0f} berhasil dibuat!"
                    msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type":"budget","category":bud_cat,"amount":bud_amount}, is_processed=True)
                    db.add(msg_rec); await db.commit()
                    try: await sse_manager.publish(bot.user_id, "transaction:created", {"type":"budget"})
                    except Exception: pass
                    await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id":chat_id,"text":reply})
                    continue

                # ─── PARSE TRANSACTION ───
                parsed = simple_parse(part_text)

                if not parsed.get("amount"):
                    isQ = any(w in t for w in ["berapa", "total", "jumlah", "brp", "totalan", "?"]) or t.endswith("?")
                    if isQ:
                        from sqlalchemy import func
                        now = datetime.now(timezone.utc)
                        fom = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
                        result = await db.execute(select(func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "income"), 0), func.coalesce(func.sum(Transaction.amount).filter(Transaction.type == "expense"), 0)).where(Transaction.user_id == bot.user_id, Transaction.transaction_date >= fom))
                        inc, exp = result.one()
                        bal = inc - exp
                        cnt = (await db.execute(select(func.count(Transaction.id)).where(Transaction.user_id == bot.user_id, Transaction.transaction_date >= fom))).scalar() or 0
                        a = "Halo! Saya asisten keuangan kamu.\n\n"
                        if "pengeluaran" in t or "keluar" in t: a += f"Pengeluaran bulan ini: Rp{float(exp):,.0f}"
                        elif "pemasukan" in t or "pendapatan" in t or "masuk" in t: a += f"Pemasukan bulan ini: Rp{float(inc):,.0f}"
                        elif "saldo" in t or "sisa" in t or "tabungan" in t: a += f"Saldo saat ini: Rp{float(bal):,.0f}"
                        else: a += f"Total pemasukan: Rp{float(inc):,.0f}\nTotal pengeluaran: Rp{float(exp):,.0f}\nSaldo: Rp{float(bal):,.0f}"
                        if cnt: a += f"\n\nTotal {cnt} transaksi bulan ini."
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id": chat_id, "text": a})
                        msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data={"type": "question", "answer": a}, is_processed=True)
                        db.add(msg_rec); await db.commit()
                    else:
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id": chat_id, "text": "Maaf, saya tidak bisa menemukan nominal dalam pesan Anda. Contoh: 'pengeluaran 25000 makan siang' atau 'bensin 50rb'"})
                    continue

                # ─── SAVING GOAL ───
                goal_id = None
                if parsed.get("type") == "saving":
                    match = await match_goal(db, bot.user_id, parsed.get("goal_keywords") or [])
                    goal_name = parsed.get("goal_name")
                    if not match and goal_name:
                        goal = SavingGoal(user_id=bot.user_id, name=goal_name, target_amount=parsed["amount"]*3, current_amount=0, category="general")
                        db.add(goal); await db.flush()
                        goal_id = str(goal.id); goal.current_amount = 0
                    elif match:
                        goal = match; goal_id = str(goal.id)
                    else:
                        goal = None
                    if goal:
                        if goal.is_completed: goal.is_completed = False
                        goal.current_amount += parsed["amount"]
                        if goal.current_amount >= goal.target_amount: goal.is_completed = True

                # Create transaction
                txn = Transaction(user_id=bot.user_id, type=parsed["type"], amount=parsed["amount"], description=parsed.get("description", part_text[:200]), category_name=parsed.get("category", "Lainnya"), source="telegram", transaction_date=datetime.now(timezone.utc), currency="IDR")
                db.add(txn); await db.flush()
                msg_rec = TelegramMessage(bot_id=bot.id, message_id=message_id, text=text, parsed_data=parsed, transaction_id=txn.id, is_processed=True)
                db.add(msg_rec); bot.last_sync_at = datetime.now(timezone.utc); await db.commit()

                try:
                    await sse_manager.publish(bot.user_id, "transaction:created", {"id": str(txn.id), "type": txn.type, "amount": txn.amount, "description": txn.description, "category_name": txn.category_name, "source": "telegram"})
                except Exception:
                    pass

                if parsed["type"] == "saving": emoji, lbl = "🏦", "Tabungan"
                elif parsed["type"] == "income": emoji, lbl = "📈", "Pemasukan"
                else: emoji, lbl = "💸", "Pengeluaran"
                reply = f"{emoji} {lbl}: Rp{parsed['amount']:,.0f}\n{parsed.get('description', part_text)}"
                if parsed.get("category"): reply += f"\nKategori: {parsed['category']}"
                if goal_id: reply += f"\n🎯 Goal: {goal.name} (progress: Rp{goal.current_amount:,.0f} / Rp{goal.target_amount:,.0f})"
                for attempt in range(2):
                    try:
                        await client.post(f"https://api.telegram.org/bot{plain_token}/sendMessage", json={"chat_id": chat_id, "text": reply}, timeout=10)
                        break
                    except Exception as e:
                        if attempt == 1: logger.error(f"Failed to send reply: {e}")

    except Exception as e:
        logger.error(f"poll_bot error for bot {bot.id}: {e}")
        await db.rollback()

    # Save watermark after success
    if data and data.get("result"):
        try:
            max_uid = max(u["update_id"] for u in data["result"])
            if max_uid > (bot.last_update_id or 0):
                bot.last_update_id = max_uid
                await db.commit()
        except Exception:
            pass


async def run_polling_loop():
    """Main polling loop."""
    logger.info("=== Telegram polling worker started ===")
    while True:
        try:
            async with get_session() as db:
                try:
                    result = await db.execute(
                        select(TelegramBot).where(TelegramBot.is_active == True)
                    )
                    bots = result.scalars().all()
                except Exception:
                    bots = []

                if bots:
                    async with httpx.AsyncClient(timeout=30) as client:
                        for bot in bots:
                            await poll_bot(db, bot, client)
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Polling loop error: {e}")

        await asyncio.sleep(POLL_INTERVAL)
