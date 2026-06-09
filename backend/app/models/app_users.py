from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class AppUser(Base, TimestampMixin):
    """A real, login-capable user created by the admin (system manager).

    Distinct from :class:`Chief` (the admin/system manager). Each user has a
    role and, for numbered roles, a ``number`` that ties an idara together.
    ``rabea_user_id`` links an إنجاز center to its ربيع (set from either side);
    a rabea's centers are the app_users whose ``rabea_user_id`` points at it.
    """

    __tablename__ = "app_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    number: Mapped[int | None] = mapped_column(nullable=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(200), nullable=False)
    # إنجاز/كاشف only: call sign shown on the welcome screen ("إنجاز 22") and the
    # official center name ("مركز الجبل"). NULL for other roles / not-yet-set.
    call_sign: Mapped[str | None] = mapped_column(String(60), nullable=True)
    center_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # For إنجاز centers: their ربيع (manual link, nullable until assigned).
    rabea_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True
    )
    # For إنجاز centers: their د (district director) — independent of ربيع.
    # د9 may oversee a subset of م-centers in administration 9.
    d_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True
    )
