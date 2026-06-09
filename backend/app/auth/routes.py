from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.lockout import is_locked_out, record_failed_attempt, reset_attempts
from app.auth.password import hash_password, verify_password
from app.auth.roles import role_label
from app.auth.session import create_session, create_user_session, delete_session
from app.config import SESSION_COOKIE_NAME, SESSION_DAYS
from app.db import get_db
from app.models import AppUser, Chief

router = APIRouter()


class Credentials(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=200)


class LoginCredentials(BaseModel):
    # Login accepts any stored password length (admin-created users may use
    # short passwords); lockout protects against brute force.
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


def _identity_admin(chief: Chief) -> dict:
    return {
        "kind": "admin",
        "role": "admin",
        "role_label": "مدير النظام",
        "number": None,
        "username": chief.username,
        "display_name": "مدير النظام",
        "call_sign": None,
        "center_name": None,
    }


def _identity_user(user: AppUser) -> dict:
    return {
        "kind": "app",
        "role": user.role,
        "role_label": role_label(user.role),
        "number": user.number,
        "username": user.username,
        "display_name": user.display_name,
        "call_sign": user.call_sign,
        "center_name": user.center_name,
    }


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        max_age=SESSION_DAYS * 24 * 60 * 60,
    )


@router.post("/api/setup", status_code=status.HTTP_201_CREATED)
def setup(payload: Credentials, db: Session = Depends(get_db)) -> dict:
    existing = db.execute(select(func.count()).select_from(Chief)).scalar_one()
    if existing > 0:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="تم الإعداد مسبقاً")
    chief = Chief(username=payload.username, password_hash=hash_password(payload.password))
    db.add(chief)
    db.commit()
    return {"data": {"ok": True}}


@router.post("/api/auth/login")
def login(payload: LoginCredentials, response: Response, db: Session = Depends(get_db)) -> dict:
    if is_locked_out(db, payload.username):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="تم حظر تسجيل الدخول مؤقتاً، حاول لاحقاً",
        )
    # 1) Admin (system manager) — the existing Chief account.
    chief = db.execute(select(Chief).where(Chief.username == payload.username)).scalar_one_or_none()
    if chief is not None and verify_password(payload.password, chief.password_hash):
        reset_attempts(db, payload.username)
        _set_session_cookie(response, create_session(db, chief.id))
        return {"data": {"ok": True, "user": _identity_admin(chief)}}
    # 2) Created app user (real, login-capable).
    user = db.execute(
        select(AppUser).where(AppUser.username == payload.username)
    ).scalar_one_or_none()
    if user is not None and verify_password(payload.password, user.password_hash):
        reset_attempts(db, payload.username)
        _set_session_cookie(response, create_user_session(db, user.id))
        return {"data": {"ok": True, "user": _identity_user(user)}}
    record_failed_attempt(db, payload.username)
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="بيانات الدخول غير صحيحة",
    )


@router.post("/api/auth/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    session_cookie: Annotated[str | None, Cookie(alias=SESSION_COOKIE_NAME)] = None,
) -> dict:
    if session_cookie:
        delete_session(db, session_cookie)
    response.delete_cookie(SESSION_COOKIE_NAME)
    return {"data": {"ok": True}}


@router.get("/api/auth/status")
def auth_status(
    db: Session = Depends(get_db),
    session_cookie: Annotated[str | None, Cookie(alias=SESSION_COOKIE_NAME)] = None,
) -> dict:
    chief_count = db.execute(select(func.count()).select_from(Chief)).scalar_one()
    setup_complete = chief_count > 0

    authenticated = False
    user: dict | None = None
    if setup_complete and session_cookie:
        from app.auth.session import get_session_chief, get_session_user

        chief = get_session_chief(db, session_cookie)
        if chief is not None:
            authenticated = True
            user = _identity_admin(chief)
        else:
            app_user = get_session_user(db, session_cookie)
            if app_user is not None:
                authenticated = True
                user = _identity_user(app_user)

    return {
        "data": {"setup_complete": setup_complete, "authenticated": authenticated, "user": user}
    }
