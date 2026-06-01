"""generic intelligence rules — readiness/inventory/training (and future incidents)

Revision ID: 0033
Revises: 0032
Create Date: 2026-05-27 22:00:00.000000

Adds a single table for the new simplified rule builder. Each row is a complete
IF-THEN rule expressed in natural Arabic, configurable from the UI:

  IF [criterion] [trend] [threshold_value][threshold_unit]
  AT [level]
  THEN alert: <alert_template>     (with {var} placeholders)
  WITH suggestion: <suggestion_template>

All values are user-managed — nothing is hardcoded. The existing incidents
intelligence tables (intelligence_settings, intelligence_pattern_suggestions,
intelligence_applied_suggestions) are untouched and continue to power the
incidents tab as-is.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0033'
down_revision: Union[str, Sequence[str], None] = '0032'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'intel_rules',
        sa.Column('id', sa.Integer(), nullable=False),
        # المجال: incidents / readiness / inventory / training
        sa.Column('domain', sa.String(length=30), nullable=False),
        # المعيار (e.g. "اللياقة", "زمن الاستجابة", "ضغط الأسطوانة")
        sa.Column('criterion', sa.String(length=120), nullable=False),
        # الاتجاه (e.g. "انخفضت بـ", "ارتفعت بـ", "تجاوز", "تحت الحد")
        sa.Column('trend', sa.String(length=80), nullable=False),
        sa.Column('threshold_value', sa.Float(), nullable=False),
        # وحدة الحد (e.g. "%", "يوم", "بار") — اختياري
        sa.Column('threshold_unit', sa.String(length=30), nullable=True),
        # المستوى (e.g. "فرد", "فرقة", "مركز", "حي")
        sa.Column('level', sa.String(length=60), nullable=False),
        # قالب التنبيه + قالب الاقتراح (متغيرات بين {})
        sa.Column('alert_template', sa.Text(), nullable=False),
        sa.Column('suggestion_template', sa.Text(), nullable=False, server_default=''),
        sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_intel_rules_domain', 'intel_rules', ['domain'])


def downgrade() -> None:
    op.drop_index('ix_intel_rules_domain', 'intel_rules')
    op.drop_table('intel_rules')
