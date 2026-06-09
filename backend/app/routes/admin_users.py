from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.password import hash_password
from app.auth.roles import is_numbered, make_username, role_label
from app.db import get_db
from app.dependencies import get_current_chief
from app.models import AppUser, Chief
from app.schemas.app_users import AppUserCreate, AppUserOut, AppUserUpdate

router = APIRouter(prefix="/api/admin/users", tags=["admin-users"])

# Roles that act as a "center" linkable to a ربيع (إنجاز and كاشف share this).
CENTER_ROLES = {"injaz", "kashef"}


def _serialize(user: AppUser, by_id: dict[int, AppUser]) -> dict:
    rabea = by_id.get(user.rabea_user_id) if user.rabea_user_id else None
    centers = [u for u in by_id.values() if u.rabea_user_id == user.id]
    d_user = by_id.get(user.d_user_id) if user.d_user_id else None
    d_centers = [u for u in by_id.values() if u.d_user_id == user.id]
    return AppUserOut(
        id=user.id,
        username=user.username,
        role=user.role,
        role_label=role_label(user.role),
        number=user.number,
        display_name=user.display_name,
        call_sign=user.call_sign,
        center_name=user.center_name,
        rabea_user_id=user.rabea_user_id,
        rabea_username=rabea.username if rabea else None,
        center_ids=[c.id for c in centers],
        center_usernames=[c.username for c in centers],
        centers=[
            {
                "id": c.id,
                "username": c.username,
                "call_sign": c.call_sign,
                "center_name": c.center_name,
            }
            for c in centers
        ],
        d_user_id=user.d_user_id,
        d_username=d_user.username if d_user else None,
        d_center_ids=[c.id for c in d_centers],
        d_centers=[
            {
                "id": c.id,
                "username": c.username,
                "call_sign": c.call_sign,
                "center_name": c.center_name,
            }
            for c in d_centers
        ],
    ).model_dump()


def _all_by_id(db: Session) -> dict[int, AppUser]:
    return {u.id: u for u in db.execute(select(AppUser)).scalars().all()}


def _require_rabea(db: Session, rabea_user_id: int) -> AppUser:
    rabea = db.get(AppUser, rabea_user_id)
    if rabea is None or rabea.role != "rabea":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="الربيع المحدد غير صالح")
    return rabea


def _link_centers(db: Session, rabea_id: int, center_ids: list[int]) -> None:
    """Make exactly ``center_ids`` the centers of this rabea: attach the listed
    إنجاز users and detach any previously-attached ones not in the list."""
    current = db.execute(
        select(AppUser).where(AppUser.rabea_user_id == rabea_id)
    ).scalars().all()
    for c in current:
        if c.id not in center_ids:
            c.rabea_user_id = None
    for cid in center_ids:
        center = db.get(AppUser, cid)
        if center is None or center.role not in CENTER_ROLES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="أحد المراكز المحددة غير صالح"
            )
        center.rabea_user_id = rabea_id


def _require_d(db: Session, d_user_id: int) -> AppUser:
    d = db.get(AppUser, d_user_id)
    if d is None or d.role != "daal":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="مستخدم د المحدد غير صالح")
    return d


def _link_d_centers(db: Session, d_id: int, center_ids: list[int]) -> None:
    """Make exactly ``center_ids`` the centers of this د (parallel to rabea linking)."""
    current = db.execute(
        select(AppUser).where(AppUser.d_user_id == d_id)
    ).scalars().all()
    for c in current:
        if c.id not in center_ids:
            c.d_user_id = None
    for cid in center_ids:
        center = db.get(AppUser, cid)
        if center is None or center.role not in CENTER_ROLES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="أحد المراكز المحددة غير صالح"
            )
        center.d_user_id = d_id


@router.get("")
def list_users(
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> dict:
    by_id = _all_by_id(db)
    items = [_serialize(u, by_id) for u in by_id.values()]
    items.sort(key=lambda x: (x["role"], x["number"] or 0, x["username"]))
    return {"data": {"items": items, "total": len(items)}}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AppUserCreate,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> dict:
    numbered = is_numbered(payload.role)
    number = payload.number if numbered else None
    if numbered and number is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="الرقم مطلوب لهذه الصلاحية")

    username = make_username(payload.role, number)
    if db.execute(select(AppUser).where(AppUser.username == username)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=f"المستخدم {username} موجود مسبقاً"
        )

    rabea_user_id = None
    if payload.role in CENTER_ROLES and payload.rabea_user_id is not None:
        _require_rabea(db, payload.rabea_user_id)
        rabea_user_id = payload.rabea_user_id

    d_user_id = None
    if payload.role in CENTER_ROLES and payload.d_user_id is not None:
        _require_d(db, payload.d_user_id)
        d_user_id = payload.d_user_id

    is_center = payload.role in CENTER_ROLES
    user = AppUser(
        username=username,
        role=payload.role,
        number=number,
        display_name=payload.display_name,
        password_hash=hash_password(payload.password),
        rabea_user_id=rabea_user_id,
        d_user_id=d_user_id,
        call_sign=(payload.call_sign or None) if is_center else None,
        center_name=(payload.center_name or None) if is_center else None,
    )
    db.add(user)
    db.flush()  # assign id before linking centers

    if payload.role == "rabea" and payload.center_ids:
        _link_centers(db, user.id, payload.center_ids)
    if payload.role == "daal" and payload.d_center_ids:
        _link_d_centers(db, user.id, payload.d_center_ids)

    db.commit()
    return {"data": _serialize(user, _all_by_id(db))}


@router.patch("/{user_id}")
def update_user(
    user_id: int,
    payload: AppUserUpdate,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> dict:
    user = db.get(AppUser, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المستخدم غير موجود")

    if payload.display_name is not None:
        user.display_name = payload.display_name
    if payload.password is not None:
        user.password_hash = hash_password(payload.password)

    # Call sign + center name (إنجاز/كاشف only); null/empty clears.
    if user.role in CENTER_ROLES:
        if "call_sign" in payload.model_fields_set:
            user.call_sign = payload.call_sign or None
        if "center_name" in payload.model_fields_set:
            user.center_name = payload.center_name or None

    # Changing the number regenerates the username (numbered roles only).
    if payload.number is not None and is_numbered(user.role):
        new_username = make_username(user.role, payload.number)
        if new_username != user.username:
            clash = db.execute(
                select(AppUser).where(AppUser.username == new_username)
            ).scalar_one_or_none()
            if clash is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT, detail=f"المستخدم {new_username} موجود مسبقاً"
                )
            user.username = new_username
        user.number = payload.number

    # Apply the rabea link only when the field was sent; null explicitly unlinks.
    if user.role in CENTER_ROLES and "rabea_user_id" in payload.model_fields_set:
        if payload.rabea_user_id is not None:
            _require_rabea(db, payload.rabea_user_id)
        user.rabea_user_id = payload.rabea_user_id

    # Same dance for د linkage.
    if user.role in CENTER_ROLES and "d_user_id" in payload.model_fields_set:
        if payload.d_user_id is not None:
            _require_d(db, payload.d_user_id)
        user.d_user_id = payload.d_user_id

    if user.role == "rabea" and payload.center_ids is not None:
        _link_centers(db, user.id, payload.center_ids)
    if user.role == "daal" and payload.d_center_ids is not None:
        _link_d_centers(db, user.id, payload.d_center_ids)

    db.commit()
    return {"data": _serialize(user, _all_by_id(db))}


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> None:
    user = db.get(AppUser, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المستخدم غير موجود")
    # Detach any centers pointing at this user (if it's a rabea or د).
    for c in db.execute(select(AppUser).where(AppUser.rabea_user_id == user_id)).scalars().all():
        c.rabea_user_id = None
    for c in db.execute(select(AppUser).where(AppUser.d_user_id == user_id)).scalars().all():
        c.d_user_id = None
    db.delete(user)
    db.commit()
