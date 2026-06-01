"""rule target role — which user role sees the resulting alerts

Revision ID: 0036
Revises: 0035
Create Date: 2026-05-28 11:00:00.000000

Each rule now picks a single target role (admin / injaz / rabea / sahr /
wajib / daal / enad / ghazy / tadrib). The /alerts endpoint filters by the
caller's role so only that role's dashboard sees the matching alerts.

Backfill default is "admin" so existing rules keep behaving as before
(admin sees them, no other role gets surprise notifications).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0036'
down_revision: Union[str, Sequence[str], None] = '0035'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('intel_rules') as batch:
        batch.add_column(
            sa.Column('target_role', sa.String(length=30), nullable=False, server_default='admin')
        )


def downgrade() -> None:
    with op.batch_alter_table('intel_rules') as batch:
        batch.drop_column('target_role')
