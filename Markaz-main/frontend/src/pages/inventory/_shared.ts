import type { InventoryCondition } from "../../types/inventory";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

export const INVENTORY_CONDITIONS: InventoryCondition[] = ["جاهزة", "تحتاج فحص", "معطّلة"];

/** Tone for warehouse/scrap condition (جاهزة/تحتاج فحص/معطّلة). */
export function invConditionTone(c: string): Tone {
  if (c === "جاهزة") return "success";
  if (c === "تحتاج فحص") return "warning";
  if (c === "معطّلة") return "danger";
  return "neutral";
}

// Air cylinders are measured in bar; full scale = 300 bar (= 100%).
export const FULL_BAR = 300;

/** Bar → fill percent (0–100) for the visual gauge. */
export function barToPercent(bar: number): number {
  return (bar / FULL_BAR) * 100;
}

/** Pressure (bar) → tone/label. Thresholds: 🟢 ≥70%, 🟡 ≥40%, 🔴 <40% of 300 bar. */
export function pressureTone(bar: number): "success" | "warning" | "danger" {
  const pct = barToPercent(bar);
  if (pct >= 70) return "success";
  if (pct >= 40) return "warning";
  return "danger";
}

export function pressureLabel(bar: number): string {
  const pct = barToPercent(bar);
  if (pct >= 70) return "جاهزة";
  if (pct >= 40) return "متوسطة";
  return "ضغط منخفض";
}

/** Days since a timestamp (UTC ISO), or null. */
export function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.floor((Date.now() - then) / 86_400_000);
}
