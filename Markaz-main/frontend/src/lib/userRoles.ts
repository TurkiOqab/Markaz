import type { UserRole } from "../types/models";

export interface RoleMeta {
  key: UserRole;
  label: string;
  prefix: string;
  numbered: boolean;
  badge: string; // ring/badge tailwind classes
}

// Mirrors backend app/auth/roles.py. ``prefix`` builds the auto username.
export const ROLE_META: Record<UserRole, RoleMeta> = {
  injaz: { key: "injaz", label: "إنجاز", prefix: "injaz", numbered: true, badge: "bg-brand-50 text-brand-700 ring-brand-200" },
  kashef: { key: "kashef", label: "كاشف", prefix: "kshf", numbered: true, badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  rabea: { key: "rabea", label: "ربيع", prefix: "reb", numbered: true, badge: "bg-blue-50 text-blue-700 ring-blue-200" },
  sahr: { key: "sahr", label: "ساهر", prefix: "sahr", numbered: true, badge: "bg-purple-50 text-purple-700 ring-purple-200" },
  wajib: { key: "wajib", label: "واجب", prefix: "waj", numbered: true, badge: "bg-amber-50 text-amber-700 ring-amber-200" },
  daal: { key: "daal", label: "د/أ", prefix: "d", numbered: true, badge: "bg-teal-50 text-teal-700 ring-teal-200" },
  enad: { key: "enad", label: "عناد", prefix: "enad", numbered: false, badge: "bg-rose-50 text-rose-700 ring-rose-200" },
  ghazy: { key: "ghazy", label: "غازي", prefix: "ghazy", numbered: false, badge: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  tadrib: { key: "tadrib", label: "تدريب", prefix: "tadrib", numbered: false, badge: "bg-surface-100 text-surface-700 ring-surface-300" },
};

export const ROLE_KEYS = Object.keys(ROLE_META) as UserRole[];

export const ROLE_OPTIONS = ROLE_KEYS.map((k) => ({ value: k, label: ROLE_META[k].label }));

export function roleLabel(role: string): string {
  return (ROLE_META as Record<string, RoleMeta>)[role]?.label ?? role;
}

export function roleBadge(role: string): string {
  return (ROLE_META as Record<string, RoleMeta>)[role]?.badge ?? "bg-surface-100 text-surface-700 ring-surface-300";
}

export function isNumberedRole(role: UserRole): boolean {
  return ROLE_META[role]?.numbered ?? false;
}

/** إنجاز and كاشف both act as a "center" that links to a ربيع. */
export function isCenterRole(role: string): boolean {
  return role === "injaz" || role === "kashef";
}

/**
 * Display label, unifying كاشف under "إنجاز" (per admin spec: kshf37 → إنجاز 37).
 * Used for grouping, headings and call-sign fallback.
 */
export function displayRoleLabel(role: string): string {
  if (isCenterRole(role)) return "إنجاز";
  return roleLabel(role);
}

/** The call sign (النداء) to show: the stored value, else a default "إنجاز N". */
export function callSign(u: {
  role: string;
  number: number | null;
  call_sign?: string | null;
}): string {
  if (u.call_sign) return u.call_sign;
  const n = u.number != null ? ` ${u.number}` : "";
  return `${displayRoleLabel(u.role)}${n}`;
}

/** Preview of the auto-generated username (matches the backend). */
export function makeUsername(role: UserRole, number: number | null): string {
  const m = ROLE_META[role];
  if (!m) return "";
  if (m.numbered) return number ? `${m.prefix}${number}` : `${m.prefix}…`;
  return m.prefix;
}
