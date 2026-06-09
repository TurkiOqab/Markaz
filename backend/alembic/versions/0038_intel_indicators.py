"""intelligence indicators — user-built measurements (مصادر + أوزان + عتبات → رقم)

Revision ID: 0038
Revises: 0037
Create Date: 2026-05-28 12:00:00.000000

The counterpart to intel_rules: where a rule fires an alert on an event, an
indicator is a standing measurement recomputed on demand (e.g. «جاهزية الشعبة»).
Everything is data — source list + weights + colour thresholds — so ربيع/غازي
build and tune their own indicators from the dashboard (نفس مبدأ «لا دفن»).

Schema notes:
- `sources_json` is a JSON array of {"source": <label>, "weight": <int>}; a
  simple indicator holds one source at weight 100, a composite sums to 100.
- `higher_is_better` flips the colour comparison for lower-is-better metrics
  (e.g. زمن الاستجابة).
- `level` is the scope it measures/displays at (مركز/شعبة/منطقة); `target_role`
  is which dashboard surfaces it.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0038'
down_revision: Union[str, Sequence[str], None] = '0037'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'intel_indicators',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('domain', sa.String(length=30), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False, server_default='composite'),
        sa.Column('sources_json', sa.Text(), nullable=False, server_default='[]'),
        sa.Column('unit', sa.String(length=20), nullable=True, server_default='%'),
        sa.Column('higher_is_better', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('green_min', sa.Float(), nullable=False, server_default='85'),
        sa.Column('amber_min', sa.Float(), nullable=False, server_default='70'),
        sa.Column('level', sa.String(length=60), nullable=False, server_default='شعبة'),
        sa.Column('target_role', sa.String(length=30), nullable=False, server_default='admin'),
        sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_intel_indicators_domain', 'intel_indicators', ['domain'])


def downgrade() -> None:
    op.drop_index('ix_intel_indicators_domain', 'intel_indicators')
    op.drop_table('intel_indicators')
