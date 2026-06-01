import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  Cog,
  GraduationCap,
  Home,
  Medal,
  Timer,
  Truck,
  Sparkles,
  Gauge,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  IntelDomain,
  IntelTargetRole,
  IntelWindowUnit,
} from "../../../types/models";

// ─────────────────────────────────────────────────────────────
// Three-level navigation: Role → Domain → Build type.
// Level 1 catalog of the roles the admin can configure intelligence FOR.
// `buildTypes` adapts the builder to each role's nature (e.g. د = indicators
// only — its job is data entry, not alert rules).
// ─────────────────────────────────────────────────────────────

export type IntelBuildType = "rules" | "indicators";

export interface IntelRoleConfig {
  key: IntelTargetRole;
  label: string;
  scope: string; // short descriptor under the role name
  icon: LucideIcon;
  buildTypes: readonly IntelBuildType[];
}

export const INTEL_ROLES: readonly IntelRoleConfig[] = [
  { key: "injaz", label: "إنجاز", scope: "المركز", icon: Home, buildTypes: ["rules", "indicators"] },
  { key: "rabea", label: "ربيع", scope: "الشعبة", icon: BarChart3, buildTypes: ["rules", "indicators"] },
  { key: "enad", label: "عناد", scope: "العمليات", icon: Cog, buildTypes: ["rules", "indicators"] },
  { key: "ghazy", label: "غازي", scope: "المنطقة", icon: Medal, buildTypes: ["rules", "indicators"] },
  { key: "tadrib", label: "التدريب", scope: "الأداء", icon: GraduationCap, buildTypes: ["rules", "indicators"] },
  // د دوره إدخال البلاغات — لا قواعد تنبيه، مؤشرات فقط.
  { key: "daal", label: "د", scope: "البلاغات", icon: Bell, buildTypes: ["indicators"] },
  // واجب: تنبيهات لحظية (قواعد) + مؤشرات بسيطة.
  { key: "wajib", label: "واجب", scope: "المناوبة", icon: Timer, buildTypes: ["rules", "indicators"] },
];

export function roleConfig(r: IntelTargetRole): IntelRoleConfig | undefined {
  return INTEL_ROLES.find((x) => x.key === r);
}

export const BUILD_TYPE_META: Record<
  IntelBuildType,
  { label: string; desc: string; icon: LucideIcon }
> = {
  rules: {
    label: "الجمل الشرطية (القواعد + الأثر)",
    desc: "إذا حدث X → نبّه واقترح، مع قياس الأثر",
    icon: Sparkles,
  },
  indicators: {
    label: "المؤشرات",
    desc: "مصادر + أوزان + عتبات → رقم ولون",
    icon: Gauge,
  },
};

/** All roles a rule can target. The /alerts endpoint filters by these. */
export const ROLE_OPTIONS: ReadonlyArray<{ value: IntelTargetRole; label: string }> = [
  { value: "admin", label: "مدير النظام (الأدمن)" },
  { value: "injaz", label: "إنجاز" },
  { value: "kashef", label: "كاشف" },
  { value: "rabea", label: "ربيع" },
  { value: "sahr", label: "سهر" },
  { value: "wajib", label: "واجب" },
  { value: "daal", label: "د" },
  { value: "enad", label: "عناد" },
  { value: "ghazy", label: "غازي" },
  { value: "tadrib", label: "تدريب" },
];

export function roleLabel(r: IntelTargetRole): string {
  return ROLE_OPTIONS.find((o) => o.value === r)?.label ?? r;
}

/** Observation-window unit options surfaced in the rule builder dropdown. */
export const WINDOW_UNITS: readonly IntelWindowUnit[] = ["يوم", "أسبوع", "شهر"];

/** Common window presets the impact-view selector exposes. */
export const IMPACT_WINDOW_PRESETS: ReadonlyArray<{
  value: number;
  unit: IntelWindowUnit;
  label: string;
}> = [
  { value: 7, unit: "يوم", label: "7 يوم — قصير المدى" },
  { value: 30, unit: "يوم", label: "30 يوم — متوسط (افتراضي)" },
  { value: 90, unit: "يوم", label: "90 يوم — مستدام" },
];

/**
 * Per-domain configuration for the simplified rule builder.
 *
 * NO BURIED VALUES PRINCIPLE:
 * - These option lists are the *catalog* shown in the dropdowns. Each user-
 *   created rule stores its own criterion/trend/level as text on the row in
 *   `intel_rules`, so a rule keeps working even if a label here changes.
 * - The catalog is extensible by editing this file (developer-level). The user
 *   then picks any of the available criteria; nothing about an individual rule
 *   is hardcoded in the detector.
 */

/** A measurement source the indicator builder can weight. `available` is false
 * when there's no backend extractor yet — the source still appears in the
 * catalog (no buried values) but is flagged «بانتظار الربط». */
export interface IndicatorSourceOption {
  value: string;
  label: string;
  available: boolean;
}

/** Scope levels an indicator measures/displays at. */
export const INDICATOR_LEVELS: readonly string[] = ["مركز", "شعبة", "منطقة"];

/** How the same metric rolls up the hierarchy (center → rabea → region). */
export const AGGREGATION_OPTIONS: ReadonlyArray<{
  value: "avg" | "sum" | "min" | "max";
  label: string;
  hint: string;
}> = [
  { value: "avg", label: "متوسط", hint: "للنِسب (الجاهزية، التقييم)" },
  { value: "sum", label: "مجموع", hint: "للأعداد (البلاغات)" },
  { value: "min", label: "أدنى", hint: "أضعف حلقة" },
  { value: "max", label: "أعلى", hint: "أعلى قيمة" },
];

/** Where on the target dashboard the indicator renders. */
export const PLACEMENT_OPTIONS: ReadonlyArray<{
  value: "kpi" | "comparison";
  label: string;
  hint: string;
}> = [
  { value: "kpi", label: "المؤشرات الرئيسية", hint: "بطاقة رقم + لون في لوحة المؤشرات" },
  { value: "comparison", label: "مقارنة المراكز", hint: "أشرطة أفقية لكل مركز" },
];

export interface DomainConfig {
  key: IntelDomain;
  label: string;
  icon: LucideIcon;
  // Subtitle shown under the main tab.
  subtitle: string;
  // Selectable measurement criteria.
  criteria: readonly string[];
  // Selectable trend verbs (Arabic, conditional-style).
  trends: readonly string[];
  // Selectable scope levels (right side of the «على» phrase).
  levels: readonly string[];
  // Common unit options for the threshold value (free-text also allowed).
  units: readonly string[];
  // Suggested variable placeholders the user can drop into the alert template.
  templateVars: readonly string[];
  // Default observation window for new rules in this domain — user-editable
  // in the rule builder, just sets a sensible starting value per the spec
  // (incidents 30d / readiness 7d / inventory 14d / training 30d).
  defaultWindowValue: number;
  defaultWindowUnit: IntelWindowUnit;
  // Default target role — which dashboard sees the alerts. Admin always
  // sees everything; this just pre-selects the most likely recipient.
  defaultRole: IntelTargetRole;
  // Indicator-builder catalog: the weighted sources available in this domain.
  // Mirrors DOMAIN_SOURCES in backend app/services/intel_engine.py.
  indicatorSources: readonly IndicatorSourceOption[];
}

export const DOMAINS: DomainConfig[] = [
  {
    key: "incidents",
    label: "الحوادث",
    icon: Activity,
    subtitle: "تجمّعات الحوادث والأنماط المجتمعية",
    criteria: ["النوع", "الحي", "السبب", "تكرار النمط"],
    trends: ["تكرّر", "ارتفع", "انخفض"],
    levels: ["حي", "مدينة", "المنطقة"],
    units: ["مرة", "حادث", "%"],
    templateVars: ["{نوع}", "{حي}", "{سبب}", "{عدد}", "{نسبة}"],
    defaultWindowValue: 30,
    defaultWindowUnit: "يوم",
    defaultRole: "ghazy",
    indicatorSources: [
      { value: "كثافة الحوادث", label: "كثافة الحوادث", available: false },
      { value: "نسبة الإغلاق", label: "نسبة إغلاق الحوادث", available: false },
    ],
  },
  {
    key: "readiness",
    label: "الجاهزية",
    icon: Truck,
    subtitle: "الآليات، الفرق، الاستجابة، الصيانة",
    criteria: ["الآليات الجاهزة", "نقص التخصصات", "زمن الاستجابة", "الصيانة المتأخرة"],
    trends: ["انخفض", "ارتفع", "تجاوز", "أقل من"],
    levels: ["فرقة", "مركز", "المنطقة"],
    units: ["%", "دقيقة", "آلية", "فرد"],
    templateVars: ["{اسم}", "{رقم}", "{نسبة}", "{دقيقة}", "{فرقة}"],
    defaultWindowValue: 7,
    defaultWindowUnit: "يوم",
    defaultRole: "injaz",
    // Mirrors DOMAIN_SOURCES["readiness"] in the engine — these three have
    // real extractors (takmeel presentCount / specCounts, vehicle status).
    indicatorSources: [
      { value: "الأفراد الموجودون", label: "الأفراد الموجودون", available: true },
      { value: "الآليات الجاهزة", label: "الآليات الجاهزة", available: true },
      { value: "اكتمال التخصصات", label: "اكتمال التخصصات", available: true },
      { value: "زمن الاستجابة", label: "زمن الاستجابة", available: false },
    ],
  },
  {
    key: "inventory",
    label: "المخزون",
    icon: Boxes,
    subtitle: "المواد، الأسطوانات، المعدات",
    criteria: ["المخزون", "الاستهلاك", "ضغط الأسطوانة", "الحد الأدنى"],
    trends: ["تحت الحد", "استهلاك مرتفع", "انخفض", "تجاوز"],
    levels: ["صنف", "مركز"],
    units: ["%", "بار", "قطعة", "وحدة"],
    templateVars: ["{صنف}", "{كمية}", "{ضغط}", "{مركز}"],
    defaultWindowValue: 14,
    defaultWindowUnit: "يوم",
    defaultRole: "injaz",
    indicatorSources: [
      { value: "كفاية المخزون", label: "كفاية المخزون", available: false },
      { value: "جاهزية الأسطوانات", label: "جاهزية الأسطوانات", available: false },
    ],
  },
  {
    key: "training",
    label: "التدريب",
    icon: GraduationCap,
    subtitle: "الأداء، اللياقة، التقييم",
    criteria: ["الأداء", "اللياقة", "الانضباط", "ملاحظات الحوادث"],
    trends: ["انخفض", "انخفضت بـ", "ارتفع", "ارتفعت بـ"],
    levels: ["فرد", "فرقة", "مركز"],
    units: ["%", "نقطة", "ملاحظة"],
    templateVars: ["{اسم}", "{x}", "{نسبة}", "{فرقة}"],
    defaultWindowValue: 30,
    defaultWindowUnit: "يوم",
    defaultRole: "tadrib",
    indicatorSources: [
      // التقييم مربوط بالتقييم الشهري في صفحة الموظفين (MonthlyRating.total).
      { value: "متوسط التقييم", label: "متوسط تقييم الأفراد", available: true },
      { value: "متوسط اللياقة", label: "متوسط اللياقة", available: false },
    ],
  },
];

export function domainConfig(d: IntelDomain): DomainConfig {
  return DOMAINS.find((x) => x.key === d) ?? DOMAINS[0];
}

/** Fill {var} placeholders in a template with sample values for the preview. */
export function previewTemplate(template: string): string {
  return template
    .replace(/\{اسم\}/g, "خالد")
    .replace(/\{x\}/g, "15")
    .replace(/\{نسبة\}/g, "15")
    .replace(/\{عدد\}/g, "12")
    .replace(/\{رقم\}/g, "37")
    .replace(/\{نوع\}/g, "إطفاء")
    .replace(/\{حي\}/g, "الروضة")
    .replace(/\{سبب\}/g, "تماس كهربائي")
    .replace(/\{دقيقة\}/g, "8")
    .replace(/\{صنف\}/g, "خرطوم Ø45")
    .replace(/\{كمية\}/g, "3")
    .replace(/\{ضغط\}/g, "120")
    .replace(/\{مركز\}/g, "كاشف 37")
    .replace(/\{فرقة\}/g, "الأولى");
}
