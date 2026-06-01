from datetime import datetime, timedelta
from secrets import token_urlsafe

from sqlalchemy.orm import Session as SA_Session

from app.config import SESSION_DAYS
from app.models import AppUser, Chief
from app.models import Session as SessionModel


def create_session(
    db: SA_Session,
    chief_id: int,
    *,
    expires_at: datetime | None = None,
) -> str:
    now = datetime.utcnow()
    if expires_at is None:
        expires_at = now + timedelta(days=SESSION_DAYS)
    token = token_urlsafe(32)
    db.add(SessionModel(id=token, chief_id=chief_id, created_at=now, expires_at=expires_at))
    db.commit()
    return token


def create_user_session(
    db: SA_Session,
    app_user_id: int,
    *,
    expires_at: datetime | None = None,
) -> str:
    now = datetime.utcnow()
    if expires_at is None:
        expires_at = now + timedelta(days=SESSION_DAYS)
    token = token_urlsafe(32)
    db.add(SessionModel(id=token, app_user_id=app_user_id, created_at=now, expires_at=expires_at))
    db.commit()
    return token


def _valid_session(db: SA_Session, token: str) -> SessionModel | None:
    row = db.get(SessionModel, token)
    if row is None or row.expires_at < datetime.utcnow():
        return None
    return row


def get_session_chief(db: SA_Session, token: str) -> Chief | None:
    row = _valid_session(db, token)
    if row is None or row.chief_id is None:
        return None
    return row.chief


def get_session_user(db: SA_Session, token: str) -> AppUser | None:
    row = _valid_session(db, token)
    if row is None or row.app_user_id is None:
        return None
    return db.get(AppUser, row.app_user_id)


def delete_session(db: SA_Session, token: str) -> None:
    row = db.get(SessionModel, token)
    if row is not None:
        db.delete(row)
        db.commit()
