// Work-hours singleton (drives auto-routing of new d reports).
import { api } from "./client";
import type { WorkHours } from "../types/models";

export function getWorkHours() {
  return api.get<WorkHours>("/api/work-hours");
}

export function updateWorkHours(input: { start_time: string; end_time: string }) {
  return api.put<WorkHours>("/api/work-hours", input);
}
