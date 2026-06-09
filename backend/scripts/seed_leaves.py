"""Generate randomized leave records for the existing seeded employees.

Creates a mix that exercises every feature of the leaves UI:
- Some employees never took an annual leave (highest priority).
- Distinct "last annual leave" dates spread over the last 12 months.
- A few sick leaves, including one ending yesterday so today's
  "returns from sick leave" section is non-empty.
- A few leaves active today so the active-leaves section shows.
- A handful with `return_team_id` already filled (confirmed returns).

Usage:
    python -m scripts.seed_leaves
"""

from __future__ import annotations

import random
from datetime import date, timedelta

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Employee, Leave, Team

LEAVE_REASONS = {
    "اعتيادية": [
        None,
        "إجازة عائلية",
        "سفر خارج المملكة",
        "ظروف خاصة",
        "زيارة الأقارب",
        None,
    ],
    "مرضية": [
        "نزلة برد شديدة",
        "إصابة في العمل",
        "عملية جراحية بسيطة",
        "حمى وأعراض إنفلونزا",
        None,
    ],
    "عرضية": [
        "ظرف عائلي طارئ",
        "حادث مروري",
        "ظرف عابر",
        "موعد رسمي",
        None,
    ],
    "أبوة": ["ولادة"],
    "وفاة": ["وفاة قريب من الدرجة الأولى"],
}


def _pick_reason(leave_type: str) -> str | None:
    options = LEAVE_REASONS.get(leave_type, [None])
    return random.choice(options)


def _add_leave(
    session,
    rng: random.Random,
    employee: Employee,
    leave_type: str,
    start: date,
    days: int,
    return_team_id: int | None = None,
) -> Leave:
    end = start + timedelta(days=days - 1)
    leave = Leave(
        employee_id=employee.id,
        type=leave_type,
        start_date=start,
        end_date=end,
        reason=_pick_reason(leave_type),
        return_team_id=return_team_id if leave_type == "مرضية" else None,
        original_team_id=employee.team_id,
    )
    session.add(leave)
    return leave


def seed(rng: random.Random | None = None) -> None:
    rng = rng or random.Random(42)
    today = date.today()

    with SessionLocal() as session:
        # Wipe existing leaves so reruns are idempotent.
        session.query(Leave).delete()
        session.commit()

        employees = session.execute(
            select(Employee).order_by(Employee.id)
        ).scalars().all()
        teams = {t.id: t for t in session.execute(select(Team)).scalars().all()}

        if not employees:
            print("No employees found — run `python -m scripts.seed` first.")
            return

        other_team_ids = list(teams.keys())

        # Reserve ~3 employees with no annual leave at all (top priority).
        no_leave_emp_ids = {e.id for e in rng.sample(employees, k=min(3, len(employees)))}

        for emp in employees:
            if emp.id in no_leave_emp_ids:
                # Still give them 1-2 sick / emergency leaves so the record
                # isn't completely empty — they just never took annual.
                for _ in range(rng.randint(1, 2)):
                    s = today - timedelta(days=rng.randint(20, 320))
                    _add_leave(
                        session, rng, emp,
                        rng.choice(["مرضية", "عرضية"]),
                        s, rng.randint(1, 3),
                    )
                continue

            # 2-4 annual leaves spread over the last year, oldest first.
            n_annual = rng.randint(2, 4)
            offsets = sorted(
                rng.sample(range(15, 350), k=n_annual), reverse=True,
            )
            for off in offsets:
                start = today - timedelta(days=off)
                _add_leave(
                    session, rng, emp,
                    "اعتيادية", start, rng.randint(3, 14),
                )

            # ~70% chance of a sick leave somewhere in the last 6 months.
            if rng.random() < 0.7:
                sick_start = today - timedelta(days=rng.randint(20, 180))
                possible_returns = [tid for tid in other_team_ids if tid != emp.team_id]
                return_team = (
                    rng.choice(possible_returns)
                    if possible_returns and rng.random() < 0.6
                    else None
                )
                _add_leave(
                    session, rng, emp,
                    "مرضية", sick_start, rng.randint(1, 4),
                    return_team_id=return_team,
                )

            # ~30% chance of an emergency leave.
            if rng.random() < 0.3:
                em_start = today - timedelta(days=rng.randint(10, 200))
                _add_leave(
                    session, rng, emp,
                    "عرضية", em_start, rng.randint(1, 2),
                )

        # ----- guarantee at least one of every leave type for visual variety -----
        rare_pool = [
            e for e in employees if e.id not in no_leave_emp_ids
        ]
        rare_assignments = [
            ("أبوة", rng.randint(7, 14), rng.randint(150, 320)),
            ("عرضية", rng.randint(1, 2), rng.randint(40, 200)),
            ("وفاة", rng.randint(3, 5), rng.randint(60, 250)),
        ]
        for leave_type, days, days_back in rare_assignments:
            if not rare_pool:
                break
            emp = rng.choice(rare_pool)
            rare_pool.remove(emp)
            start = today - timedelta(days=days_back)
            # Drop overlapping rows to keep the overlap rule satisfied later.
            session.query(Leave).filter(
                Leave.employee_id == emp.id,
                Leave.start_date <= start + timedelta(days=days - 1),
                Leave.end_date >= start,
            ).delete()
            _add_leave(session, rng, emp, leave_type, start, days)

        # ----- guaranteed showcase records -----
        # Pick 2 employees and give them a sick leave that ENDED YESTERDAY,
        # so the "returns today" section is non-empty regardless of randomness.
        showcase_returns = rng.sample(
            [e for e in employees if e.id not in no_leave_emp_ids],
            k=min(2, len(employees) - len(no_leave_emp_ids)),
        )
        for emp in showcase_returns:
            yesterday = today - timedelta(days=1)
            start = yesterday - timedelta(days=rng.randint(1, 3))
            # Clear any sick leaves that would overlap.
            session.query(Leave).filter(
                Leave.employee_id == emp.id,
                Leave.type == "مرضية",
                Leave.end_date >= start,
                Leave.start_date <= yesterday,
            ).delete()
            _add_leave(session, rng, emp, "مرضية", start, (yesterday - start).days + 1)

        # Pick 2 more and give them an active leave that spans today
        # (start ≤ today ≤ end).
        active_pool = [
            e for e in employees
            if e.id not in no_leave_emp_ids
            and e.id not in {x.id for x in showcase_returns}
        ]
        showcase_active = rng.sample(active_pool, k=min(2, len(active_pool)))
        for emp in showcase_active:
            start = today - timedelta(days=rng.randint(1, 3))
            end = today + timedelta(days=rng.randint(2, 6))
            # Drop any annual leaves that would overlap so we don't violate
            # the overlap rule when this row is later edited via the UI.
            session.query(Leave).filter(
                Leave.employee_id == emp.id,
                Leave.start_date <= end,
                Leave.end_date >= start,
            ).delete()
            _add_leave(
                session, rng, emp, "اعتيادية", start, (end - start).days + 1,
            )

        session.commit()

        total = session.query(Leave).count()
        print(f"Seeded {total} leave records across {len(employees)} employees.")


def main() -> None:
    seed()


if __name__ == "__main__":
    main()
