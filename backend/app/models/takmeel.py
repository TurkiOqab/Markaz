from datetime import date
from typing import Any

from sqlalchemy import JSON, Date, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class DailyTakmeel(Base, TimestampMixin):
    """Full daily roll-call snapshot (التكميل اليومي) submitted by a center.

    Unlike :class:`RollCall` (counts only), this stores the complete takmeel as a
    JSON ``payload`` (present members, non-present by category, proxies, vehicle
    states) so the card can be restored exactly as sent and updated afterwards
    (e.g. marking absentees present). One row per day PER CENTER (``center_id``);
    NULL center_id = admin/global.
    """

    __tablename__ = "daily_takmeel"
    __table_args__ = (UniqueConstraint("date", "center_id", name="uq_daily_takmeel_date_center"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    team: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="sent")
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
