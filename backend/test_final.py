from app.workers.telegram_polling import simple_parse

tests = [
    # Transaction tests
    "bensin 25 ribu",
    "makan siang 35rb",
    "di kasih uang sama bos 100 ribu",
    "nemu uang di jalan 50rb",
    "tambahan uang 100 ribu",
    "gaji 5 juta",
    "bonus 500rb",
    "beli bensin 50rb",
    "transfer 100rb",
    "transfer dari mama 200rb",
    "kiriman orang tua 1jt",
    "dapet rejeki 75rb",
    "thr lebaran 2jt",
    "token listrik 500rb",
    "beli token 200rb",
    "jajan 15rb",
    "isi pulsa 50rb",
    "ngopi 25rb",
    "langganan netflix 185rb",
    "bayar wifi 150rb",
    "beli token listrik 200rb",
]

print(f"{'Status':>8} | {'Type':>8} | {'Amount':>12} | {'Description':<35} | {'Category'}")
print("="*90)
for t in tests:
    r = simple_parse(t)
    ok = "OK" if r.get("type") in ("income", "expense") else "FAIL"
    print(f"{ok:>8} | {r['type']:>8} | Rp{r['amount']:>10,.0f} | {r['description']:<35} | {r['category']}")
