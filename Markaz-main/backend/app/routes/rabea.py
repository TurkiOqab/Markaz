from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import actor_can_access_center, get_current_actor
from app.models import AppUser, Chief, DailyTakmeel, Employee, Team
from app.schemas.takmeel import TakmeelUpsert

router = APIRouter(prefix="/api/rabea", tags=["rabea"])

# Readiness minimums (balancing): drivers standalone, other specialties combined.
MIN_DRIVERS = 2
MIN_OTHERS = 3


def _others_total(spec: dict) -> int:
    return sum(v for k, v in spec.items() if k not in ("سائق", "مدرب"))


def _require_rabea(actor: Chief | AppUser) -> AppUser:
    if not (isinstance(actor, AppUser) and actor.role == "rabea"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح")
    return actor


def _today_takmeel(db: Session, center_id: int) -> DailyTakmeel | None:
    return db.execute(
        select(DailyTakmeel).where(
            DailyTakmeel.date == date.today(), DailyTakmeel.center_id == center_id
        )
    ).scalar_one_or_none()


@router.get("/centers")
def my_centers(
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """The logged-in ربيع's centers (إنجاز/كاشف) with today's real takmeel status.
    Only a ربيع has centers; anyone else gets an empty list."""
    if not (isinstance(actor, AppUser) and actor.role == "rabea"):
        return {"data": {"items": [], "total": 0}}

    centers = (
        db.execute(
            select(AppUser)
            .where(AppUser.rabea_user_id == actor.id)
            .order_by(AppUser.number)
        )
        .scalars()
        .all()
    )
    today = date.today()

    # Establishment roster (المطلوب): how many of each specialty each center is
    # supposed to field for a given receiving team. Used as the "required" side of
    # the موجود/مطلوب aggregate. Built once for all the rabea's centers.
    center_ids = [c.id for c in centers]
    team_id_by_name = {t.name: t.id for t in db.execute(select(Team)).scalars().all()}
    roster: dict[tuple[int, int], dict[str, int]] = {}
    if center_ids:
        for cid, tid, spec, n in db.execute(
            select(Employee.center_id, Employee.team_id, Employee.specialty, func.count())
            .where(Employee.center_id.in_(center_ids))
            .group_by(Employee.center_id, Employee.team_id, Employee.specialty)
        ).all():
            roster.setdefault((cid, tid), {})[spec] = n

    items = []
    for c in centers:
        tk = db.execute(
            select(DailyTakmeel).where(
                DailyTakmeel.date == today, DailyTakmeel.center_id == c.id
            )
        ).scalar_one_or_none()
        payload = tk.payload if tk is not None else {}
        # Required per specialty for the team that submitted today's takmeel.
        required: dict[str, int] = {}
        if tk is not None:
            tid = team_id_by_name.get(tk.team)
            if tid is not None:
                required = roster.get((c.id, tid), {})
        items.append(
            {
                "id": c.id,
                "username": c.username,
                "number": c.number,
                "call_sign": c.call_sign,
                "center_name": c.center_name,
                "manager_name": c.display_name,
                "submitted": tk is not None,
                # created_at is the first-submit time, stored UTC → show Saudi (UTC+3).
                "submitted_at": (
                    (tk.created_at + timedelta(hours=3)).strftime("%H:%M")
                    if tk is not None
                    else None
                ),
                "status": tk.status if tk is not None else None,
                # Substitute takmeel (raised by the rabea on behalf of the center).
                "is_substitute": bool(payload.get("is_substitute")) if tk is not None else False,
                "submitted_by": payload.get("submitted_by") if tk is not None else None,
                # Full takmeel snapshot (team/present/specCounts/named/vehicles…).
                "payload": tk.payload if tk is not None else None,
                # Establishment roster (المطلوب) for the receiving team, by specialty.
                "required": required,
            }
        )
    return {"data": {"items": items, "total": len(items)}}


@router.put("/centers/{center_id}/takmeel")
def submit_center_takmeel(
    center_id: int,
    payload: TakmeelUpsert,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """ربيع raises a substitute takmeel for one of ITS centers (isolation
    enforced). The center manager cannot edit it afterwards (locked)."""
    if not (
        isinstance(actor, AppUser)
        and actor.role == "rabea"
        and actor_can_access_center(db, actor, center_id)
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح بهذا المركز")

    today = date.today()
    rec = db.execute(
        select(DailyTakmeel).where(
            DailyTakmeel.date == today, DailyTakmeel.center_id == center_id
        )
    ).scalar_one_or_none()
    if rec is None:
        rec = DailyTakmeel(date=today, center_id=center_id, **payload.model_dump())
        db.add(rec)
    else:
        for field, value in payload.model_dump().items():
            setattr(rec, field, value)
    db.commit()
    return {"data": {"ok": True}}


@router.post("/approve")
def approve_takmeels(
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """Approve all today's submitted takmeel for the rabea's centers (→ عناد)."""
    rabea = _require_rabea(actor)
    center_ids = [
        c.id
        for c in db.execute(
            select(AppUser).where(AppUser.rabea_user_id == rabea.id)
        ).scalars().all()
    ]
    rows = (
        db.execute(
            select(DailyTakmeel).where(
                DailyTakmeel.date == date.today(), DailyTakmeel.center_id.in_(center_ids)
            )
        ).scalars().all()
        if center_ids
        else []
    )
    approved = 0
    for r in rows:
        if r.status != "approved":
            r.status = "approved"
            approved += 1
    db.commit()
    return {"data": {"approved": approved}}


class TransferIn(BaseModel):
    from_center_id: int
    to_center_id: int
    specialty: str


@router.post("/transfer")
def transfer_specialist(
    payload: TransferIn,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> dict:
    """Move one specialist from a surplus center to a deficit one (balancing),
    protecting the source from dropping below the minimum."""
    rabea = _require_rabea(actor)
    if not (
        actor_can_access_center(db, rabea, payload.from_center_id)
        and actor_can_access_center(db, rabea, payload.to_center_id)
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح بأحد المركزين")

    src = _today_takmeel(db, payload.from_center_id)
    dst = _today_takmeel(db, payload.to_center_id)
    if src is None or dst is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="التكميل غير مكتمل للمركزين")

    sp = payload.specialty
    sspec = dict((src.payload or {}).get("specCounts") or {})
    dspec = dict((dst.payload or {}).get("specCounts") or {})
    if sspec.get(sp, 0) < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="لا يوجد فائض في المركز المصدر")
    # Protect the source minimum.
    if sp == "سائق":
        if sspec.get("سائق", 0) - 1 < MIN_DRIVERS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="لا يمكن إنزال سائقي المركز المصدر تحت الحد",
            )
    else:
        if _others_total(sspec) - 1 < MIN_OTHERS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="لا يمكن إنزال تخصصات المركز المصدر تحت الحد",
            )

    sspec[sp] = sspec.get(sp, 0) - 1
    dspec[sp] = dspec.get(sp, 0) + 1
    # Reassign new dicts so SQLAlchemy detects the JSON change.
    src_payload = dict(src.payload or {})
    src_payload["specCounts"] = sspec
    src_payload["presentCount"] = max(0, int(src_payload.get("presentCount", 0)) - 1)
    dst_payload = dict(dst.payload or {})
    dst_payload["specCounts"] = dspec
    dst_payload["presentCount"] = int(dst_payload.get("presentCount", 0)) + 1
    src.payload = src_payload
    dst.payload = dst_payload
    db.commit()
    return {"data": {"ok": True}}
