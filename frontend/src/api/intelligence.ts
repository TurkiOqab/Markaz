// Intelligence dashboard client. All settings/patterns/applied data come from
// the database — UI changes immediately drive detector behavior.
import { api } from "./client";
import type {
  AppliedSuggestion,
  DetectedCluster,
  ImpactReport,
  IncidentType,
  IndicatorValue,
  IntelAlert,
  IntelAlertImpact,
  IntelAlertStatus,
  IntelDomain,
  IntelIndicator,
  IntelIndicatorInput,
  IntelRule,
  IntelRuleInput,
  IntelWindowUnit,
  IntelligenceSettings,
  IntelligenceSettingsUpdate,
  PatternSuggestion,
  PatternSuggestionInput,
  TimeseriesPoint,
} from "../types/models";

export function getIntelligenceSettings() {
  return api.get<IntelligenceSettings>("/api/intel/settings");
}

export function updateIntelligenceSettings(input: IntelligenceSettingsUpdate) {
  return api.put<IntelligenceSettings>("/api/intel/settings", input);
}

export function listPatternSuggestions() {
  return api.get<PatternSuggestion[]>("/api/intel/pattern-suggestions");
}

export function createPatternSuggestion(input: PatternSuggestionInput) {
  return api.post<PatternSuggestion>("/api/intel/pattern-suggestions", input);
}

export function updatePatternSuggestion(id: number, input: Partial<PatternSuggestionInput>) {
  return api.patch<PatternSuggestion>(`/api/intel/pattern-suggestions/${id}`, input);
}

export function deletePatternSuggestion(id: number) {
  return api.del<void>(`/api/intel/pattern-suggestions/${id}`);
}

export function listAppliedSuggestions() {
  return api.get<AppliedSuggestion[]>("/api/intel/applied-suggestions");
}

export function applySuggestion(input: { pattern_suggestion_id: number; applied_at: string; notes?: string | null }) {
  return api.post<AppliedSuggestion>("/api/intel/applied-suggestions", input);
}

export function deleteAppliedSuggestion(id: number) {
  return api.del<void>(`/api/intel/applied-suggestions/${id}`);
}

export function detectClusters() {
  return api.get<DetectedCluster[]>("/api/intel/clusters");
}

export function fetchImpact() {
  return api.get<ImpactReport[]>("/api/intel/impact");
}

// Weekly trend for a pattern — pass `pattern_suggestion_id` OR raw dims.
export interface TimeseriesQuery {
  pattern_suggestion_id?: number;
  incident_type?: IncidentType;
  district?: string;
  cause?: string;
  sub_type_code?: string;
  days?: number;
}

export function fetchTimeseries(q: TimeseriesQuery) {
  const entries = Object.entries(q).filter(([, v]) => v !== undefined && v !== "");
  const qs = entries.length
    ? "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&")
    : "";
  return api.get<TimeseriesPoint[]>(`/api/intel/timeseries${qs}`);
}

// ─────────────────────────── Simplified rules (4 domains) ───────────────────────────

export function listIntelRules(domain?: IntelDomain) {
  const qs = domain ? `?domain=${encodeURIComponent(domain)}` : "";
  return api.get<IntelRule[]>(`/api/intel/rules${qs}`);
}

export function createIntelRule(input: IntelRuleInput) {
  return api.post<IntelRule>("/api/intel/rules", input);
}

export function updateIntelRule(id: number, input: Partial<IntelRuleInput>) {
  return api.patch<IntelRule>(`/api/intel/rules/${id}`, input);
}

export function deleteIntelRule(id: number) {
  return api.del<void>(`/api/intel/rules/${id}`);
}

// ─────────────────────────── Engine-fired alerts (4 domains) ───────────────────────────

export function listIntelAlerts(opts: { domain?: IntelDomain; alert_status?: IntelAlertStatus } = {}) {
  const qs = Object.entries(opts)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return api.get<IntelAlert[]>(`/api/intel/alerts${qs ? `?${qs}` : ""}`);
}

export function applyIntelAlert(id: number, notes?: string | null) {
  return api.post<IntelAlert>(`/api/intel/alerts/${id}/apply`, { notes: notes ?? null });
}

export function dismissIntelAlert(id: number) {
  return api.del<void>(`/api/intel/alerts/${id}`);
}

export function listAlertImpact(
  opts: { domain?: IntelDomain; window_value?: number; window_unit?: IntelWindowUnit } = {},
) {
  const qs = Object.entries(opts)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return api.get<IntelAlertImpact[]>(`/api/intel/alerts/impact${qs ? `?${qs}` : ""}`);
}

// ─────────────────────────── Indicators (4 domains) ───────────────────────────

export function listIntelIndicators(domain?: IntelDomain) {
  const qs = domain ? `?domain=${encodeURIComponent(domain)}` : "";
  return api.get<IntelIndicator[]>(`/api/intel/indicators${qs}`);
}

export function createIntelIndicator(input: IntelIndicatorInput) {
  return api.post<IntelIndicator>("/api/intel/indicators", input);
}

export function updateIntelIndicator(id: number, input: Partial<IntelIndicatorInput>) {
  return api.patch<IntelIndicator>(`/api/intel/indicators/${id}`, input);
}

export function deleteIntelIndicator(id: number) {
  return api.del<void>(`/api/intel/indicators/${id}`);
}

/** Compute an unsaved indicator over the admin's global scope (builder preview). */
export function previewIntelIndicator(input: IntelIndicatorInput) {
  return api.post<IndicatorValue>("/api/intel/indicators/preview", input);
}

/** Compute one saved indicator for the caller's scope. */
export function getIndicatorValue(id: number) {
  return api.get<IndicatorValue>(`/api/intel/indicators/${id}/value`);
}

/** Active indicators the caller should see, each with its live number. */
export function listLiveIndicators(domain?: IntelDomain) {
  const qs = domain ? `?domain=${encodeURIComponent(domain)}` : "";
  return api.get<IndicatorValue[]>(`/api/intel/indicators/live${qs}`);
}
