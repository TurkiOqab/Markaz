import sys
sys.stdout.reconfigure(encoding="utf-8")
from app.db import SessionLocal
from app.services.leaves import priority_ranking, returns_today, active_today

with SessionLocal() as db:
    p = priority_ranking(db)
    print(f"priority items: {len(p)}")
    for r in p[:3]:
        print(f"  #{p.index(r)+1} {r['name']} last={r['last_annual_leave_date']} days_since={r['days_since_last_leave']}")
    rt = returns_today(db)
    print(f"returns today: {len(rt)}")
    for r in rt:
        print(f"  {r['employee_name']} ended {r['end_date']}")
    a = active_today(db)
    print(f"active today: {len(a)}")
    for r in a:
        print(f"  {r['employee_name']} {r['type']} {r['start_date']} -> {r['end_date']}")
