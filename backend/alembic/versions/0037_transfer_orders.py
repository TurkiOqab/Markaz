"""transfer orders — inter-center transfer of catalog items

Revision ID: 0037
Revises: 0036
Create Date: 2026-05-28 12:00:00.000000

«أمر النقل»: a hierarchical request to move a catalog item from one center
(المالك) to another (الطالب) with a 4-step approval chain:

  manager_request → rabea_search → rabea_forward → manager_decide →
  preparing → in_transit → received → completed

Schema notes:
- All party references are AppUser ids (the same user is also the center id
  for إنجاز/كاشف roles, matching the existing per-center isolation pattern).
- catalog_item_id pins the request to the unified catalog so there is no
  free-text item name (the spec's «لا كتابة حرة» rule).
- delivery_photo / receive_photo are filesystem paths (uploaded via the
  existing /uploads route once we wire the UI; until then the field stores
  a URL the user pastes).
- Two mutual-rating columns (1-5 each + free-text notes) so both ends can
  rate the cooperation when the transfer closes.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0037'
down_revision: Union[str, Sequence[str], None] = '0036'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'transfer_orders',
        sa.Column('id', sa.Integer(), nullable=False),
        # ── parties ──
        sa.Column('requester_center_id', sa.Integer(),
                  sa.ForeignKey('app_users.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('requester_rabea_id', sa.Integer(),
                  sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('owner_center_id', sa.Integer(),
                  sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('owner_rabea_id', sa.Integer(),
                  sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        # ── item ──
        sa.Column('catalog_item_id', sa.Integer(),
                  sa.ForeignKey('catalog_items.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('quantity', sa.Integer(), nullable=False),
        sa.Column('reason', sa.Text(), nullable=False, server_default=''),
        # ── state machine ──
        sa.Column('status', sa.String(length=40), nullable=False,
                  server_default='pending_rabea_search'),
        sa.Column('rejection_reason', sa.Text(), nullable=True),
        # ── lifecycle timestamps ──
        sa.Column('rabea_selected_at', sa.DateTime(), nullable=True),
        sa.Column('rabea_forwarded_at', sa.DateTime(), nullable=True),
        sa.Column('approved_at', sa.DateTime(), nullable=True),
        sa.Column('rejected_at', sa.DateTime(), nullable=True),
        sa.Column('prepared_at', sa.DateTime(), nullable=True),
        sa.Column('delivered_at', sa.DateTime(), nullable=True),
        sa.Column('received_at', sa.DateTime(), nullable=True),
        sa.Column('completed_at', sa.DateTime(), nullable=True),
        # ── photos (paths/URLs; upload UI is future work) ──
        sa.Column('delivery_photo', sa.String(length=500), nullable=True),
        sa.Column('receive_photo', sa.String(length=500), nullable=True),
        # ── mutual ratings (1-5 each) ──
        sa.Column('rating_of_owner', sa.Integer(), nullable=True),
        sa.Column('rating_of_requester', sa.Integer(), nullable=True),
        sa.Column('rating_notes_requester', sa.Text(), nullable=True),
        sa.Column('rating_notes_owner', sa.Text(), nullable=True),
        # ── audit ──
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_transfer_orders_status', 'transfer_orders', ['status'])
    op.create_index('ix_transfer_orders_requester', 'transfer_orders', ['requester_center_id'])
    op.create_index('ix_transfer_orders_owner', 'transfer_orders', ['owner_center_id'])

    # Optional audit log of every status change — keeps a per-transfer trail
    # the dashboards can show in a side drawer later.
    op.create_table(
        'transfer_actions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('transfer_id', sa.Integer(),
                  sa.ForeignKey('transfer_orders.id', ondelete='CASCADE'), nullable=False),
        sa.Column('actor_id', sa.Integer(), nullable=True),
        sa.Column('actor_role', sa.String(length=30), nullable=False),
        sa.Column('action', sa.String(length=40), nullable=False),
        sa.Column('from_status', sa.String(length=40), nullable=True),
        sa.Column('to_status', sa.String(length=40), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_transfer_actions_transfer_id', 'transfer_actions', ['transfer_id'])


def downgrade() -> None:
    op.drop_index('ix_transfer_actions_transfer_id', 'transfer_actions')
    op.drop_table('transfer_actions')
    op.drop_index('ix_transfer_orders_owner', 'transfer_orders')
    op.drop_index('ix_transfer_orders_requester', 'transfer_orders')
    op.drop_index('ix_transfer_orders_status', 'transfer_orders')
    op.drop_table('transfer_orders')
