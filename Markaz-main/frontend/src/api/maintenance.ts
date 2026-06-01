import { api } from "./client";
import type { PagedResponse } from "../types/models";
import type {
  BreakdownState,
  MaintenanceRecord,
  MaintenanceSummary,
  MaintenanceTarget,
  RepairLocation,
} from "../types/maintenance";

function qs(params: Record<string, string | number | boolean | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  if (entries.length === 0) return "";
  return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
}

export function listMaintenance(
  opts: { target_type?: MaintenanceTarget; active_only?: boolean; center_id?: number } = {},
) {
  return api.get<PagedResponse<MaintenanceRecord>>(`/api/maintenance${qs(opts)}`);
}

export function fetchMaintenanceSummary(centerId?: number) {
  return api.get<MaintenanceSummary>(`/api/maintenance/summary${qs({ center_id: centerId })}`);
}

export interface MaintenanceCreateInput {
  target_type: MaintenanceTarget;
  vehicle_id?: number | null;
  equipment_id?: number | null;
  item_label?: string | null;
  fault_type: string;
  status?: BreakdownState;
  location?: RepairLocation;
  entered_at?: string | null;
  notes?: string | null;
}

export function createMaintenance(input: MaintenanceCreateInput, centerId?: number) {
  return api.post<MaintenanceRecord>(`/api/maintenance${qs({ center_id: centerId })}`, input);
}

export interface MaintenanceUpdateInput {
  fault_type?: string;
  status?: BreakdownState;
  location?: RepairLocation;
  entered_at?: string;
  item_label?: string;
  notes?: string | null;
}

export function updateMaintenance(id: number, input: MaintenanceUpdateInput) {
  return api.patch<MaintenanceRecord>(`/api/maintenance/${id}`, input);
}

export function deleteMaintenance(id: number) {
  return api.del<void>(`/api/maintenance/${id}`);
}
