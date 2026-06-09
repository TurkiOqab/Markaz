// Shape mirrors the backend Pydantic `*Out` schemas.

export interface Team {
  id: number;
  name: string;
  description: string | null;
}

export type MaritalStatus = "أعزب" | "متزوج" | "مطلق" | "أرمل";
// New two-value fitness scale offered in the UI; the old four-level labels are
// kept so existing employee rows still typecheck.
export type PhysicalAbility =
  | "لائق"
  | "غير لائق"
  | "ممتاز"
  | "جيد جداً"
  | "جيد"
  | "مقبول";
export type Shift = "صباحية" | "مسائية" | "ليلية";
export type EquipmentCondition = "ممتاز" | "جيد" | "متوسط" | "تالف";

export interface Certification {
  id: number;
  name: string;
  issuing_authority: string;
  issue_date: string;
  expiry_date: string | null;
}

export interface Equipment {
  id: number;
  item_name: string;
  serial_number: string | null;
  assigned_date: string;
  condition: EquipmentCondition;
}

export interface MonthlyRating {
  id: number;
  year: number;
  month: number;
  specialty_score: number;
  discipline_score: number;
  fitness_score: number;
  appearance_score: number;
  total: number;
  notes: string | null;
}

export interface EmployeeSummary {
  id: number;
  name: string;
  rank: string;
  specialty: string;
  national_id: string;
  photo_path: string | null;
  team_id: number;
  shift: Shift;
  rating_score: number | null;
  certifications_count: number;
  certification_names: string[];
  proxy_balance: number;
}

export interface Employee {
  id: number;
  name: string;
  rank: string;
  specialty: string;
  date_of_birth: string;
  marital_status: MaritalStatus;
  physical_ability: PhysicalAbility;
  national_id: string;
  photo_path: string | null;
  phone: string;
  email: string | null;
  team_id: number;
  shift: Shift;
  created_at: string;
  updated_at: string;
  certifications: Certification[];
  equipment: Equipment[];
  monthly_ratings: MonthlyRating[];
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// ---------- Vehicles ----------

export type VehicleType =
  | "كوماندر(مزدوجة)"
  | "بروبلين"
  | "ونش"
  | "عربة الانارة"
  | "جيب التدخل السريع"
  | "اسعاف"
  | "شاص الاطفاء في المواقع الجبلية"
  | "صهريج"
  | "سيارة الأنذار"
  | "قارب"
  | "سيارة السلالم"
  | "عربة الشيول"
  // Legacy values — kept so existing DB rows still typecheck; not offered in the UI dropdown.
  | "إطفاء"
  | "إسعاف"
  | "سلم"
  | "قيادة"
  | "إنقاذ"
  // Design categories surfaced by the new «إضافة مركبة» form (5 cards):
  // إطفاء/إنقاذ/إسعاف are reused above; جيب/خزان are new.
  | "جيب"
  | "خزان";
export type VehicleStatus = "في الخدمة" | "خارج الخدمة" | "صيانة";
export type VehicleLine = "الأول" | "الثاني";
export type MaintenanceStatus = "مكتمل" | "قيد التنفيذ" | "مجدول" | "ملغي";
export type InspectionResult = "ناجح" | "يحتاج صيانة" | "غير صالح";

export interface VehicleMaintenance {
  id: number;
  date: string;
  description: string;
  cost: number;
  contractor: string;
  status: MaintenanceStatus;
  // Optional metadata surfaced by the redesigned modal.
  title: string | null;
  maintenance_type: string | null;
}

export interface VehicleOnboardEquipment {
  id: number;
  item_name: string;
  catalog_item_id: number | null;
  quantity: number;
  condition: EquipmentCondition;
}

export interface VehicleInspection {
  id: number;
  inspection_date: string;
  inspector_name: string;
  result: InspectionResult;
  notes: string | null;
  // Optional metadata surfaced by the redesigned modal.
  title: string | null;
  items_total: number | null;
  items_passed: number | null;
}

export interface VehicleSummary {
  id: number;
  type: VehicleType;
  plate_number: string;
  status: VehicleStatus;
  line: VehicleLine;
  yard_x: number | null;
  yard_y: number | null;
  driver_id: number | null;
  driver_name: string | null;
  photo_path: string | null;
  equipment_count: number;
  open_maintenance_count: number;
  last_inspection_date: string | null;
  last_inspection_result: InspectionResult | null;
}

export interface Vehicle {
  id: number;
  type: VehicleType;
  plate_number: string;
  status: VehicleStatus;
  line: VehicleLine;
  driver_id: number | null;
  photo_path: string | null;
  // Extra registration metadata (all optional, set via the «إضافة مركبة» form).
  vehicle_number: string | null;
  manufacturer: string | null;
  model: string | null;
  year: number | null;
  vin: string | null;
  capacity: string | null;
  mileage: number | null;
  created_at: string;
  updated_at: string;
  maintenance: VehicleMaintenance[];
  equipment: VehicleOnboardEquipment[];
  inspections: VehicleInspection[];
}

// ---------- Building ----------

export type RoomType = "غرفة نوم" | "مكتب" | "قاعة تدريس" | "مرفق";
export type RoomStatus = "جاهزة" | "صيانة";

export interface Building {
  id: number;
  name: string;
  address: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: number;
  type: RoomType;
  name: string;
  capacity: number;
  status: RoomStatus;
  notes: string | null;
}

export interface InventoryItem {
  id: number;
  item_name: string;
  category: string;
  quantity: number;
  location: string;
  min_threshold: number;
  notes: string | null;
}

export interface BuildingMaintenance {
  id: number;
  date: string;
  description: string;
  cost: number;
  contractor: string;
  status: MaintenanceStatus;
}

export interface BuildingReport {
  id: number;
  date: string;
  title: string;
  summary: string;
  file_path: string | null;
}

// ---------- Incidents ----------

export type IncidentType = "إطفاء" | "إنقاذ" | "إسعاف";
export type IncidentSeverity = "بسيط" | "متوسط" | "خطير" | "كارثي";

export interface IncidentTeamRow {
  team_type: string;
  name_code: string;
  departure_time: string;
  arrival_time: string;
  return_time: string;
}

// الخسائر (القسم 4): سجلّ مصاب/متوفى لكل شخص + وصف الخسائر المادية.
export interface InjuryRow {
  name: string;
  nationality: string;
  age: string;
  gender: string;
  injury_type: string;
  hospital: string;
  notes: string;
}

export interface DeathRow {
  name: string;
  nationality: string;
  age: string;
  gender: string;
  cause: string;
  notes: string;
}

export interface IncidentDetails {
  // Section 1
  receiving_entity?: string;
  report_date?: string;
  report_time?: string;
  classification_main?: string;
  classification_sub?: string;
  reporter_nationality?: string;
  reporter_age?: string;
  reporter_id?: string;
  reporter_workplace?: string;
  contact_method?: string;
  contact_phone?: string;
  // Section 2
  place_category?: string;
  place_subtype?: string;
  location_region?: string;
  location_city?: string;
  location_governorate?: string;
  location_center?: string;
  location_district?: string;
  location_main_street?: string;
  weather_conditions?: string[];
  weather_other?: string;
  site_info?: string[];
  site_info_other?: string;
  license_status?: string;
  license_number?: string;
  license_date?: string;
  // Section 3
  dispatched_teams?: IncidentTeamRow[];
  support_teams?: IncidentTeamRow[];
  participating_agencies?: string[];
  agencies_other?: string;
  operation_summary?: string;
  probable_causes?: string[];
  probable_causes_other?: string;
  // Section 4 (الخسائر المالية والبشرية)
  injuries?: InjuryRow[];
  deaths?: DeathRow[];
  material_losses?: string;              // المبلغ التقديري (Stepper)
  // Reporter metadata (set by the د reports route when a report originates from د).
  // The إنجاز/واجب completion UI uses these to know Section 1 was already filled.
  reported_by_role?: string;             // "daal" when registered by د
  reported_by_user_id?: number;
  routed_to_role?: string;               // "injaz" | "wajib"
  team?: string;                         // auto-resolved from today's takmeel
  movement_time?: string;                // د-specific field times (HH:MM)
  arrival_time?: string;
  return_time?: string;
}

export type IncidentStatus = "مكتمل" | "غير مكتمل";

export interface Incident {
  id: number;
  center_id?: number | null;
  occurred_at: string;
  type: IncidentType;
  severity?: IncidentSeverity;
  location: string;
  description: string;
  response_minutes: number | null;
  duration_minutes: number | null;
  personnel_count: number | null;
  vehicles_dispatched: string | null;
  outcome: string | null;
  reporter_name: string | null;
  notes: string | null;
  status: IncidentStatus;
  details: IncidentDetails | null;
  latitude: number | null;
  longitude: number | null;
  approved_by_id?: number | null;
  approved_at?: string | null;
}

// ---------- Incidents summary (home card + ربيع indicator) ----------

export interface IncidentCountRow {
  key: string;
  label: string;
  count: number;
  center_id?: number | null;
}

export interface IncidentTop {
  id: number;
  type: string;
  severity: string;
  location: string;
  center_id: number | null;
  center_label: string | null;
  occurred_at: string;
}

export interface IncidentsSummary {
  last_24h: number;
  needs_followup: number;
  week_total: number;
  prev_week_total: number;
  delta: number;
  delta_pct: number | null;
  avg_response_minutes: number | null;
  by_type: IncidentCountRow[];
  by_center: IncidentCountRow[];
  top: IncidentTop | null;
  scope_centers: number;
}

// ---------- Proxies ----------

export interface Proxy {
  id: number;
  delegator_id: number;
  substitute_id: number;
  delegator_name: string;
  substitute_name: string;
  delegator_team: string | null;
  substitute_team: string | null;
  shift_date: string;
  coverage_date: string | null;
  reason: string | null;
  settled: boolean;
  settled_date: string | null;
  created_at: string | null;
}

export interface ProxyBalance {
  substitute_id: number;
  substitute_name: string;
  team_name: string | null;
  count: number;
}

export interface ProxyBalances {
  items: ProxyBalance[];
  total_pending: number;
  unique_substitutes: number;
}

// ---------- Roll Call (التكميل) ----------

export interface RollCall {
  id: number;
  date: string;
  team: string;
  total_force: number;
  firefighters: number;
  drivers: number;
  divers: number;
  trainers: number;
  on_mission: number;
  absent: number;
  suspended: number;
  catering: number;
  present_count: number;
}

export interface RollCallInput {
  team: string;
  total_force: number;
  firefighters: number;
  drivers: number;
  divers: number;
  trainers: number;
  on_mission: number;
  absent: number;
  suspended: number;
  catering: number;
}

// Full daily takmeel snapshot (stored as an opaque JSON payload server-side).
export type TakmeelStatus = "sent" | "approved";

export interface DailyTakmeel<P = unknown> {
  id: number;
  date: string;
  team: string;
  status: TakmeelStatus;
  payload: P;
}

export interface TakmeelInput<P = unknown> {
  team: string;
  status: TakmeelStatus;
  payload: P;
}

// ---------- Users & roles (admin-managed) ----------

export type UserRole =
  | "injaz"
  | "kashef"
  | "rabea"
  | "sahr"
  | "wajib"
  | "daal"
  | "enad"
  | "ghazy"
  | "tadrib";

/** A center reference (إنجاز/كاشف) with its call sign + center name. */
export interface CenterRef {
  id: number;
  username: string;
  call_sign: string | null;
  center_name: string | null;
}

/** A real, login-capable user created by the admin (system manager). */
export interface AppUser {
  id: number;
  username: string;
  role: UserRole;
  role_label: string;
  number: number | null;
  display_name: string;
  call_sign: string | null;
  center_name: string | null;
  rabea_user_id: number | null;
  rabea_username: string | null;
  center_ids: number[];
  center_usernames: string[];
  centers: CenterRef[];
  // Parallel د linkage — centers may be linked to a د (district director)
  // independent of their ربيع. د sees and registers only for these centers.
  d_user_id: number | null;
  d_username: string | null;
  d_center_ids: number[];
  d_centers: CenterRef[];
}

export interface AppUserCreate {
  role: UserRole;
  number?: number | null;
  display_name: string;
  password: string;
  call_sign?: string | null;
  center_name?: string | null;
  rabea_user_id?: number | null;
  center_ids?: number[];
  d_user_id?: number | null;
  d_center_ids?: number[];
}

export interface AppUserUpdate {
  number?: number | null;
  display_name?: string;
  password?: string;
  call_sign?: string | null;
  center_name?: string | null;
  rabea_user_id?: number | null;
  center_ids?: number[];
  d_user_id?: number | null;
  d_center_ids?: number[];
}

// ---------- د (district director) ----------

export interface WorkHours {
  id: number;
  start_time: string;       // "HH:MM"
  end_time: string;         // "HH:MM"
  updated_at: string;
}

export interface DReport {
  id: number;
  center_id: number;
  center_call_sign: string | null;
  center_name: string | null;
  incident_type: IncidentType;
  district: string | null;
  description: string;
  occurred_at: string;
  report_date: string;
  report_time: string;
  movement_time: string | null;
  arrival_time: string | null;
  return_time: string | null;
  team: string | null;
  routed_to_role: string;       // "injaz" | "wajib"
  routed_to_label: string;
  status: string;               // "غير مكتمل" | "مكتمل"
}

export interface DReportInput {
  // د-specific
  center_id: number;
  movement_time?: string | null;
  arrival_time?: string | null;
  return_time?: string | null;
  // Section 1 — top grid
  incident_type: IncidentType;
  sub_type_code?: string | null;
  receiving_entity?: string | null;
  occurred_at?: string | null;        // ISO datetime
  report_date_hijri?: string | null;
  // Section 1 — location block
  district: string;
  city?: string | null;
  governorate?: string | null;
  location_center?: string | null;
  main_street?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  // Section 1 — reporter info
  reporter_name?: string | null;
  reporter_nationality?: string | null;
  reporter_age?: string | null;
  reporter_id?: string | null;
  reporter_workplace?: string | null;
  contact_method?: string | null;
  contact_phone?: string | null;
  // Section 1 — مضمون البلاغ
  description?: string;
}

export interface DCenter {
  id: number;
  username: string;
  call_sign: string | null;
  center_name: string | null;
  number: number | null;
}

/** The currently logged-in identity (admin or an app user). */
export interface CurrentUser {
  kind: "admin" | "app";
  role: string;
  role_label: string;
  number: number | null;
  username: string;
  display_name: string;
  call_sign?: string | null;
  center_name?: string | null;
}

// ---------- Drills (الزيارات والفرضيات) ----------

export type DrillKind = "زيارة" | "فرضية" | "جولة ميدانية";

export interface PrepStage {
  label: string;
  completed: boolean;
  completed_at: string | null;
}

export interface Drill {
  id: number;
  kind: DrillKind;
  title: string;
  scheduled_at: string;
  completed: boolean;
  completed_at: string | null;
  notes: string | null;
  prep_stages: PrepStage[];
}

export interface DrillCreateInput {
  kind: DrillKind;
  title: string;
  scheduled_at: string;
  notes?: string | null;
  prep_stages?: PrepStage[];
}

// ---------- Intelligence (Layers 2-3-4) ----------

export type PatternDimension = "type" | "district" | "cause";

export interface IntelligenceSettings {
  id: number;
  cluster_threshold_count: number;
  cluster_threshold_days: number;
  pattern_dimensions: PatternDimension[];
  observation_repeat_threshold: number;
  updated_at: string;
}

export interface IntelligenceSettingsUpdate {
  cluster_threshold_count: number;
  cluster_threshold_days: number;
  pattern_dimensions: PatternDimension[];
  observation_repeat_threshold: number;
}

export interface PatternSuggestion {
  id: number;
  incident_type: IncidentType;
  sub_type_code: string | null;
  district: string | null;
  cause: string | null;
  suggestion: string;
  created_at: string;
}

export interface PatternSuggestionInput {
  incident_type: IncidentType;
  sub_type_code?: string | null;
  district?: string | null;
  cause?: string | null;
  suggestion: string;
}

export interface AppliedSuggestion {
  id: number;
  pattern_suggestion_id: number;
  applied_at: string;
  notes: string | null;
  created_at: string;
}

export interface ClusterIncident {
  id: number;
  occurred_at: string;
  description: string;
}

export interface DetectedCluster {
  incident_type: IncidentType;
  district: string | null;
  cause: string | null;
  count: number;
  threshold: number;
  window_days: number;
  first_occurred_at: string;
  last_occurred_at: string;
  incidents: ClusterIncident[];
  suggestion_id: number | null;
  suggestion: string | null;
}

export interface TimeseriesPoint {
  period: string;  // YYYY-MM-DD (Sunday-aligned week start)
  count: number;
}

export interface ImpactReport {
  applied_suggestion_id: number;
  pattern_suggestion_id: number;
  suggestion: string;
  incident_type: IncidentType;
  sub_type_code: string | null;
  district: string | null;
  cause: string | null;
  applied_at: string;
  window_days: number;
  before_count: number;
  after_count: number;
  delta_pct: number | null;
}

// ---------- Simplified rule builder (4 domains) ----------

export type IntelDomain = "incidents" | "readiness" | "inventory" | "training";

export type IntelWindowUnit = "يوم" | "أسبوع" | "شهر";

export type IntelTargetRole =
  | "admin"
  | "injaz"
  | "kashef"
  | "rabea"
  | "sahr"
  | "wajib"
  | "daal"
  | "enad"
  | "ghazy"
  | "tadrib";

export interface IntelRule {
  id: number;
  domain: IntelDomain;
  criterion: string;
  trend: string;
  threshold_value: number;
  threshold_unit: string | null;
  level: string;
  alert_template: string;
  suggestion_template: string;
  active: boolean;
  window_value: number;
  window_unit: IntelWindowUnit;
  target_role: IntelTargetRole;
  created_at: string;
  updated_at: string;
}

export interface IntelRuleInput {
  domain: IntelDomain;
  criterion: string;
  trend: string;
  threshold_value: number;
  threshold_unit?: string | null;
  level: string;
  alert_template: string;
  suggestion_template?: string;
  active?: boolean;
  window_value?: number;
  window_unit?: IntelWindowUnit;
  target_role?: IntelTargetRole;
}

// ---------- Engine-fired alerts ----------

export type IntelAlertStatus = "new" | "applied" | "dismissed";

export interface IntelAlert {
  id: number;
  rule_id: number;
  domain: IntelDomain;
  subject_kind: string;
  subject_id: number | null;
  subject_label: string;
  alert_text: string;
  suggestion_text: string;
  baseline_value: number | null;
  current_value: number | null;
  status: IntelAlertStatus;
  applied_at: string | null;
  applied_notes: string | null;
  created_at: string;
}

export interface IntelAlertImpact {
  alert_id: number;
  rule_id: number;
  domain: IntelDomain;
  subject_label: string;
  alert_text: string;
  suggestion_text: string;
  applied_at: string;
  baseline_value: number | null;
  current_value_now: number | null;
  delta_pct: number | null;
  window_value: number;
  window_unit: IntelWindowUnit;
  data_days_available: number | null;
}

// ---------- Indicators (user-built measurements) ----------

export type IndicatorKind = "simple" | "composite";
export type IndicatorColor = "green" | "amber" | "red";
export type IndicatorAggregation = "avg" | "sum" | "min" | "max";
export type IndicatorPlacement = "kpi" | "comparison";

export interface IndicatorSource {
  source: string;
  weight: number;
}

export interface IntelIndicator {
  id: number;
  domain: IntelDomain;
  name: string;
  metric_key: string;
  aggregation: IndicatorAggregation;
  kind: IndicatorKind;
  sources: IndicatorSource[];
  unit: string | null;
  higher_is_better: boolean;
  green_min: number;
  amber_min: number;
  level: string;
  target_role: IntelTargetRole;
  placement: IndicatorPlacement;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface IntelIndicatorInput {
  domain: IntelDomain;
  name: string;
  metric_key?: string;
  aggregation: IndicatorAggregation;
  kind: IndicatorKind;
  sources: IndicatorSource[];
  unit?: string | null;
  higher_is_better: boolean;
  green_min: number;
  amber_min: number;
  level: string;
  target_role?: IntelTargetRole;
  placement?: IndicatorPlacement;
  active?: boolean;
}

export interface IndicatorSourceValue {
  source: string;
  weight: number;
  value: number | null;
  available: boolean;
}

export interface IndicatorSubjectValue {
  subject_id: number | null;
  subject_label: string;
  value: number | null;
  color: IndicatorColor | null;
}

export interface IndicatorValue {
  indicator_id: number;
  name: string;
  kind: IndicatorKind;
  aggregation: IndicatorAggregation;
  placement: IndicatorPlacement;
  unit: string | null;
  level: string;
  value: number | null;
  color: IndicatorColor | null;
  sources: IndicatorSourceValue[];
  subjects: IndicatorSubjectValue[];
  missing_sources: string[];
}


// ---------- Leaves (الإجازات) ----------

export type LeaveType =
  | "اعتيادية"
  | "مرضية"
  | "عرضية"
  | "أبوة"
  | "وفاة";

export interface Leave {
  id: number;
  employee_id: number;
  employee_name: string | null;
  type: LeaveType;
  start_date: string;
  end_date: string;
  days: number;
  reason: string | null;
  return_team_id: number | null;
  return_team_name: string | null;
  original_team_id: number | null;
  original_team_name: string | null;
  report_path: string | null;
}

export interface LeaveSummary {
  annual_quota: number;
  annual_used: number;
  annual_remaining: number;
  last_annual_leave: {
    id: number;
    start_date: string;
    end_date: string;
    days: number;
  } | null;
  sick_days_this_year: number;
  total_leaves_this_year: number;
}

export interface LeavePriorityRow {
  employee_id: number;
  name: string;
  rank: string;
  team_id: number | null;
  team_name: string | null;
  shift: string | null;
  last_annual_leave_date: string | null;
  days_since_last_leave: number | null;
  annual_used: number;
  annual_remaining: number;
}

export interface SickReturnRow {
  leave_id: number;
  employee_id: number;
  employee_name: string;
  end_date: string;
  return_date: string;
  original_team_id: number | null;
  original_team_name: string | null;
  return_team_id: number | null;
  return_team_name: string | null;
  suggested_return_team_id: number | null;
  suggested_return_team_name: string | null;
}
