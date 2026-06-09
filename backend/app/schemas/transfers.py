"""Schemas for /api/transfers — inter-center transfer order workflow."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import OrmBase


# The 9 possible transfer states — kept here as a single source of truth.
TransferStatus = Literal[
    "pending_rabea_search",
    "pending_owner_rabea",
    "pending_owner_manager",
    "rejected",
    "approved",
    "preparing",
    "in_transit",
    "received",
    "completed",
    "cancelled",
]


# ── Create / list ──────────────────────────────────────────────


class TransferCreate(BaseModel):
    """Body for the requester manager when creating a new transfer request.

    `requester_center_id`/`requester_rabea_id` are populated server-side from
    the authenticated actor and the existing rabea-linkage.
    """

    catalog_item_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    reason: str = Field(default="", max_length=1000)


class TransferSelectOwner(BaseModel):
    """Rabea picking an owner center for a transfer request."""

    owner_center_id: int = Field(gt=0)


class TransferReject(BaseModel):
    """Owner manager rejecting — reason is required."""

    rejection_reason: str = Field(min_length=1, max_length=1000)


class TransferDeliver(BaseModel):
    """Owner manager marking the item as delivered."""

    delivery_photo: str | None = Field(default=None, max_length=500)


class TransferReceive(BaseModel):
    """Requester manager confirming receipt."""

    receive_photo: str | None = Field(default=None, max_length=500)


class TransferClose(BaseModel):
    """Final close action — captures both ratings + notes."""

    rating_of_owner: int | None = Field(default=None, ge=1, le=5)
    rating_of_requester: int | None = Field(default=None, ge=1, le=5)
    rating_notes_requester: str | None = Field(default=None, max_length=1000)
    rating_notes_owner: str | None = Field(default=None, max_length=1000)


# ── Out ────────────────────────────────────────────────────────


class TransferOut(OrmBase):
    """Full transfer row + denormalised labels the dashboard needs.

    Labels are server-resolved (catalog item name, requester/owner center
    name) so the UI doesn't need a second lookup per row.
    """

    id: int
    status: TransferStatus
    rejection_reason: str | None

    catalog_item_id: int
    item_name: str
    item_unit: str
    quantity: int
    reason: str

    requester_center_id: int
    requester_center_label: str
    requester_rabea_id: int | None
    owner_center_id: int | None
    owner_center_label: str | None
    owner_rabea_id: int | None

    rabea_selected_at: datetime | None
    rabea_forwarded_at: datetime | None
    approved_at: datetime | None
    rejected_at: datetime | None
    prepared_at: datetime | None
    delivered_at: datetime | None
    received_at: datetime | None
    completed_at: datetime | None

    delivery_photo: str | None
    receive_photo: str | None

    rating_of_owner: int | None
    rating_of_requester: int | None
    rating_notes_requester: str | None
    rating_notes_owner: str | None

    created_at: datetime
    updated_at: datetime


# ── Search ─────────────────────────────────────────────────────


class TransferSearchHit(BaseModel):
    """One center that currently has stock of the requested catalog item.

    `quantity_available` is summed across the center's `inventory_equipment`
    + `consumables` rows for that catalog item. Empty/zero rows are filtered
    out before this is returned.
    """

    center_id: int
    center_label: str
    center_call_sign: str | None
    rabea_id: int | None
    quantity_available: int


class TransferSearchResponse(BaseModel):
    item_name: str
    item_unit: str
    quantity_needed: int
    hits: list[TransferSearchHit]
