"""app_users: call_sign + center_name (إنجاز/كاشف)

Revision ID: 0022
Revises: 0021
Create Date: 2026-05-24 02:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0022'
down_revision: Union[str, Sequence[str], None] = '0021'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Plain ADD COLUMN — app_users is referenced by FKs, so a batch recreate
    # would fail under SQLite.
    op.add_column('app_users', sa.Column('call_sign', sa.String(length=60), nullable=True))
    op.add_column('app_users', sa.Column('center_name', sa.String(length=120), nullable=True))


def downgrade() -> None:
    op.drop_column('app_users', 'center_name')
    op.drop_column('app_users', 'call_sign')
