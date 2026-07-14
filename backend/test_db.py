import asyncio, aiosqlite

async def check():
    async with aiosqlite.connect("webfinance.db") as db:
        cur = await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='reminders'")
        r = await cur.fetchone()
        if r:
            print("reminders table EXISTS")
            cur = await db.execute("SELECT id, title, amount, category, day_of_month, is_active FROM reminders")
            rows = await cur.fetchall()
            for r in rows:
                print(f"  {r[0][:8]}... {r[1]} Rp{r[2]:,.0f} cat={r[3]} day={r[4]} active={r[5]}")
        else:
            print("reminders table NOT FOUND - need restart")

asyncio.run(check())
