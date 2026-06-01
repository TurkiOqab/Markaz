// د (district director) — initial-report registration + list-my-centers'.
import { api } from "./client";
import type { DCenter, DReport, DReportInput } from "../types/models";

export function listDReports(opts: { center_id?: number; days?: number } = {}) {
  const entries = Object.entries(opts).filter(([, v]) => v !== undefined);
  const qs = entries.length
    ? "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")
    : "";
  return api.get<DReport[]>(`/api/d/reports${qs}`);
}

export function createDReport(input: DReportInput) {
  return api.post<DReport>("/api/d/reports", input);
}

export function listDCenters() {
  return api.get<DCenter[]>("/api/d/centers");
}
