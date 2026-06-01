"""air cylinders: location — optional vehicle_id (NULL = warehouse)

Revision ID: 0026
Revises: 0025
Create Date: 2026-05-25 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0026'
down_revision: Union[str, Sequence[str], None] = '0025'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Plain integer column (SQLite cannot ALTER-ADD a FK); FK lives in the ORM model.
    op.add_column('air_cylinders', sa.Column('vehicle_id', sa.Integer(), nullable=True))
    op.create_index('ix_air_cylinders_vehicle_id', 'air_cylinders', ['vehicle_id'])


def downgrade() -> None:
    op.drop_index('ix_air_cylinders_vehicle_id', table_name='air_cylinders')
    op.drop_column('air_cylinders', 'vehicle_id')
