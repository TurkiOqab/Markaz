"""vehicle extra fields for the new add-vehicle form

Revision ID: 0031
Revises: 0030
Create Date: 2026-05-27 18:00:00.000000

Adds the columns the redesigned «إضافة مركبة» form collects beyond the
original 5 (type/plate/status/line/driver):
- vehicle_number  (e.g. "إطفاء ١٠١" — distinct from `type` which is the category)
- manufacturer    (e.g. "Rosenbauer")
- model           (e.g. "Panther 6×6")
- year            (سنة الصنع)
- vin             (رقم الهيكل — up to 17 chars)
- capacity        (سعة الخزان — free text, e.g. "٤٬٠٠٠ لتر رغوة")
- mileage         (القراءة الحالية بالكيلومتر)

All nullable so existing rows are unaffected.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0031'
down_revision: Union[str, Sequence[str], None] = '0030'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('vehicles') as batch:
        batch.add_column(sa.Column('vehicle_number', sa.String(length=80), nullable=True))
        batch.add_column(sa.Column('manufacturer', sa.String(length=120), nullable=True))
        batch.add_column(sa.Column('model', sa.String(length=120), nullable=True))
        batch.add_column(sa.Column('year', sa.Integer(), nullable=True))
        batch.add_column(sa.Column('vin', sa.String(length=40), nullable=True))
        batch.add_column(sa.Column('capacity', sa.String(length=120), nullable=True))
        batch.add_column(sa.Column('mileage', sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('vehicles') as batch:
        batch.drop_column('mileage')
        batch.drop_column('capacity')
        batch.drop_column('vin')
        batch.drop_column('year')
        batch.drop_column('model')
        batch.drop_column('manufacturer')
        batch.drop_column('vehicle_number')
