"""certification expiry_date optional (courses have no expiry)

Revision ID: 0018
Revises: 0017
Create Date: 2026-05-22 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0018'
down_revision: Union[str, Sequence[str], None] = '0017'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('certifications') as batch_op:
        batch_op.alter_column('expiry_date', existing_type=sa.Date(), nullable=True)


def downgrade() -> None:
    with op.batch_alter_table('certifications') as batch_op:
        batch_op.alter_column('expiry_date', existing_type=sa.Date(), nullable=False)
