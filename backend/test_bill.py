import sys; sys.path.insert(0,'.')
import re
from datetime import datetime, timezone

tests = [
    "ingetin gw bayar ukt 19 juta tanggal 20",
    "ingatkan saya bayar listrik 350rb tanggal 15",
    "ingetin gw bayar kos 1jt tiap tanggal 5",
    "jangan lupa bayar bpjs 100rb tanggal 10",
]

for text in tests:
    t = text.lower().strip()
    is_bill = any(w in t for w in ["tagihan", "bayar"]) and any(w in t for w in ["ingatkan", "ingetin", "inget", "reminder", "pengingat", "jangan lupa", "notifikasi", "penginget"])

    day_of_month = None
    amount = 0

    m = re.search(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*(\d+)", t)
    if m:
        day_of_month = int(m.group(1))
        t_clean = re.sub(r"(?:tanggal|tgl|setiap|hari|paling lambat|sebelum|maksimal)\s*(?:tanggal|tgl)?\s*\d+\s*", "", text, flags=re.IGNORECASE)
    else:
        day_of_month = datetime.now(timezone.utc).day
        t_clean = text

    am = re.search(r"(\d[\d.]*)\s*(rb|ribu|jt|juta|ratus)?", t_clean)
    if am:
        v = int(am.group(1))
        sfx = (am.group(2) or "").lower()
        mult = 1000 if sfx in ("rb", "ribu") else 1000000 if sfx in ("jt", "juta") else 100 if sfx == "ratus" else 1
        amount = v * mult

    bill_name = re.sub(r"^(ingatkan\s+saya\s+untuk\s*|ingatkan\s+saya\s*|ingetin\s+saya\s*|ingetin\s+gw\s*|inget\s+gw\s*|inget\s+saya\s*|reminder\s*|pengingat\s*|jangan\s+lupa\s*)", "", text, flags=re.IGNORECASE)
    bill_name = re.sub(r"\b(bayar|bayarin)\s*", "", bill_name, flags=re.IGNORECASE).strip()
    bill_name = re.sub(r"(?:tanggal|tgl)\s*\d+\s*", "", bill_name, flags=re.IGNORECASE)
    bill_name = re.sub(r"\d[\d.]*\s*(jt|juta|rb|ribu|ratus)?\s*", "", bill_name)
    bill_name = re.sub(r"\s+", " ", bill_name).strip()
    bill_name = bill_name.strip(",-– ").strip()

    cat = "other"
    if any(w in t for w in ["listrik", "token"]): cat = "Listrik"
    elif any(w in t for w in ["wifi", "internet", "indihome", "wifi"]): cat = "Internet"
    elif any(w in t for w in ["air", "pdam"]): cat = "Air"
    elif any(w in t for w in ["bpjs"]): cat = "BPJS"
    elif any(w in t for w in ["netflix", "spotify", "disney", "youtube"]): cat = "Hiburan"
    elif any(w in t for w in ["sekolah", "kuliah", "spp", "ukt", "les", "bimbel", "privat"]): cat = "Pendidikan"
    elif any(w in t for w in ["kos", "kontrakan", "sewa"]): cat = "Tempat Tinggal"
    elif any(w in t for w in ["pajak"]): cat = "Pajak"
    elif any(w in t for w in ["kartu", "cc", "kredit"]): cat = "Kartu Kredit"

    if cat == "other" and bill_name:
        cat = bill_name

    print(f"Input: {text}")
    print(f"  is_bill={is_bill}")
    print(f"  name={bill_name}")
    print(f"  amount={amount}")
    print(f"  due_date={day_of_month}")
    print(f"  category={cat}")
    print()
