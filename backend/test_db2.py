import asyncio, aiosqlite

async def check():
    async with aiosqlite.connect("webfinance.db") as db:
        cur = await db.execute("SELECT id, title, amount, category, day_of_month, is_active FROM reminders")
        rows = await cur.fetchall()
        for r in rows:
            print(f"{r[0][:8]}... {r[1]} Rp{r[2]:,.0f} cat={r[3]} day={r[4]} active={r[5]}")

asyncio.run(check())
