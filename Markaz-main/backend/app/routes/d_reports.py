"""د routes — initial report registration + list-my-centers'-reports.

Isolation: every endpoint scopes by AppUser.d_user_id == current_d.id. د cannot
read or write outside their centers. The center manager / واجب completes the
incident details later.

Auto-routing: on create, the current time is compared to the work_hours_settings
window. Inside the window → "injaz" (center manager handles). Outside → "wajib".
Both values are stored in details JSON for the d's list view to show.

Auto-team: the team is read from today's DailyTakmeel for the chosen center
(no manual selection by د — keeps registration fast and consistent).
"""

import json
from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.roles import role_label
from app.db import get_db
from app.dependencies import get_current_d
from app.models import AppUser, DailyTakmeel, Incident, WorkHoursSettings
from app.schemas.d_reports import DReportCreate, DReportOut

router = APIRouter(prefix="/api/d", tags=["d-reports"])


def _d_center_ids(db: Session, d: AppUser) -> list[int]:
    """All centers (إنجاز/كاشف users) linked to this د."""
    rows = db.execute(
        select(AppUser.id).where(AppUser.d_user_id == d.id)
    ).scalars().all()
    return list(rows)


def _route_role(db: Session, when: datetime) -> str:
    """Decide injaz vs wajib by comparing the time-of-day with the settings."""
    cfg = db.get(WorkHoursSettings, 1)
    start = cfg.start_time if cfg else "08:00"
    end = cfg.end_time if cfg else "16:00"
    hhmm = when.strftime("%H:%M")
    return "injaz" if start <= hhmm < end else "wajib"


def _today_team(db: Session, center_id: int) -> str | None:
    """Auto-resolve the on-duty team from today's takmeel for this center."""
    row = db.execute(
        select(DailyTakmeel.team)
        .where(DailyTakmeel.date == date.today())
        .where(DailyTakmeel.center_id == center_id)
    ).scalar_one_or_none()
    return row


def _serialize(db: Session, inc: Incident, center: AppUser | None) -> DReportOut:
    details = {}
    if inc.details:
        try:
            details = json.loads(inc.details)
        except (json.JSONDecodeError, TypeError):
            details = {}
    routed_role = details.get("routed_to_role") or "injaz"
    return DReportOut(
        id=inc.id,
        center_id=inc.center_id or 0,
        center_call_sign=center.call_sign if center else None,
        center_name=center.center_name if center else None,
        incident_type=inc.type,  # type: ignore[arg-type]
        district=details.get("location_district"),
        description=inc.description,
        occurred_at=inc.occurred_at,
        report_date=inc.occurred_at.date(),
        report_time=details.get("report_time") or inc.occurred_at.strftime("%H:%M"),
        movement_time=details.get("movement_time"),
        arrival_time=details.get("arrival_time"),
        return_time=details.get("return_time"),
        team=details.get("team"),
        routed_to_role=routed_role,
        routed_to_label=role_label(routed_role),
        status=inc.status,
    )


@router.post("/reports", response_model=DReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    body: DReportCreate,
    db: Session = Depends(get_db),
    d: AppUser = Depends(get_current_d),
):
    # Isolation guard — the chosen center must belong to this د.
    allowed = _d_center_ids(db, d)
    if body.center_id not in allowed:
        raise HTTPException(403, detail="هذا المركز ليس ضمن مراكزك")
    center = db.get(AppUser, body.center_id)

    now = datetime.utcnow()
    occurred = body.occurred_at or now
    routed = _route_role(db, now)
    team = _today_team(db, body.center_id)

    # Auto-derive the main classification code from incident type (same logic
    # as the إنجاز incident form), but only if the report didn't already carry
    # one — keeps the data consistent with what إنجاز/واجب expect to see.
    class_main = (
        "6" if body.incident_type == "إطفاء"
        else "7" if body.incident_type == "إنقاذ"
        else ""
    )

    # Build the same details JSON shape that the إنجاز IncidentForm produces so
    # that when إنجاز/واجب open this incident to complete it, every field د
    # already filled is visible in the matching Section 1 slot.
    city = body.city or "جازان"
    location_parts = [p for p in ["جازان", city, body.governorate, body.district, body.main_street] if p]
    details = {
        # ── classification ──
        "classification_main": class_main,
        "classification_sub": body.sub_type_code,
        "receiving_entity": body.receiving_entity,
        "report_date": body.report_date_hijri,         # هجري كما يُدخله د
        "report_time": now.strftime("%H:%M"),          # auto — server clock
        # ── location ──
        "location_region": "جازان",
        "location_city": city,
        "location_governorate": body.governorate,
        "location_center": body.location_center,
        "location_district": body.district,
        "location_main_street": body.main_street,
        # ── reporter info ──
        "reporter_nationality": body.reporter_nationality,
        "reporter_age": body.reporter_age,
        "reporter_id": body.reporter_id,
        "reporter_workplace": body.reporter_workplace,
        "contact_method": body.contact_method,
        "contact_phone": body.contact_phone,
        # ── د-specific times + routing/team ──
        "movement_time": body.movement_time,
        "arrival_time": body.arrival_time,
        "return_time": body.return_time,
        "team": team,
        "reported_by_user_id": d.id,
        "reported_by_role": "daal",
        "routed_to_role": routed,
    }

    inc = Incident(
        center_id=body.center_id,
        occurred_at=occurred,
        type=body.incident_type,
        severity="بسيط",  # placeholder — completed by إنجاز/واجب later
        location=" - ".join(location_parts)[:300] or "—",
        description=body.description or "بلاغ من د — بانتظار تكميل التفاصيل",
        reporter_name=body.reporter_name,
        status="غير مكتمل",
        latitude=body.latitude,
        longitude=body.longitude,
        details=json.dumps(details, ensure_ascii=False),
    )
    db.add(inc)
    db.commit()
    db.refresh(inc)
    return _serialize(db, inc, center)


@router.get("/reports", response_model=list[DReportOut])
def list_reports(
    db: Session = Depends(get_db),
    d: AppUser = Depends(get_current_d),
    center_id: int | None = Query(default=None),
    days: int = Query(default=7, ge=1, le=365),
):
    allowed = _d_center_ids(db, d)
    if center_id is not None and center_id not in allowed:
        raise HTTPException(403, detail="هذا المركز ليس ضمن مراكزك")
    if not allowed:
        return []

    target_ids = [center_id] if center_id is not None else allowed
    from datetime import timedelta
    cutoff = datetime.utcnow() - timedelta(days=days)
    rows = db.execute(
        select(Incident)
        .where(Incident.center_id.in_(target_ids))
        .where(Incident.occurred_at >= cutoff)
        .order_by(Incident.occurred_at.desc())
    ).scalars().all()

    centers_by_id = {
        u.id: u for u in db.execute(
            select(AppUser).where(AppUser.id.in_(allowed))
        ).scalars().all()
    }
    return [_serialize(db, inc, centers_by_id.get(inc.center_id or 0)) for inc in rows]


@router.get("/centers")
def my_centers(
    db: Session = Depends(get_db),
    d: AppUser = Depends(get_current_d),
):
    """The centers this د is authorized to register reports for."""
    rows = db.execute(
        select(AppUser).where(AppUser.d_user_id == d.id).order_by(AppUser.number)
    ).scalars().all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "call_sign": u.call_sign,
            "center_name": u.center_name,
            "number": u.number,
        }
        for u in rows
    ]
