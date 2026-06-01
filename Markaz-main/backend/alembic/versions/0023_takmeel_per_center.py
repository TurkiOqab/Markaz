"""daily_takmeel per-center: center_id + unique(date, center_id)

Revision ID: 0023
Revises: 0022
Create Date: 2026-05-24 03:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0023'
down_revision: Union[str, Sequence[str], None] = '0022'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('daily_takmeel', sa.Column('center_id', sa.Integer(), nullable=True))
    op.create_index('ix_daily_takmeel_center_id', 'daily_takmeel', ['center_id'])
    # date alone was unique; now (date, center_id) is unique (one takmeel/day/center).
    op.drop_index('ix_daily_takmeel_date', table_name='daily_takmeel')
    op.create_index('ix_daily_takmeel_date', 'daily_takmeel', ['date'])
    op.create_index(
        'uq_daily_takmeel_date_center', 'daily_takmeel', ['date', 'center_id'], unique=True
    )


def downgrade() -> None:
    op.drop_index('uq_daily_takmeel_date_center', table_name='daily_takmeel')
    op.drop_index('ix_daily_takmeel_date', table_name='daily_takmeel')
    op.create_index('ix_daily_takmeel_date', 'daily_takmeel', ['date'], unique=True)
    op.drop_index('ix_daily_takmeel_center_id', table_name='daily_takmeel')
    op.drop_column('daily_takmeel', 'center_id')
