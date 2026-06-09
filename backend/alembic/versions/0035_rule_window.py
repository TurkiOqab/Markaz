"""rule observation window (number + unit)

Revision ID: 0035
Revises: 0034
Create Date: 2026-05-28 10:00:00.000000

Each rule now carries a «خلال X يوم/أسبوع/شهر» observation window. The engine
uses it to find the historical baseline value to compare against. Defaults
backfill to 30 day so existing rules keep firing exactly as before.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0035'
down_revision: Union[str, Sequence[str], None] = '0034'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('intel_rules') as batch:
        batch.add_column(
            sa.Column('window_value', sa.Integer(), nullable=False, server_default='30')
        )
        batch.add_column(
            sa.Column('window_unit', sa.String(length=20), nullable=False, server_default='يوم')
        )


def downgrade() -> None:
    with op.batch_alter_table('intel_rules') as batch:
        batch.drop_column('window_unit')
        batch.drop_column('window_value')
