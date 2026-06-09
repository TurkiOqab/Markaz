"""incident ربيع approval — division supervisor endorsement

Revision ID: 0041
Revises: 0040
Create Date: 2026-05-28 16:00:00.000000

Adds `approved_by_id` (FK app_users) and `approved_at` to incidents so a ربيع
can endorse a center's incident record from the division incidents view.
NULL on both = not yet approved.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0041'
down_revision: Union[str, Sequence[str], None] = '0040'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('incidents') as batch:
        batch.add_column(sa.Column('approved_by_id', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('approved_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('incidents') as batch:
        batch.drop_column('approved_at')
        batch.drop_column('approved_by_id')
