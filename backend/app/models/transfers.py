"""Transfer orders — inter-center movement of catalog items with a
4-step hierarchical approval chain.

The state machine and party model are described in detail in migration
0037. This module only holds the ORM mapping.
"""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class TransferOrder(Base, TimestampMixin):
    __tablename__ = "transfer_orders"

    id: Mapped[int] = mapped_column(primary_key=True)

    # Parties (all are AppUser ids; injaz/kashef ids double as center ids).
    requester_center_id: Mapped[int] = mapped_column(
        ForeignKey("app_users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    requester_rabea_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True
    )
    owner_center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    owner_rabea_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True
    )

    # The item being moved — picked from the unified catalog (no free text).
    catalog_item_id: Mapped[int] = mapped_column(
        ForeignKey("catalog_items.id", ondelete="RESTRICT"), nullable=False
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")

    # State machine — one of:
    #   pending_rabea_search  → requester's rabea needs to find an owner
    #   pending_owner_rabea   → owner's rabea needs to forward to owner manager
    #   pending_owner_manager → owner manager decides
    #   rejected              → owner manager rejected
    #   approved              → owner manager approved, execution starts
    #   preparing             → owner is preparing the item
    #   in_transit            → owner delivered, awaiting receipt
    #   received              → requester confirmed receipt
    #   completed             → both sides closed + rated
    #   cancelled             → requester cancelled before approval
    status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="pending_rabea_search", index=True
    )
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Lifecycle timestamps — populated by the corresponding action endpoints.
    rabea_selected_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    rabea_forwarded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    rejected_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    prepared_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    received_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Photo URLs/paths (upload UI is future work; for now the field stores a URL).
    delivery_photo: Mapped[str | None] = mapped_column(String(500), nullable=True)
    receive_photo: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Mutual ratings (1-5 each) — recorded at close.
    rating_of_owner: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating_of_requester: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating_notes_requester: Mapped[str | None] = mapped_column(Text, nullable=True)
    rating_notes_owner: Mapped[str | None] = mapped_column(Text, nullable=True)


class TransferAction(Base):
    """One row per state-changing action on a transfer — built-in audit trail."""

    __tablename__ = "transfer_actions"

    id: Mapped[int] = mapped_column(primary_key=True)
    transfer_id: Mapped[int] = mapped_column(
        ForeignKey("transfer_orders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    actor_role: Mapped[str] = mapped_column(String(30), nullable=False)
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    to_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default="CURRENT_TIMESTAMP"
    )
