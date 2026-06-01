"""/api/transfers — inter-center transfer order workflow.

State machine (see app.models.transfers.TransferOrder.status for the list):

  manager_request → pending_rabea_search
       ↓ requester rabea picks owner
  pending_owner_rabea
       ↓ owner rabea forwards
  pending_owner_manager
       ↓ owner manager decides
  approved ───────────────────────────→ rejected
       ↓ owner prepares
  preparing
       ↓ owner delivers
  in_transit
       ↓ requester receives
  received
       ↓ either party closes (records ratings)
  completed

Authorisation is enforced per endpoint based on the actor's role +
ownership of the relevant center. All references to «center» are AppUser
ids of injaz/kashef users, matching the existing per-center isolation.
"""

from __future__ import annotations

from datetime import datetime
from typing import Iterable

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_actor
from app.models.app_users import AppUser
from app.models.auth import Chief
from app.models.inventory import CatalogItem, ConsumableItem, InventoryEquipment
from app.models.transfers import TransferAction, TransferOrder
from app.schemas.transfers import (
    TransferClose,
    TransferCreate,
    TransferDeliver,
    TransferOut,
    TransferReceive,
    TransferReject,
    TransferSearchHit,
    TransferSearchResponse,
    TransferSelectOwner,
)

router = APIRouter(prefix="/api/transfers", tags=["transfers"])


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────


CENTER_ROLES = {"injaz", "kashef"}


def _require_app_user(actor: Chief | AppUser) -> AppUser:
    if isinstance(actor, Chief):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="هذا الإجراء غير متاح للأدمن مباشرة — استخدم حساباً مرتبطاً بدور",
        )
    return actor


def _require_role(actor: Chief | AppUser, *roles: str) -> AppUser:
    user = _require_app_user(actor)
    if user.role not in roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"هذا الإجراء متاح فقط للأدوار: {', '.join(roles)}",
        )
    return user


def _rabea_for_center(db: Session, center_id: int) -> AppUser | None:
    """Find the rabea that supervises the given center.

    A center's rabea is stored directly on the center row via
    `AppUser.rabea_user_id` (see migration/model). Resolve via that FK.
    """
    center = db.get(AppUser, center_id)
    if center is None or center.rabea_user_id is None:
        return None
    rabea = db.get(AppUser, center.rabea_user_id)
    if rabea is None or rabea.role != "rabea":
        return None
    return rabea


def _center_label(db: Session, center_id: int | None) -> str | None:
    if center_id is None:
        return None
    u = db.get(AppUser, center_id)
    if u is None:
        return f"مركز #{center_id}"
    return u.center_name or u.call_sign or u.display_name or u.username


def _catalog(db: Session, item_id: int) -> CatalogItem:
    item = db.get(CatalogItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود")
    return item


def _to_out(db: Session, t: TransferOrder) -> TransferOut:
    item = db.get(CatalogItem, t.catalog_item_id)
    return TransferOut(
        id=t.id,
        status=t.status,  # type: ignore[arg-type]
        rejection_reason=t.rejection_reason,
        catalog_item_id=t.catalog_item_id,
        item_name=item.name if item else "—",
        item_unit=item.unit if item else "—",
        quantity=t.quantity,
        reason=t.reason,
        requester_center_id=t.requester_center_id,
        requester_center_label=_center_label(db, t.requester_center_id) or "—",
        requester_rabea_id=t.requester_rabea_id,
        owner_center_id=t.owner_center_id,
        owner_center_label=_center_label(db, t.owner_center_id),
        owner_rabea_id=t.owner_rabea_id,
        rabea_selected_at=t.rabea_selected_at,
        rabea_forwarded_at=t.rabea_forwarded_at,
        approved_at=t.approved_at,
        rejected_at=t.rejected_at,
        prepared_at=t.prepared_at,
        delivered_at=t.delivered_at,
        received_at=t.received_at,
        completed_at=t.completed_at,
        delivery_photo=t.delivery_photo,
        receive_photo=t.receive_photo,
        rating_of_owner=t.rating_of_owner,
        rating_of_requester=t.rating_of_requester,
        rating_notes_requester=t.rating_notes_requester,
        rating_notes_owner=t.rating_notes_owner,
        created_at=t.created_at,
        updated_at=t.updated_at,
    )


def _log(
    db: Session,
    transfer: TransferOrder,
    actor: AppUser,
    action: str,
    from_status: str | None,
    to_status: str,
    notes: str | None = None,
) -> None:
    db.add(
        TransferAction(
            transfer_id=transfer.id,
            actor_id=actor.id,
            actor_role=actor.role,
            action=action,
            from_status=from_status,
            to_status=to_status,
            notes=notes,
        )
    )


def _load_or_404(db: Session, transfer_id: int) -> TransferOrder:
    t = db.get(TransferOrder, transfer_id)
    if t is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="أمر النقل غير موجود")
    return t


def _expect_status(t: TransferOrder, *allowed: str) -> None:
    if t.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"حالة أمر النقل الحالية «{t.status}» لا تسمح بهذا الإجراء",
        )


# ─────────────────────────────────────────────────────────────
# CREATE + LIST
# ─────────────────────────────────────────────────────────────


@router.post("", response_model=TransferOut, status_code=status.HTTP_201_CREATED)
def create_transfer(
    body: TransferCreate,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    user = _require_role(actor, *CENTER_ROLES)
    _catalog(db, body.catalog_item_id)
    rabea = _rabea_for_center(db, user.id)
    t = TransferOrder(
        requester_center_id=user.id,
        requester_rabea_id=rabea.id if rabea else None,
        catalog_item_id=body.catalog_item_id,
        quantity=body.quantity,
        reason=body.reason or "",
        status="pending_rabea_search",
    )
    db.add(t)
    db.flush()  # to get t.id for the log
    _log(db, t, user, "create", None, "pending_rabea_search")
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.get("", response_model=list[TransferOut])
def list_transfers(
    role_view: str | None = Query(
        default=None,
        description="optional filter: 'requester', 'requester_rabea', 'owner_rabea', 'owner' — defaults to role auto-pick",
    ),
    status_filter: str | None = Query(default=None, alias="status", max_length=40),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> list[TransferOut]:
    """Return only the transfers the actor is allowed to see.

    Admin sees everything (debug). Otherwise:
      • center managers (injaz/kashef) see transfers where they are EITHER
        the requester center OR the owner center.
      • rabea sees transfers where they are the requester_rabea (need to
        pick an owner) OR the owner_rabea (need to forward).
    """
    stmt = select(TransferOrder).order_by(TransferOrder.created_at.desc())
    if status_filter:
        stmt = stmt.where(TransferOrder.status == status_filter)

    if isinstance(actor, Chief):
        rows = list(db.execute(stmt).scalars().all())
    else:
        # Role-scoped fetch.
        if actor.role in CENTER_ROLES:
            rows = list(
                db.execute(
                    stmt.where(
                        (TransferOrder.requester_center_id == actor.id)
                        | (TransferOrder.owner_center_id == actor.id)
                    )
                )
                .scalars()
                .all()
            )
            if role_view == "requester":
                rows = [r for r in rows if r.requester_center_id == actor.id]
            elif role_view == "owner":
                rows = [r for r in rows if r.owner_center_id == actor.id]
        elif actor.role == "rabea":
            rows = list(
                db.execute(
                    stmt.where(
                        (TransferOrder.requester_rabea_id == actor.id)
                        | (TransferOrder.owner_rabea_id == actor.id)
                    )
                )
                .scalars()
                .all()
            )
            if role_view == "requester_rabea":
                rows = [r for r in rows if r.requester_rabea_id == actor.id]
            elif role_view == "owner_rabea":
                rows = [r for r in rows if r.owner_rabea_id == actor.id]
        else:
            rows = []

    return [_to_out(db, t) for t in rows]


# ─────────────────────────────────────────────────────────────
# SEARCH (rabea looking for centers that own the item)
# ─────────────────────────────────────────────────────────────


def _stock_per_center(db: Session, catalog_item_id: int) -> dict[int, int]:
    """Sum equipment + consumable stock per center for the given catalog item."""
    totals: dict[int, int] = {}
    eq_rows = db.execute(
        select(InventoryEquipment.center_id, func.sum(InventoryEquipment.quantity))
        .where(InventoryEquipment.catalog_item_id == catalog_item_id)
        .where(InventoryEquipment.location == "المستودع")  # warehouse only, not رجيع
        .group_by(InventoryEquipment.center_id)
    ).all()
    for center_id, q in eq_rows:
        if center_id is None:
            continue
        totals[center_id] = totals.get(center_id, 0) + int(q or 0)
    cons_rows = db.execute(
        select(ConsumableItem.center_id, func.sum(ConsumableItem.quantity))
        .where(ConsumableItem.catalog_item_id == catalog_item_id)
        .group_by(ConsumableItem.center_id)
    ).all()
    for center_id, q in cons_rows:
        if center_id is None:
            continue
        totals[center_id] = totals.get(center_id, 0) + int(q or 0)
    return totals


@router.get("/search", response_model=TransferSearchResponse)
def search_owners(
    catalog_item_id: int = Query(gt=0),
    quantity_needed: int = Query(default=1, gt=0),
    exclude_center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferSearchResponse:
    # The spec puts this on rabea — but we also let admin search for testing.
    if not isinstance(actor, Chief):
        if actor.role != "rabea":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="البحث متاح للربيع فقط",
            )

    item = _catalog(db, catalog_item_id)
    stock = _stock_per_center(db, catalog_item_id)
    hits: list[TransferSearchHit] = []
    for center_id, qty in stock.items():
        if exclude_center_id is not None and center_id == exclude_center_id:
            continue
        if qty <= 0:
            continue
        center = db.get(AppUser, center_id)
        if center is None:
            continue
        rabea = _rabea_for_center(db, center_id)
        hits.append(
            TransferSearchHit(
                center_id=center_id,
                center_label=center.center_name
                or center.call_sign
                or center.display_name
                or center.username,
                center_call_sign=center.call_sign,
                rabea_id=rabea.id if rabea else None,
                quantity_available=qty,
            )
        )
    # Most stock first.
    hits.sort(key=lambda h: h.quantity_available, reverse=True)
    return TransferSearchResponse(
        item_name=item.name,
        item_unit=item.unit,
        quantity_needed=quantity_needed,
        hits=hits,
    )


# ─────────────────────────────────────────────────────────────
# WORKFLOW STEPS
# ─────────────────────────────────────────────────────────────


@router.post("/{transfer_id}/select-owner", response_model=TransferOut)
def select_owner(
    transfer_id: int,
    body: TransferSelectOwner,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    """Requester's rabea picks the owner center."""
    user = _require_role(actor, "rabea")
    t = _load_or_404(db, transfer_id)
    if t.requester_rabea_id not in (None, user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس لشعبتك")
    _expect_status(t, "pending_rabea_search")
    owner = db.get(AppUser, body.owner_center_id)
    if owner is None or owner.role not in CENTER_ROLES:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المركز المالك غير موجود")

    owner_rabea = _rabea_for_center(db, owner.id)
    prev = t.status
    t.owner_center_id = owner.id
    t.owner_rabea_id = owner_rabea.id if owner_rabea else None
    t.rabea_selected_at = datetime.utcnow()
    # If owner is in the SAME rabea's branch → skip the "forward" step and
    # go straight to the owner manager (matches the spec's «نفس الشعبة → يرسل مباشرة لمديره»).
    if owner_rabea and owner_rabea.id == user.id:
        t.rabea_forwarded_at = datetime.utcnow()
        t.status = "pending_owner_manager"
    else:
        t.status = "pending_owner_rabea"
    _log(db, t, user, "select_owner", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/forward", response_model=TransferOut)
def forward_to_owner_manager(
    transfer_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    """Owner's rabea forwards to the owner manager."""
    user = _require_role(actor, "rabea")
    t = _load_or_404(db, transfer_id)
    if t.owner_rabea_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس لشعبتك")
    _expect_status(t, "pending_owner_rabea")
    prev = t.status
    t.status = "pending_owner_manager"
    t.rabea_forwarded_at = datetime.utcnow()
    _log(db, t, user, "forward", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/approve", response_model=TransferOut)
def approve_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    """Owner manager approves."""
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.owner_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس على مركزك")
    _expect_status(t, "pending_owner_manager")
    prev = t.status
    t.status = "approved"
    t.approved_at = datetime.utcnow()
    _log(db, t, user, "approve", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/reject", response_model=TransferOut)
def reject_transfer(
    transfer_id: int,
    body: TransferReject,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.owner_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس على مركزك")
    _expect_status(t, "pending_owner_manager")
    prev = t.status
    t.status = "rejected"
    t.rejected_at = datetime.utcnow()
    t.rejection_reason = body.rejection_reason
    _log(db, t, user, "reject", prev, t.status, body.rejection_reason)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/prepare", response_model=TransferOut)
def prepare_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.owner_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس على مركزك")
    _expect_status(t, "approved")
    prev = t.status
    t.status = "preparing"
    t.prepared_at = datetime.utcnow()
    _log(db, t, user, "prepare", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/deliver", response_model=TransferOut)
def deliver_transfer(
    transfer_id: int,
    body: TransferDeliver,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.owner_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس على مركزك")
    _expect_status(t, "preparing")
    prev = t.status
    t.status = "in_transit"
    t.delivered_at = datetime.utcnow()
    if body.delivery_photo:
        t.delivery_photo = body.delivery_photo
    _log(db, t, user, "deliver", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/receive", response_model=TransferOut)
def receive_transfer(
    transfer_id: int,
    body: TransferReceive,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.requester_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس لمركزك")
    _expect_status(t, "in_transit")
    prev = t.status
    t.status = "received"
    t.received_at = datetime.utcnow()
    if body.receive_photo:
        t.receive_photo = body.receive_photo
    _log(db, t, user, "receive", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/close", response_model=TransferOut)
def close_transfer(
    transfer_id: int,
    body: TransferClose,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    """Either party can close; ratings/notes are saved from whichever side
    sends them. Status moves to «completed»."""
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if user.id not in {t.requester_center_id, t.owner_center_id}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ليس لك صلاحية على هذا الطلب")
    _expect_status(t, "received", "completed")  # idempotent re-rate allowed
    prev = t.status
    if user.id == t.requester_center_id:
        if body.rating_of_owner is not None:
            t.rating_of_owner = body.rating_of_owner
        if body.rating_notes_requester is not None:
            t.rating_notes_requester = body.rating_notes_requester
    if user.id == t.owner_center_id:
        if body.rating_of_requester is not None:
            t.rating_of_requester = body.rating_of_requester
        if body.rating_notes_owner is not None:
            t.rating_notes_owner = body.rating_notes_owner
    t.status = "completed"
    t.completed_at = datetime.utcnow()
    _log(db, t, user, "close", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


@router.post("/{transfer_id}/cancel", response_model=TransferOut)
def cancel_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    """Requester can cancel any time before approval."""
    user = _require_role(actor, *CENTER_ROLES)
    t = _load_or_404(db, transfer_id)
    if t.requester_center_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="هذا الطلب ليس لمركزك")
    if t.status in {"approved", "preparing", "in_transit", "received", "completed", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="لا يمكن إلغاء الطلب بعد بدء التنفيذ",
        )
    prev = t.status
    t.status = "cancelled"
    _log(db, t, user, "cancel", prev, t.status)
    db.commit()
    db.refresh(t)
    return _to_out(db, t)


# ─────────────────────────────────────────────────────────────
# Single fetch (for detail panes if needed later)
# ─────────────────────────────────────────────────────────────


@router.get("/{transfer_id}", response_model=TransferOut)
def get_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
    actor: Chief | AppUser = Depends(get_current_actor),
) -> TransferOut:
    t = _load_or_404(db, transfer_id)
    # Reuse the visibility rules of the list endpoint.
    if not isinstance(actor, Chief):
        if actor.role in CENTER_ROLES:
            allowed = actor.id in {t.requester_center_id, t.owner_center_id}
        elif actor.role == "rabea":
            allowed = actor.id in {t.requester_rabea_id, t.owner_rabea_id}
        else:
            allowed = False
        if not allowed:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="أمر النقل غير موجود")
    return _to_out(db, t)


# Avoid "unused import" complaint on Iterable if mypy strict mode is on later.
__all__ = ["router", "Iterable"]
