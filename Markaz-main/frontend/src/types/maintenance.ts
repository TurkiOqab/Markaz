// Types for the emergency maintenance system (الصيانة الطارئة).

export type MaintenanceTarget = "vehicle" | "equipment" | "building";
export type BreakdownState = "عطلانة بالمقر" | "في الصيانة" | "جاهزة";
export type RepairLocation = "داخلي" | "خارجي";

export interface MaintenanceRecord {
  id: number;
  target_type: MaintenanceTarget;
  vehicle_id: number | null;
  equipment_id: number | null;
  item_label: string;
  fault_type: string;
  status: BreakdownState;
  location: RepairLocation;
  entered_at: string;
  resolved_at: string | null;
  notes: string | null;
  days_since: number;
}

export interface MaintenanceTypeCount {
  broken_hq: number;
  in_repair: number;
  total: number;
}

export interface MaintenanceSummary extends MaintenanceTypeCount {
  by_type: Record<MaintenanceTarget, MaintenanceTypeCount>;
}
