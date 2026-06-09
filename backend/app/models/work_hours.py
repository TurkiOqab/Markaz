"""Singleton config for the official work-hours window — drives auto-routing
of new incident reports (دوام → إنجاز, خارج الدوام → واجب).

Stored, not hardcoded: the admin (and later غازي) tunes it from the UI.
"""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


DEFAULT_START = "08:00"
DEFAULT_END = "16:00"


class WorkHoursSettings(Base, TimestampMixin):
    __tablename__ = "work_hours_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    # "HH:MM" — keep as strings for direct display and easy editing.
    start_time: Mapped[str] = mapped_column(String(5), nullable=False, default=DEFAULT_START)
    end_time: Mapped[str] = mapped_column(String(5), nullable=False, default=DEFAULT_END)
