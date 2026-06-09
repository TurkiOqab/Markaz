// Types for the comprehensive inventory system (إنجاز).

export type ItemCategory = "معدة" | "مادة استهلاكية" | "معدة شخصية" | "أسطوانة هواء";
export type InventoryCondition = "جاهزة" | "تحتاج فحص" | "معطّلة";
export type InventoryLocation = "المستودع" | "رجيع";

export interface CatalogItem {
  id: number;
  name: string;
  category: ItemCategory;
  unit: string;
  is_active: boolean;
}

export interface InventoryEquipment {
  id: number;
  catalog_item_id: number;
  location: InventoryLocation;
  quantity: number;
  condition: InventoryCondition;
  scrap_reason: string | null;
  notes: string | null;
  item_name: string;
  unit: string;
}

export interface Consumable {
  id: number;
  catalog_item_id: number;
  quantity: number;
  min_threshold: number;
  notes: string | null;
  item_name: string;
  unit: string;
}

export interface AirCylinder {
  id: number;
  identifier: string;
  pressure_bar: number;
  vehicle_id: number | null;
  last_checked_at: string | null;
  notes: string | null;
}

export interface PersonalHolder {
  equipment_id: number;
  employee_id: number;
  employee_name: string;
  condition: string;
  size: string | null;
  serial_number: string | null;
}

export interface PersonalGroup {
  key: string;
  catalog_item_id: number | null;
  item_name: string;
  unit: string;
  total_quantity: number;
  holders: PersonalHolder[];
}

export interface VehicleEqItem {
  id: number;
  item_name: string;
  catalog_item_id: number | null;
  quantity: number;
  condition: string;
}

export interface VehicleCylinder {
  id: number;
  identifier: string;
  pressure_bar: number;
}

export interface VehicleEqGroup {
  id: number;
  type: string;
  plate_number: string;
  status: string;
  equipment: VehicleEqItem[];
  cylinders: VehicleCylinder[];
}

export interface InventorySummary {
  warehouse: { items: number; quantity: number };
  scrap: { items: number; quantity: number };
  vehicles: { equipment_items: number };
  personal: { items: number };
  consumables: { items: number; low: number };
  cylinders: { count: number; low: number };
  consumption_pending: number;
}

export interface PendingIncident {
  id: number;
  type: string;
  severity: string;
  location: string;
  occurred_at: string;
}

export interface IncidentConsumptionItem {
  id: number;
  incident_id: number;
  catalog_item_id: number;
  quantity_used: number;
  notes: string | null;
  item_name: string;
  unit: string;
}
