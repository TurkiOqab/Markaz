import { api } from "./client";
import type {
  Leave,
  LeavePriorityRow,
  LeaveSummary,
  LeaveType,
  SickReturnRow,
} from "../types/models";

export interface LeaveCreateInput {
  type: LeaveType;
  start_date: string;
  end_date: string;
  reason?: string | null;
  return_team_id?: number | null;
}

export interface LeaveUpdateInput {
  type?: LeaveType;
  start_date?: string;
  end_date?: string;
  reason?: string | null;
  return_team_id?: number | null;
}

export interface EmployeeLeavesResponse {
  items: Leave[];
  total: number;
  summary: LeaveSummary;
}

export function listEmployeeLeaves(employeeId: number) {
  return api.get<EmployeeLeavesResponse>(
    `/api/employees/${employeeId}/leaves`,
  );
}

export function createLeave(employeeId: number, input: LeaveCreateInput) {
  return api.post<Leave>(`/api/employees/${employeeId}/leaves`, input);
}

export function updateLeave(
  employeeId: number,
  leaveId: number,
  input: LeaveUpdateInput,
) {
  return api.patch<Leave>(
    `/api/employees/${employeeId}/leaves/${leaveId}`,
    input,
  );
}

export function deleteLeave(employeeId: number, leaveId: number) {
  return api.del<void>(`/api/employees/${employeeId}/leaves/${leaveId}`);
}

export function uploadLeaveReport(
  employeeId: number,
  leaveId: number,
  file: File,
) {
  const fd = new FormData();
  fd.append("file", file);
  return api.post<Leave>(
    `/api/employees/${employeeId}/leaves/${leaveId}/report`,
    fd,
  );
}

export function deleteLeaveReport(employeeId: number, leaveId: number) {
  return api.del<void>(
    `/api/employees/${employeeId}/leaves/${leaveId}/report`,
  );
}

export interface PriorityFilters {
  team_id?: number;
  shift?: string;
  q?: string;
}

export function listLeavePriority(filters: PriorityFilters = {}) {
  const params = new URLSearchParams();
  if (filters.team_id != null) params.set("team_id", String(filters.team_id));
  if (filters.shift) params.set("shift", filters.shift);
  if (filters.q) params.set("q", filters.q);
  const qs = params.toString();
  return api.get<{ items: LeavePriorityRow[]; total: number }>(
    `/api/leaves/priority${qs ? `?${qs}` : ""}`,
  );
}

export function listActiveLeaves() {
  return api.get<{ items: Leave[]; total: number }>(`/api/leaves/active`);
}

export function listSickReturnsToday() {
  return api.get<{ items: SickReturnRow[]; total: number }>(
    `/api/leaves/returns-today`,
  );
}

export const LEAVES_CHANGED_EVENT = "markaz:leaves-changed";

export function notifyLeavesChanged() {
  window.dispatchEvent(new Event(LEAVES_CHANGED_EVENT));
}
