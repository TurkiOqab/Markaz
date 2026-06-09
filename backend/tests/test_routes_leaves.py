"""Tests for the leaves feature: CRUD, balance, priority, sick-return."""

from datetime import date, timedelta

from app.db import SessionLocal
from app.models import Employee, Leave, RollCall, Team
from tests.helpers.auth import make_authed_client


def _seed_team(name: str = "الفريق أ") -> int:
    with SessionLocal() as db:
        team = Team(name=name)
        db.add(team)
        db.commit()
        return team.id


def _seed_employee(team_id: int | None = None, name: str = "علي", nat: str = "1111111111") -> int:
    with SessionLocal() as db:
        if team_id is None:
            team = Team(name="الفريق أ")
            db.add(team)
            db.commit()
            team_id = team.id
        emp = Employee(
            name=name,
            rank="جندي",
            specialty="إطفاء",
            date_of_birth=date(1990, 1, 1),
            marital_status="أعزب",
            physical_ability="جيد",
            national_id=nat,
            phone="0500000000",
            team_id=team_id,
            shift="صباحية",
        )
        db.add(emp)
        db.commit()
        return emp.id


def _make_leave_payload(
    type_: str = "اعتيادية",
    start: str = "2026-05-01",
    end: str = "2026-05-05",
    reason: str | None = None,
    return_team_id: int | None = None,
) -> dict:
    payload: dict = {"type": type_, "start_date": start, "end_date": end}
    if reason is not None:
        payload["reason"] = reason
    if return_team_id is not None:
        payload["return_team_id"] = return_team_id
    return payload


# ---------- CRUD ----------


def test_create_and_list_leaves():
    emp_id = _seed_employee()
    client = make_authed_client()

    r = client.post(f"/api/employees/{emp_id}/leaves", json=_make_leave_payload())
    assert r.status_code == 201, r.text
    body = r.json()["data"]
    assert body["type"] == "اعتيادية"
    assert body["days"] == 5
    assert body["original_team_id"] is not None

    r = client.get(f"/api/employees/{emp_id}/leaves")
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["total"] == 1
    assert data["summary"]["annual_used"] == 5
    assert data["summary"]["annual_remaining"] == 25
    assert data["summary"]["last_annual_leave"]["days"] == 5


def test_update_leave_changes_dates_and_recomputes_days():
    emp_id = _seed_employee()
    client = make_authed_client()
    lid = client.post(
        f"/api/employees/{emp_id}/leaves", json=_make_leave_payload()
    ).json()["data"]["id"]

    r = client.patch(
        f"/api/employees/{emp_id}/leaves/{lid}",
        json={"end_date": "2026-05-10"},
    )
    assert r.status_code == 200
    assert r.json()["data"]["days"] == 10


def test_delete_leave():
    emp_id = _seed_employee()
    client = make_authed_client()
    lid = client.post(
        f"/api/employees/{emp_id}/leaves", json=_make_leave_payload()
    ).json()["data"]["id"]
    r = client.delete(f"/api/employees/{emp_id}/leaves/{lid}")
    assert r.status_code == 204
    assert client.get(f"/api/employees/{emp_id}/leaves").json()["data"]["total"] == 0


# ---------- Validation ----------


def test_create_leave_invalid_date_range():
    emp_id = _seed_employee()
    client = make_authed_client()
    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start="2026-05-10", end="2026-05-05"),
    )
    assert r.status_code == 422


def test_create_leave_overlap_returns_409():
    emp_id = _seed_employee()
    client = make_authed_client()
    client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start="2026-05-01", end="2026-05-10"),
    )
    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start="2026-05-05", end="2026-05-15"),
    )
    assert r.status_code == 409


def test_invalid_leave_type_rejected():
    emp_id = _seed_employee()
    client = make_authed_client()
    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json={"type": "غير_موجود", "start_date": "2026-05-01", "end_date": "2026-05-02"},
    )
    assert r.status_code == 422


def test_create_leave_for_missing_employee_returns_404():
    client = make_authed_client()
    r = client.post("/api/employees/99999/leaves", json=_make_leave_payload())
    assert r.status_code == 404


# ---------- Balance ----------


def test_annual_balance_warns_on_exceed_but_does_not_block():
    emp_id = _seed_employee()
    client = make_authed_client()
    # 25 days
    client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start="2026-01-01", end="2026-01-25"),
    )
    # +10 days → total 35 → warning
    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start="2026-02-01", end="2026-02-10"),
    )
    assert r.status_code == 201
    assert "warning" in r.json()


def test_balance_only_counts_current_year():
    emp_id = _seed_employee()
    client = make_authed_client()
    # last year — should not count toward this-year's used
    last_year = date.today().year - 1
    client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(
            start=f"{last_year}-06-01", end=f"{last_year}-06-10"
        ),
    )
    summary = client.get(f"/api/employees/{emp_id}/leaves").json()["data"]["summary"]
    assert summary["annual_used"] == 0
    assert summary["annual_remaining"] == 30


# ---------- Priority ----------


def test_priority_puts_never_taken_first():
    team_id = _seed_team()
    a = _seed_employee(team_id, "أحمد", "1000000001")
    b = _seed_employee(team_id, "بدر", "1000000002")
    client = make_authed_client()

    # Only أحمد has taken a leave; بدر never has → بدر should rank first.
    client.post(
        f"/api/employees/{a}/leaves",
        json=_make_leave_payload(start="2026-04-01", end="2026-04-05"),
    )

    r = client.get("/api/leaves/priority")
    assert r.status_code == 200
    items = r.json()["data"]["items"]
    names = [it["name"] for it in items]
    # بدر (no leave) before أحمد (has leave)
    assert names.index("بدر") < names.index("أحمد")
    # The one with no leave has null last_annual_leave_date
    badar = next(it for it in items if it["name"] == "بدر")
    assert badar["last_annual_leave_date"] is None
    assert badar["days_since_last_leave"] is None


def test_priority_sorts_oldest_first():
    team_id = _seed_team()
    a = _seed_employee(team_id, "أحمد", "1000000003")
    b = _seed_employee(team_id, "بدر", "1000000004")
    client = make_authed_client()

    client.post(
        f"/api/employees/{a}/leaves",
        json=_make_leave_payload(start="2026-04-01", end="2026-04-05"),
    )
    client.post(
        f"/api/employees/{b}/leaves",
        json=_make_leave_payload(start="2026-01-01", end="2026-01-05"),
    )

    items = client.get("/api/leaves/priority").json()["data"]["items"]
    names = [it["name"] for it in items]
    # بدر took leave earlier (Jan) → ranks before أحمد (Apr)
    assert names.index("بدر") < names.index("أحمد")


def test_priority_filters_by_team():
    t1 = _seed_team("الفريق أ")
    t2 = _seed_team("الفريق ب")
    _seed_employee(t1, "أحمد", "2000000001")
    _seed_employee(t2, "بدر", "2000000002")
    client = make_authed_client()

    items = client.get(f"/api/leaves/priority?team_id={t1}").json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["name"] == "أحمد"


# ---------- Sick return ----------


def test_sick_leave_stores_return_team():
    team_id = _seed_team("الفريق أ")
    other_team = _seed_team("الفريق ب")
    emp_id = _seed_employee(team_id)
    client = make_authed_client()

    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(
            type_="مرضية",
            start="2026-04-01",
            end="2026-04-01",
            return_team_id=other_team,
        ),
    )
    assert r.status_code == 201
    body = r.json()["data"]
    assert body["return_team_id"] == other_team
    assert body["return_team_name"] == "الفريق ب"


def test_returns_today_lists_sick_leaves_ending_yesterday():
    team_id = _seed_team("الفريق أ")
    emp_id = _seed_employee(team_id)
    client = make_authed_client()

    yesterday = date.today() - timedelta(days=1)
    start = yesterday - timedelta(days=2)
    r = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(
            type_="مرضية",
            start=start.isoformat(),
            end=yesterday.isoformat(),
        ),
    )
    assert r.status_code == 201

    r = client.get("/api/leaves/returns-today")
    assert r.status_code == 200
    items = r.json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["employee_id"] == emp_id


def test_returns_today_suggests_team_from_roll_call():
    team_a = _seed_team("الفريق أ")
    team_b = _seed_team("الفريق ب")
    emp_id = _seed_employee(team_a)
    today = date.today()

    with SessionLocal() as db:
        db.add(RollCall(date=today, team="الفريق ب"))
        db.commit()

    client = make_authed_client()
    yesterday = today - timedelta(days=1)
    client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(
            type_="مرضية",
            start=yesterday.isoformat(),
            end=yesterday.isoformat(),
        ),
    )
    items = client.get("/api/leaves/returns-today").json()["data"]["items"]
    assert items[0]["suggested_return_team_id"] == team_b
    assert items[0]["suggested_return_team_name"] == "الفريق ب"


def test_active_today():
    emp_id = _seed_employee()
    client = make_authed_client()
    today = date.today()
    start = (today - timedelta(days=1)).isoformat()
    end = (today + timedelta(days=1)).isoformat()
    client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(start=start, end=end),
    )
    items = client.get("/api/leaves/active").json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["employee_id"] == emp_id


def test_change_type_clears_return_team():
    team_id = _seed_team("الفريق أ")
    other = _seed_team("الفريق ب")
    emp_id = _seed_employee(team_id)
    client = make_authed_client()

    lid = client.post(
        f"/api/employees/{emp_id}/leaves",
        json=_make_leave_payload(
            type_="مرضية",
            start="2026-04-01",
            end="2026-04-01",
            return_team_id=other,
        ),
    ).json()["data"]["id"]

    r = client.patch(
        f"/api/employees/{emp_id}/leaves/{lid}",
        json={"type": "اعتيادية"},
    )
    assert r.status_code == 200
    assert r.json()["data"]["return_team_id"] is None
