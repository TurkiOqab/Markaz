from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.session import get_session_chief, get_session_user
from app.config import SESSION_COOKIE_NAME
from app.db import get_db
from app.models import AppUser, Chief


def get_current_chief(
    session_cookie: Annotated[str | None, Cookie(alias=SESSION_COOKIE_NAME)] = None,
    db: Session = Depends(get_db),
) -> Chief:
    """Admin-only gate (the Chief). Used by user management and password checks."""
    if session_cookie is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="غير مصرح")
    chief = get_session_chief(db, session_cookie)
    if chief is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="غير مصرح")
    return chief


def get_current_actor(
    session_cookie: Annotated[str | None, Cookie(alias=SESSION_COOKIE_NAME)] = None,
    db: Session = Depends(get_db),
) -> Chief | AppUser:
    """Any authenticated identity — the admin (Chief) OR a created app user.
    Used to gate the shared data endpoints so logged-in role users (إنجاز, ربيع…)
    can read/use the app, not just the admin."""
    if session_cookie is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="غير مصرح")
    chief = get_session_chief(db, session_cookie)
    if chief is not None:
        return chief
    user = get_session_user(db, session_cookie)
    if user is not None:
        return user
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="غير مصرح")


# Center roles that own isolated data (إنجاز / كاشف).
CENTER_ROLES = {"injaz", "kashef"}


def get_center_scope(
    actor: Chief | AppUser = Depends(get_current_actor),
) -> int | None:
    """The center id to scope data by, or None to see everything.

    A logged-in إنجاز/كاشف user is scoped to their own id (they see only their
    center's rows). The admin and other roles see all rows (None)."""
    if isinstance(actor, AppUser) and actor.role in CENTER_ROLES:
        return actor.id
    return None


def get_current_d(
    actor: Chief | AppUser = Depends(get_current_actor),
) -> AppUser:
    """د role gate. د (district director) sees and writes only for their centers."""
    if not isinstance(actor, AppUser) or actor.role != "daal":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="صلاحية د مطلوبة")
    return actor


def accessible_center_ids(db: Session, actor: "Chief | AppUser") -> list[int] | None:
    """Center ids whose data the actor may READ (hierarchical scope).

    Returns None to mean "no filter — all centers" (admin / region roles).
    Returns a list of ids for scoped roles; an empty list means the actor has
    no centers (so reads should yield nothing).

    - admin (Chief)        → None (all)
    - إنجاز/كاشف            → [self]
    - ربيع                  → its centers (rabea_user_id)
    - د                     → its district's centers (d_user_id)
    - غازي/عناد             → None (region-wide)
    - anyone else           → []  (no center data)

    This is the keystone for «سجّل مرة، يظهر هرمياً»: each role reads the
    incidents of the centers beneath it without any duplicate entry.
    """
    if isinstance(actor, Chief):
        return None
    if actor.role in CENTER_ROLES:
        return [actor.id]
    if actor.role == "rabea":
        return list(
            db.execute(select(AppUser.id).where(AppUser.rabea_user_id == actor.id)).scalars().all()
        )
    if actor.role == "daal":
        return list(
            db.execute(select(AppUser.id).where(AppUser.d_user_id == actor.id)).scalars().all()
        )
    if actor.role in ("ghazy", "enad"):
        return None
    return []


def actor_can_access_center(db: Session, actor: "Chief | AppUser", center_id: int) -> bool:
    """Whether the actor may view a specific center's data: the admin can view
    any; a ربيع only its own centers; a center user only itself; a د only
    centers linked via d_user_id."""
    if isinstance(actor, Chief):
        return True
    if isinstance(actor, AppUser):
        if actor.role == "rabea":
            c = db.get(AppUser, center_id)
            return c is not None and c.rabea_user_id == actor.id
        if actor.role == "daal":
            c = db.get(AppUser, center_id)
            return c is not None and c.d_user_id == actor.id
        if actor.role in CENTER_ROLES:
            return actor.id == center_id
    return False
