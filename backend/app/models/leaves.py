from datetime import date

from sqlalchemy import Date, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Leave(Base, TimestampMixin):
    __tablename__ = "leaves"
    __table_args__ = (
        Index("ix_leaves_employee_id_start_date", "employee_id", "start_date"),
        Index("ix_leaves_type_start_date", "type", "start_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(30), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    return_team_id: Mapped[int | None] = mapped_column(
        ForeignKey("teams.id"), nullable=True
    )
    original_team_id: Mapped[int | None] = mapped_column(
        ForeignKey("teams.id"), nullable=True
    )
    report_path: Mapped[str | None] = mapped_column(String(500), nullable=True)

    employee = relationship("Employee", foreign_keys=[employee_id])
    return_team = relationship("Team", foreign_keys=[return_team_id])
    original_team = relationship("Team", foreign_keys=[original_team_id])

    @property
    def days(self) -> int:
        return (self.end_date - self.start_date).days + 1
