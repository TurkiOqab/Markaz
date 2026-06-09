import { api } from "./client";
import type { PagedResponse } from "../types/models";
import type {
  AirCylinder,
  CatalogItem,
  Consumable,
  IncidentConsumptionItem,
  InventoryCondition,
  InventoryEquipment,
  InventoryLocation,
  InventorySummary,
  ItemCategory,
  PendingIncident,
  PersonalGroup,
  VehicleEqGroup,
} from "../types/inventory";

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  if (entries.length === 0) return "";
  return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
}

// ---------- Catalog (admin-managed) ----------

export function listCatalog(opts: { category?: ItemCategory; active_only?: boolean } = {}) {
  return api.get<PagedResponse<CatalogItem>>(`/api/inventory/catalog${qs(opts)}`);
}
export type CatalogInput = { name: string; category: ItemCategory; unit: string; is_active?: boolean };
export function createCatalog(input: CatalogInput) {
  return api.post<CatalogItem>("/api/inventory/catalog", input);
}
export function updateCatalog(id: number, input: Partial<CatalogInput>) {
  return api.patch<CatalogItem>(`/api/inventory/catalog/${id}`, input);
}
export function deleteCatalog(id: number) {
  return api.del<void>(`/api/inventory/catalog/${id}`);
}

// ---------- Warehouse / scrap equipment ----------

export function listEquipment(opts: { location?: InventoryLocation; center_id?: number } = {}) {
  return api.get<PagedResponse<InventoryEquipment>>(`/api/inventory/equipment${qs(opts)}`);
}
export interface EquipmentInput {
  catalog_item_id: number;
  location: InventoryLocation;
  quantity: number;
  condition: InventoryCondition;
  scrap_reason?: string | null;
  notes?: string | null;
}
export function createEquipment(input: EquipmentInput, centerId?: number) {
  return api.post<InventoryEquipment>(`/api/inventory/equipment${qs({ center_id: centerId })}`, input);
}
export function updateEquipment(id: number, input: Partial<EquipmentInput>) {
  return api.patch<InventoryEquipment>(`/api/inventory/equipment/${id}`, input);
}
export function deleteEquipment(id: number) {
  return api.del<void>(`/api/inventory/equipment/${id}`);
}

// ---------- Consumables ----------

export function listConsumables(centerId?: number) {
  return api.get<PagedResponse<Consumable>>(`/api/inventory/consumables${qs({ center_id: centerId })}`);
}
export interface ConsumableInput {
  catalog_item_id: number;
  quantity: number;
  min_threshold: number;
  notes?: string | null;
}
export function createConsumable(input: ConsumableInput, centerId?: number) {
  return api.post<Consumable>(`/api/inventory/consumables${qs({ center_id: centerId })}`, input);
}
export function updateConsumable(id: number, input: Partial<ConsumableInput>) {
  return api.patch<Consumable>(`/api/inventory/consumables/${id}`, input);
}
export function deleteConsumable(id: number) {
  return api.del<void>(`/api/inventory/consumables/${id}`);
}

// ---------- Air cylinders ----------

export function listCylinders(centerId?: number) {
  return api.get<PagedResponse<AirCylinder>>(`/api/inventory/cylinders${qs({ center_id: centerId })}`);
}
export interface CylinderInput {
  identifier: string;
  pressure_bar: number;
  vehicle_id?: number | null;
  notes?: string | null;
}
export function createCylinder(input: CylinderInput, centerId?: number) {
  return api.post<AirCylinder>(`/api/inventory/cylinders${qs({ center_id: centerId })}`, input);
}
export function updateCylinder(id: number, input: Partial<CylinderInput>) {
  return api.patch<AirCylinder>(`/api/inventory/cylinders/${id}`, input);
}
export function deleteCylinder(id: number) {
  return api.del<void>(`/api/inventory/cylinders/${id}`);
}
export function weeklyCheck(readings: Array<{ cylinder_id: number; pressure_bar: number }>) {
  return api.post<PagedResponse<AirCylinder>>("/api/inventory/cylinders/weekly-check", { readings });
}

// ---------- Aggregated views ----------

export function fetchPersonal(centerId?: number) {
  return api.get<PagedResponse<PersonalGroup>>(`/api/inventory/personal${qs({ center_id: centerId })}`);
}
export function fetchVehicleEquipment(centerId?: number) {
  return api.get<PagedResponse<VehicleEqGroup>>(`/api/inventory/vehicles${qs({ center_id: centerId })}`);
}
export function fetchSummary(centerId?: number) {
  return api.get<InventorySummary>(`/api/inventory/summary${qs({ center_id: centerId })}`);
}

// ---------- Catalog-based gear on vehicles / personnel (existing endpoints) ----------

export function addVehicleGear(
  vehicleId: number,
  input: { catalog_item_id: number; quantity: number; condition: string },
) {
  return api.post(`/api/vehicles/${vehicleId}/equipment`, input);
}
export function updateVehicleGear(
  vehicleId: number,
  equipmentId: number,
  input: { quantity?: number; condition?: string },
) {
  return api.patch(`/api/vehicles/${vehicleId}/equipment/${equipmentId}`, input);
}
export function deleteVehicleGear(vehicleId: number, equipmentId: number) {
  return api.del<void>(`/api/vehicles/${vehicleId}/equipment/${equipmentId}`);
}

export function addPersonalGear(
  employeeId: number,
  input: { catalog_item_id: number; size?: string | null; condition: string; assigned_date: string },
) {
  return api.post(`/api/employees/${employeeId}/equipment`, input);
}
export function updatePersonalGear(
  employeeId: number,
  equipmentId: number,
  input: { size?: string | null; condition?: string },
) {
  return api.patch(`/api/employees/${employeeId}/equipment/${equipmentId}`, input);
}
export function deletePersonalGear(employeeId: number, equipmentId: number) {
  return api.del<void>(`/api/employees/${employeeId}/equipment/${equipmentId}`);
}

// ---------- Incident-linked consumption ----------

export function pendingConsumption(centerId?: number) {
  return api.get<PagedResponse<PendingIncident>>(
    `/api/inventory/consumption/pending${qs({ center_id: centerId })}`,
  );
}
export function listIncidentConsumption(incidentId: number) {
  return api.get<{ reviewed: boolean; items: IncidentConsumptionItem[] }>(
    `/api/inventory/incidents/${incidentId}/consumption`,
  );
}
export function recordConsumption(
  incidentId: number,
  payload: { items: Array<{ catalog_item_id: number; quantity_used: number }>; notes?: string | null },
) {
  return api.post(`/api/inventory/incidents/${incidentId}/consumption`, payload);
}
