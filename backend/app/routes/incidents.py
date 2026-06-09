import json
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import (
    CENTER_ROLES,
    accessible_center_ids,
    actor_can_access_center,
    get_center_scope,
    get_current_actor,
)
from app.models import AppUser, Chief, Incident
from app.schemas.common import IncidentSeverity, ListResponse
from app.schemas.incidents import (
    IncidentCountRow,
    IncidentCreate,
    IncidentOut,
    IncidentsSummary,
    IncidentTopOut,
    IncidentUpdate,
)

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


def _encode_details(value: Any) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=False)


def _center_label(u: AppUser | None) -> str | None:
    if u is None:
        return None
    return u.center_name or u.call_sign or u.username


@router.get("")
def list_incidents(
    type: str | None = None,
    severity: IncidentSeverity | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    since: datetime | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    # Hierarchical scope: each role reads the incidents of the centers beneath it.
    ids = accessible_center_ids(db, actor)
    if ids is not None and not ids:
        return {
            "data": ListResponse[IncidentOut](
                items=[], total=0, page=page, page_size=page_size
            ).model_dump(mode="json")
        }

    stmt = select(Incident)
    if ids is not None:
        stmt = stmt.where(Incident.center_id.in_(ids))
    if type is not None:
        stmt = stmt.where(Incident.type == type)
    if severity is not None:
        stmt = stmt.where(Incident.severity == severity)
    if status_filter is not None:
        stmt = stmt.where(Incident.status == status_filter)
    if since is not None:
        stmt = stmt.where(Incident.occurred_at >= since)

    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()

    rows = (
        db.execute(
            stmt.order_by(Incident.occurred_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )

    items = [IncidentOut.model_validate(i) for i in rows]
    return {
        "data": ListResponse[IncidentOut](
            items=items, total=total, page=page, page_size=page_size
        ).model_dump(mode="json")
    }


# Registered BEFORE /{incident_id} so "summary" isn't parsed as an id.
@router.get("/summary")
def incidents_summary(
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """Roll-up of the actor's accessible incidents — powers the home card and
    the ربيع incidents indicator (total/week-over-week/by-center/avg response).
    Scope is hierarchical (إنجاز → its center, ربيع → its centers, غازي → all)."""
    ids = accessible_center_ids(db, actor)
    empty = IncidentsSummary(
        last_24h=0, needs_followup=0, week_total=0, prev_week_total=0, delta=0,
        delta_pct=None, avg_response_minutes=None, by_type=[], by_center=[],
        top=None, scope_centers=0,
    )
    if ids is not None and not ids:
        return {"data": empty.model_dump(mode="json")}

    base = select(Incident)
    if ids is not None:
        base = base.where(Incident.center_id.in_(ids))
    rows = list(db.execute(base.order_by(Incident.occurred_at.desc())).scalars().all())

    now = datetime.now()
    d24 = now - timedelta(hours=24)
    w1 = now - timedelta(days=7)
    w2 = now - timedelta(days=14)

    last_24h = [i for i in rows if i.occurred_at >= d24]
    week = [i for i in rows if i.occurred_at >= w1]
    prev_week = [i for i in rows if w2 <= i.occurred_at < w1]

    needs_followup = sum(1 for i in last_24h if i.status != "مكتمل")
    week_total = len(week)
    prev_total = len(prev_week)
    delta = week_total - prev_total
    delta_pct = round(delta / prev_total * 100, 1) if prev_total > 0 else None

    resp = [i.response_minutes for i in week if i.response_minutes is not None]
    avg_resp = round(sum(resp) / len(resp), 1) if resp else None

    type_counts: dict[str, int] = {}
    center_counts: dict[int, int] = {}
    for i in week:
        type_counts[i.type] = type_counts.get(i.type, 0) + 1
        if i.center_id is not None:
            center_counts[i.center_id] = center_counts.get(i.center_id, 0) + 1

    # Resolve center labels in one query.
    need_ids = set(center_counts)
    top_src = last_24h[0] if last_24h else (week[0] if week else (rows[0] if rows else None))
    if top_src is not None and top_src.center_id is not None:
        need_ids.add(top_src.center_id)
    labels: dict[int, str | None] = {}
    if need_ids:
        for u in db.execute(select(AppUser).where(AppUser.id.in_(need_ids))).scalars().all():
            labels[u.id] = _center_label(u)

    by_type = [
        IncidentCountRow(key=t, label=t, count=c)
        for t, c in sorted(type_counts.items(), key=lambda x: -x[1])
    ]
    by_center = [
        IncidentCountRow(key=str(cid), label=labels.get(cid) or f"مركز {cid}", count=c, center_id=cid)
        for cid, c in sorted(center_counts.items(), key=lambda x: -x[1])
    ]

    top = None
    if top_src is not None:
        top = IncidentTopOut(
            id=top_src.id,
            type=top_src.type,
            severity=top_src.severity,
            location=top_src.location,
            center_id=top_src.center_id,
            center_label=labels.get(top_src.center_id) if top_src.center_id is not None else None,
            occurred_at=top_src.occurred_at,
        )

    summary = IncidentsSummary(
        last_24h=len(last_24h),
        needs_followup=needs_followup,
        week_total=week_total,
        prev_week_total=prev_total,
        delta=delta,
        delta_pct=delta_pct,
        avg_response_minutes=avg_resp,
        by_type=by_type,
        by_center=by_center,
        top=top,
        scope_centers=(len(ids) if ids is not None else len(center_counts)),
    )
    return {"data": summary.model_dump(mode="json")}


@router.get("/{incident_id}")
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    inc = db.get(Incident, incident_id)
    ids = accessible_center_ids(db, actor)
    if inc is None or (ids is not None and inc.center_id not in ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")
    return {"data": IncidentOut.model_validate(inc).model_dump(mode="json")}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
    center: int | None = Depends(get_center_scope),
) -> dict:
    # ربيع/غازي and similar read-only roles must not author incidents — the
    # source of truth is the center (or د). Admin + center roles may create.
    if isinstance(actor, AppUser) and actor.role not in CENTER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="هذه الصلاحية تقرأ الحوادث ولا تسجّلها",
        )
    data = payload.model_dump()
    data["details"] = _encode_details(data.get("details"))
    inc = Incident(**data, center_id=center)
    db.add(inc)
    db.commit()
    db.refresh(inc)
    return {"data": IncidentOut.model_validate(inc).model_dump(mode="json")}


@router.patch("/{incident_id}")
def update_incident(
    incident_id: int,
    payload: IncidentUpdate,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    inc = db.get(Incident, incident_id)
    ids = accessible_center_ids(db, actor)
    if inc is None or (ids is not None and inc.center_id not in ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")
    # Read-only roles can't edit (only the owning center / admin).
    if isinstance(actor, AppUser) and actor.role not in CENTER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="هذه الصلاحية تقرأ الحوادث فقط"
        )
    data = payload.model_dump(exclude_unset=True)
    if "details" in data:
        data["details"] = _encode_details(data["details"])
    for field, value in data.items():
        setattr(inc, field, value)
    db.commit()
    db.refresh(inc)
    return {"data": IncidentOut.model_validate(inc).model_dump(mode="json")}


@router.post("/{incident_id}/approve")
def approve_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """ربيع endorses a center's incident record. Only a ربيع may approve, and
    only for incidents belonging to one of their centers."""
    if not (isinstance(actor, AppUser) and actor.role == "rabea"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="الاعتماد من صلاحية ربيع فقط"
        )
    inc = db.get(Incident, incident_id)
    if inc is None or inc.center_id is None or not actor_can_access_center(
        db, actor, inc.center_id
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")
    inc.approved_by_id = actor.id
    inc.approved_at = datetime.now()
    db.commit()
    db.refresh(inc)
    return {"data": IncidentOut.model_validate(inc).model_dump(mode="json")}


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> Response:
    inc = db.get(Incident, incident_id)
    ids = accessible_center_ids(db, actor)
    if inc is None or (ids is not None and inc.center_id not in ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")
    if isinstance(actor, AppUser) and actor.role not in CENTER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="هذه الصلاحية تقرأ الحوادث فقط"
        )
    db.delete(inc)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
