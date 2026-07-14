import sys; sys.path.insert(0,'.')
import asyncio
from app.workers.telegram_polling import simple_parse, match_goal, _goal_keywords
from app.core.db import async_session
from sqlalchemy import select
from app.models.goal import SavingGoal

async def test():
    tests = [
        "gw mau nabung 2 juta buat beli hp ipong",
        "gw mau nabung 4 juta buat hp",
        "nabung 500rb buat hp ipong",
    ]

    print("=== PARSING ===")
    results = []
    for t in tests:
        r = simple_parse(t)
        results.append(r)
        print(f"Input: {t}")
        print(f"  goal_name={r['goal_name']}, keywords={r['goal_keywords']}")
        print()

    async with async_session() as db:
        print("=== EXISTING GOALS ===")
        rg = await db.execute(select(SavingGoal))
        for g in rg.scalars().all():
            print(f"  {g.name} (Rp{g.current_amount:,.0f}/Rp{g.target_amount:,.0f}) kw={_goal_keywords(g.name)}")

        print()
        print("=== FUZZY MATCH ===")
        for t, r in zip(tests, results):
            if r.get("goal_keywords"):
                m = await match_goal(db, "5adff242-3546-4bb8-997b-37ebb9b52410", r["goal_keywords"])
                if m:
                    print(f"  '{t}' -> MATCH: {m.name}")
                else:
                    print(f"  '{t}' -> NO MATCH")

asyncio.run(test())
