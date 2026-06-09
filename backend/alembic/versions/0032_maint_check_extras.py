"""extra fields for the maintenance + inspection log modals

Revision ID: 0032
Revises: 0031
Create Date: 2026-05-27 21:00:00.000000

Adds the fields the redesigned «تسجيل صيانة / تسجيل فحص فنّي» modals collect:

vehicle_maintenance:
- title             — short headline (e.g. "صيانة دوريّة شاملة")
- maintenance_type  — category (صيانة دوريّة / إصلاح عطل / استبدال قطعة / فحص قبل التشغيل)

vehicle_inspections:
- title         — short headline (e.g. "فحص فنّي شامل")
- items_total   — number of items inspected
- items_passed  — number that passed

All nullable so existing rows still load.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0032'
down_revision: Union[str, Sequence[str], None] = '0031'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('vehicle_maintenance') as batch:
        batch.add_column(sa.Column('title', sa.String(length=200), nullable=True))
        batch.add_column(sa.Column('maintenance_type', sa.String(length=80), nullable=True))

    with op.batch_alter_table('vehicle_inspections') as batch:
        batch.add_column(sa.Column('title', sa.String(length=200), nullable=True))
        batch.add_column(sa.Column('items_total', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('items_passed', sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('vehicle_inspections') as batch:
        batch.drop_column('items_passed')
        batch.drop_column('items_total')
        batch.drop_column('title')

    with op.batch_alter_table('vehicle_maintenance') as batch:
        batch.drop_column('maintenance_type')
        batch.drop_column('title')
