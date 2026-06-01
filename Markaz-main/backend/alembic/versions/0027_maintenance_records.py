"""emergency maintenance records (vehicles / equipment / building)

Revision ID: 0027
Revises: 0026
Create Date: 2026-05-25 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0027'
down_revision: Union[str, Sequence[str], None] = '0026'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'maintenance_records',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('center_id', sa.Integer(), sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('target_type', sa.String(length=20), nullable=False),
        sa.Column('vehicle_id', sa.Integer(), sa.ForeignKey('vehicles.id', ondelete='SET NULL'), nullable=True),
        sa.Column('equipment_id', sa.Integer(), sa.ForeignKey('inventory_equipment.id', ondelete='SET NULL'), nullable=True),
        sa.Column('item_label', sa.String(length=200), nullable=False),
        sa.Column('fault_type', sa.String(length=200), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='عطلانة بالمقر'),
        sa.Column('location', sa.String(length=20), nullable=False, server_default='داخلي'),
        sa.Column('entered_at', sa.Date(), nullable=False),
        sa.Column('resolved_at', sa.Date(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_maintenance_records_center_id', 'maintenance_records', ['center_id'])
    op.create_index('ix_maintenance_records_target_type', 'maintenance_records', ['target_type'])
    op.create_index('ix_maintenance_records_vehicle_id', 'maintenance_records', ['vehicle_id'])
    op.create_index('ix_maintenance_records_equipment_id', 'maintenance_records', ['equipment_id'])


def downgrade() -> None:
    op.drop_index('ix_maintenance_records_equipment_id', table_name='maintenance_records')
    op.drop_index('ix_maintenance_records_vehicle_id', table_name='maintenance_records')
    op.drop_index('ix_maintenance_records_target_type', table_name='maintenance_records')
    op.drop_index('ix_maintenance_records_center_id', table_name='maintenance_records')
    op.drop_table('maintenance_records')
