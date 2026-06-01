"""inventory system: catalog + warehouse/scrap/consumables/cylinders + consumption

Revision ID: 0024
Revises: 0023
Create Date: 2026-05-25 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0024'
down_revision: Union[str, Sequence[str], None] = '0023'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ---- Unified, admin-managed catalog (global) ----
    op.create_table(
        'catalog_items',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=200), nullable=False),
        sa.Column('category', sa.String(length=30), nullable=False),
        sa.Column('unit', sa.String(length=30), nullable=False, server_default='قطعة'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('1')),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    op.create_index('ix_catalog_items_category', 'catalog_items', ['category'])

    # ---- Warehouse / scrap equipment (per center) ----
    op.create_table(
        'inventory_equipment',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('center_id', sa.Integer(), sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('catalog_item_id', sa.Integer(), sa.ForeignKey('catalog_items.id'), nullable=False),
        sa.Column('location', sa.String(length=20), nullable=False, server_default='المستودع'),
        sa.Column('quantity', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('condition', sa.String(length=20), nullable=False, server_default='جاهزة'),
        sa.Column('scrap_reason', sa.String(length=300), nullable=True),
        sa.Column('notes', sa.String(length=500), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_inventory_equipment_center_id', 'inventory_equipment', ['center_id'])
    op.create_index('ix_inventory_equipment_catalog_item_id', 'inventory_equipment', ['catalog_item_id'])

    # ---- Consumables (per center) ----
    op.create_table(
        'consumable_items',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('center_id', sa.Integer(), sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('catalog_item_id', sa.Integer(), sa.ForeignKey('catalog_items.id'), nullable=False),
        sa.Column('quantity', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('min_threshold', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('notes', sa.String(length=500), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_consumable_items_center_id', 'consumable_items', ['center_id'])
    op.create_index('ix_consumable_items_catalog_item_id', 'consumable_items', ['catalog_item_id'])

    # ---- Air cylinders (per center) ----
    op.create_table(
        'air_cylinders',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('center_id', sa.Integer(), sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('identifier', sa.String(length=50), nullable=False),
        sa.Column('pressure_percent', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('last_checked_at', sa.DateTime(), nullable=True),
        sa.Column('notes', sa.String(length=500), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_air_cylinders_center_id', 'air_cylinders', ['center_id'])

    op.create_table(
        'air_cylinder_checks',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('cylinder_id', sa.Integer(), sa.ForeignKey('air_cylinders.id', ondelete='CASCADE'), nullable=False),
        sa.Column('pressure_percent', sa.Integer(), nullable=False),
        sa.Column('checked_at', sa.DateTime(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_air_cylinder_checks_cylinder_id', 'air_cylinder_checks', ['cylinder_id'])

    # ---- Incident-linked consumption ----
    op.create_table(
        'incident_consumption',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('incident_id', sa.Integer(), sa.ForeignKey('incidents.id', ondelete='CASCADE'), nullable=False),
        sa.Column('center_id', sa.Integer(), sa.ForeignKey('app_users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('catalog_item_id', sa.Integer(), sa.ForeignKey('catalog_items.id'), nullable=False),
        sa.Column('quantity_used', sa.Integer(), nullable=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_incident_consumption_incident_id', 'incident_consumption', ['incident_id'])
    op.create_index('ix_incident_consumption_center_id', 'incident_consumption', ['center_id'])
    op.create_index('ix_incident_consumption_catalog_item_id', 'incident_consumption', ['catalog_item_id'])

    # ---- Catalog links on existing equipment + consumption flag on incidents ----
    # SQLite cannot ALTER-ADD a column with a FK constraint, so (like the existing
    # center_id columns) these are plain integers; the FK lives in the ORM model.
    op.add_column('equipment', sa.Column('catalog_item_id', sa.Integer(), nullable=True))
    op.add_column('equipment', sa.Column('size', sa.String(length=50), nullable=True))
    op.create_index('ix_equipment_catalog_item_id', 'equipment', ['catalog_item_id'])

    op.add_column('vehicle_equipment', sa.Column('catalog_item_id', sa.Integer(), nullable=True))
    op.create_index('ix_vehicle_equipment_catalog_item_id', 'vehicle_equipment', ['catalog_item_id'])

    op.add_column('incidents', sa.Column('consumption_reviewed', sa.Boolean(), nullable=False, server_default=sa.text('0')))


def downgrade() -> None:
    op.drop_column('incidents', 'consumption_reviewed')
    op.drop_index('ix_vehicle_equipment_catalog_item_id', table_name='vehicle_equipment')
    op.drop_column('vehicle_equipment', 'catalog_item_id')
    op.drop_index('ix_equipment_catalog_item_id', table_name='equipment')
    op.drop_column('equipment', 'size')
    op.drop_column('equipment', 'catalog_item_id')

    op.drop_index('ix_incident_consumption_catalog_item_id', table_name='incident_consumption')
    op.drop_index('ix_incident_consumption_center_id', table_name='incident_consumption')
    op.drop_index('ix_incident_consumption_incident_id', table_name='incident_consumption')
    op.drop_table('incident_consumption')

    op.drop_index('ix_air_cylinder_checks_cylinder_id', table_name='air_cylinder_checks')
    op.drop_table('air_cylinder_checks')
    op.drop_index('ix_air_cylinders_center_id', table_name='air_cylinders')
    op.drop_table('air_cylinders')

    op.drop_index('ix_consumable_items_catalog_item_id', table_name='consumable_items')
    op.drop_index('ix_consumable_items_center_id', table_name='consumable_items')
    op.drop_table('consumable_items')

    op.drop_index('ix_inventory_equipment_catalog_item_id', table_name='inventory_equipment')
    op.drop_index('ix_inventory_equipment_center_id', table_name='inventory_equipment')
    op.drop_table('inventory_equipment')

    op.drop_index('ix_catalog_items_category', table_name='catalog_items')
    op.drop_table('catalog_items')
