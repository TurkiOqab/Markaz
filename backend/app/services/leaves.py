"""Leave business logic: balance math, overlap detection, return-team helpers."""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.models import Employee, Leave, RollCall, Team

ANNUAL_QUOTA = 30
SICK_TYPE = "مرضية"
ANNUAL_TYPE = "اعتيادية"


def leave_days(start: date, end: date) -> int:
    return (end - start).days + 1


def has_overlap(
    db: Session, employee_id: int, start: date, end: date, exclude_id: int | None = None
) -> bool:
    """True if another leave for this employee intersects [start, end]."""
    stmt = select(Leave.id).where(
        Leave.employee_id == employee_id,
        Leave.start_date <= end,
        Leave.end_date >= start,
    )
    if exclude_id is not None:
        stmt = stmt.where(Leave.id != exclude_id)
    return db.execute(stmt).first() is not None


def annual_used_in_year(db: Session, employee_id: int, year: int) -> int:
    rows = (
        db.execute(
            select(Leave.start_date, Leave.end_date).where(
                Leave.employee_id == employee_id,
                Leave.type == ANNUAL_TYPE,
                Leave.start_date >= date(year, 1, 1),
                Leave.start_date <= date(year, 12, 31),
            )
        )
        .all()
    )
    return sum(leave_days(s, e) for s, e in rows)


def sick_days_in_year(db: Session, employee_id: int, year: int) -> int:
    rows = (
        db.execute(
            select(Leave.start_date, Leave.end_date).where(
                Leave.employee_id == employee_id,
                Leave.type == SICK_TYPE,
                Leave.start_date >= date(year, 1, 1),
                Leave.start_date <= date(year, 12, 31),
            )
        )
        .all()
    )
    return sum(leave_days(s, e) for s, e in rows)


def total_leaves_in_year(db: Session, employee_id: int, year: int) -> int:
    rows = (
        db.execute(
            select(Leave.id).where(
                Leave.employee_id == employee_id,
                Leave.start_date >= date(year, 1, 1),
                Leave.start_date <= date(year, 12, 31),
            )
        )
        .all()
    )
    return len(rows)


def last_annual_leave(db: Session, employee_id: int) -> Leave | None:
    return (
        db.execute(
            select(Leave)
            .where(Leave.employee_id == employee_id, Leave.type == ANNUAL_TYPE)
            .order_by(Leave.start_date.desc())
            .limit(1)
        )
        .scalars()
        .first()
    )


def suggested_return_team(db: Session, return_date: date) -> Team | None:
    """Look up the team on duty for `return_date` from the roll_calls table."""
    rc = db.execute(
        select(RollCall).where(RollCall.date == return_date)
    ).scalar_one_or_none()
    if rc is None:
        return None
    return (
        db.execute(select(Team).where(Team.name == rc.team)).scalar_one_or_none()
    )


def serialize_leave(
    leave: Leave,
    employees: dict[int, Employee] | None = None,
    teams: dict[int, Team] | None = None,
) -> dict:
    employees = employees or {}
    teams = teams or {}
    emp = employees.get(leave.employee_id)
    return {
        "id": leave.id,
        "employee_id": leave.employee_id,
        "employee_name": emp.name if emp else None,
        "type": leave.type,
        "start_date": leave.start_date.isoformat(),
        "end_date": leave.end_date.isoformat(),
        "days": leave.days,
        "reason": leave.reason,
        "return_team_id": leave.return_team_id,
        "return_team_name": teams[leave.return_team_id].name
        if leave.return_team_id and leave.return_team_id in teams
        else None,
        "original_team_id": leave.original_team_id,
        "original_team_name": teams[leave.original_team_id].name
        if leave.original_team_id and leave.original_team_id in teams
        else None,
        "report_path": leave.report_path,
    }


def build_summary(db: Session, employee_id: int) -> dict:
    today = date.today()
    year = today.year
    used = annual_used_in_year(db, employee_id, year)
    last = last_annual_leave(db, employee_id)
    return {
        "annual_quota": ANNUAL_QUOTA,
        "annual_used": used,
        "annual_remaining": max(ANNUAL_QUOTA - used, 0),
        "last_annual_leave": (
            {
                "id": last.id,
                "start_date": last.start_date.isoformat(),
                "end_date": last.end_date.isoformat(),
                "days": last.days,
            }
            if last
            else None
        ),
        "sick_days_this_year": sick_days_in_year(db, employee_id, year),
        "total_leaves_this_year": total_leaves_in_year(db, employee_id, year),
    }


def priority_ranking(
    db: Session,
    team_id: int | None = None,
    shift: str | None = None,
    search: str | None = None,
) -> list[dict]:
    """Return employees ranked by oldest annual-leave date (NULLS FIRST)."""
    today = date.today()
    year = today.year

    stmt = select(Employee)
    if team_id is not None:
        stmt = stmt.where(Employee.team_id == team_id)
    if shift is not None:
        stmt = stmt.where(Employee.shift == shift)
    if search:
        like = f"%{search}%"
        stmt = stmt.where(or_(Employee.name.like(like), Employee.national_id.like(like)))
    employees = db.execute(stmt.order_by(Employee.created_at.asc())).scalars().all()

    teams = {t.id: t for t in db.execute(select(Team)).scalars().all()}

    # Bulk-fetch annual leaves for all selected employees in one query.
    emp_ids = [e.id for e in employees]
    last_dates: dict[int, date] = {}
    used: dict[int, int] = defaultdict(int)
    if emp_ids:
        rows = db.execute(
            select(Leave).where(
                Leave.employee_id.in_(emp_ids),
                Leave.type == ANNUAL_TYPE,
            )
        ).scalars().all()
        for lv in rows:
            cur = last_dates.get(lv.employee_id)
            if cur is None or lv.start_date > cur:
                last_dates[lv.employee_id] = lv.start_date
            if (
                lv.start_date >= date(year, 1, 1)
                and lv.start_date <= date(year, 12, 31)
            ):
                used[lv.employee_id] += leave_days(lv.start_date, lv.end_date)

    items: list[dict] = []
    for e in employees:
        last = last_dates.get(e.id)
        items.append(
            {
                "employee_id": e.id,
                "name": e.name,
                "rank": e.rank,
                "team_id": e.team_id,
                "team_name": teams[e.team_id].name if e.team_id in teams else None,
                "shift": e.shift,
                "last_annual_leave_date": last.isoformat() if last else None,
                "days_since_last_leave": (today - last).days if last else None,
                "annual_used": used[e.id],
                "annual_remaining": max(ANNUAL_QUOTA - used[e.id], 0),
            }
        )

    # Sort: NULLS FIRST on last_annual_leave_date, then date ascending,
    # tiebreak by employee.created_at (already in selection order).
    items.sort(
        key=lambda x: (
            0 if x["last_annual_leave_date"] is None else 1,
            x["last_annual_leave_date"] or "",
        )
    )
    return items


def returns_today(db: Session) -> list[dict]:
    """Sick leaves whose end_date == yesterday (i.e. employee returns today)."""
    today = date.today()
    yesterday = today - timedelta(days=1)
    leaves = (
        db.execute(
            select(Leave).where(
                Leave.type == SICK_TYPE, Leave.end_date == yesterday
            )
        )
        .scalars()
        .all()
    )
    employees = {e.id: e for e in db.execute(select(Employee)).scalars().all()}
    teams = {t.id: t for t in db.execute(select(Team)).scalars().all()}
    suggested = suggested_return_team(db, today)
    items: list[dict] = []
    for lv in leaves:
        emp = employees.get(lv.employee_id)
        if emp is None:
            continue
        items.append(
            {
                "leave_id": lv.id,
                "employee_id": lv.employee_id,
                "employee_name": emp.name,
                "end_date": lv.end_date.isoformat(),
                "return_date": today.isoformat(),
                "original_team_id": lv.original_team_id,
                "original_team_name": teams[lv.original_team_id].name
                if lv.original_team_id and lv.original_team_id in teams
                else None,
                "return_team_id": lv.return_team_id,
                "return_team_name": teams[lv.return_team_id].name
                if lv.return_team_id and lv.return_team_id in teams
                else None,
                "suggested_return_team_id": suggested.id if suggested else None,
                "suggested_return_team_name": suggested.name if suggested else None,
            }
        )
    return items


def active_today(db: Session) -> list[dict]:
    today = date.today()
    leaves = (
        db.execute(
            select(Leave).where(
                and_(Leave.start_date <= today, Leave.end_date >= today)
            ).order_by(Leave.start_date.asc())
        )
        .scalars()
        .all()
    )
    employees = {e.id: e for e in db.execute(select(Employee)).scalars().all()}
    teams = {t.id: t for t in db.execute(select(Team)).scalars().all()}
    return [serialize_leave(lv, employees, teams) for lv in leaves]
