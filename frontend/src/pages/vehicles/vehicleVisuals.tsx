import {
  Ambulance,
  Anchor,
  ArrowUpToLine,
  Construction,
  Crown,
  Droplet,
  Flame,
  LifeBuoy,
  Lightbulb,
  Mountain,
  Ship,
  Siren,
  Truck,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { VehicleStatus, VehicleType } from "../../types/models";

// ─────────────────────────────────────────────────────────────
// Status — 3 internal keys driving icon/stripe/badge colors.
// ─────────────────────────────────────────────────────────────

export type StatusKey = "ready" | "broken" | "maint";

export function statusKey(s: VehicleStatus): StatusKey {
  if (s === "في الخدمة") return "ready";
  if (s === "صيانة") return "maint";
  return "broken";
}

export function statusLabel(s: VehicleStatus): string {
  if (s === "في الخدمة") return "جاهزة";
  if (s === "صيانة") return "في الصيانة";
  return "عطلانة";
}

/** Dropdown options — backend value + design label. */
export const VEHICLE_STATUS_OPTIONS: Array<{ value: VehicleStatus; label: string }> = [
  { value: "في الخدمة", label: "جاهزة" },
  { value: "خارج الخدمة", label: "عطلانة" },
  { value: "صيانة", label: "في الصيانة" },
];

/** Line options — backend value + design label («الخط الأول · الاستجابة الأولى» / «الخط الثاني · الإسناد»). */
export const VEHICLE_LINE_OPTIONS: Array<{ value: "الأول" | "الثاني"; label: string }> = [
  { value: "الأول", label: "الخط الأول · الاستجابة الأولى" },
  { value: "الثاني", label: "الخط الثاني · الإسناد" },
];

// ─────────────────────────────────────────────────────────────
// Type category — collapses the long enum into 5 visual groups
// matching the handoff (fire/rescue/medic/jeep/tank) so chips
// and SVG icons stay readable.
// ─────────────────────────────────────────────────────────────

export type TypeCategory = "fire" | "rescue" | "medic" | "jeep" | "tank";

export function typeCategory(t: VehicleType): TypeCategory {
  switch (t) {
    case "إطفاء":
    case "كوماندر(مزدوجة)":
    case "بروبلين":
    case "شاص الاطفاء في المواقع الجبلية":
      return "fire";
    case "إسعاف":
    case "اسعاف":
      return "medic";
    case "خزان":
    case "صهريج":
      return "tank";
    case "جيب":
    case "قيادة":
    case "جيب التدخل السريع":
    case "عربة الانارة":
      return "jeep";
    case "إنقاذ":
    case "سلم":
    case "سيارة الأنذار":
    case "قارب":
    case "سيارة السلالم":
    case "عربة الشيول":
    case "ونش":
    default:
      return "rescue";
  }
}

// ─────────────────────────────────────────────────────────────
// Per-type icon — restored from the original list page.
// Each specific vehicle type maps to its own lucide icon (truck, flame,
// ambulance, ladder, etc.), so cards/Hero/form preview show the right
// silhouette for the chosen type rather than a generic category badge.
// ─────────────────────────────────────────────────────────────

const TYPE_ICON: Record<VehicleType, LucideIcon> = {
  "كوماندر(مزدوجة)": Truck,
  "بروبلين": Flame,
  "ونش": Anchor,
  "عربة الانارة": Lightbulb,
  "جيب التدخل السريع": Zap,
  "اسعاف": Ambulance,
  "شاص الاطفاء في المواقع الجبلية": Mountain,
  "صهريج": Droplet,
  "سيارة الأنذار": Siren,
  "قارب": Ship,
  "سيارة السلالم": ArrowUpToLine,
  "عربة الشيول": Construction,
  // Legacy / category-style values still need an icon for back-compat.
  "إطفاء": Truck,
  "إسعاف": Ambulance,
  "سلم": ArrowUpToLine,
  "قيادة": Crown,
  "إنقاذ": LifeBuoy,
  "جيب": Zap,
  "خزان": Droplet,
};

export function typeIcon(t: VehicleType): LucideIcon {
  return TYPE_ICON[t] ?? Truck;
}

export function typeChipLabel(c: TypeCategory): string {
  if (c === "fire") return "إطفاء";
  if (c === "rescue") return "إنقاذ";
  if (c === "medic") return "إسعاف";
  if (c === "jeep") return "جيب";
  return "خزان مياه";
}

// ─────────────────────────────────────────────────────────────
// Vehicle icon renderer — picks the per-type lucide icon.
// Accepts either a specific `type` (preferred) or a fallback `category`
// for places that still pass a category.
// ─────────────────────────────────────────────────────────────

export function VehicleIcon({
  type,
  size = 32,
}: {
  type: VehicleType;
  size?: number;
}) {
  const Icon = typeIcon(type);
  return <Icon size={size} aria-hidden />;
}

// ─────────────────────────────────────────────────────────────
// Saudi plate — parse stored "LLL DDDD" into 4 display strings.
// Latin row is best-effort: Arabic letters use the official 17-
// character KSA plate mapping; digits convert Arabic-Indic ↔ Western.
// ─────────────────────────────────────────────────────────────

// Official 17-letter Saudi plate transliteration
const AR_TO_LATIN: Record<string, string> = {
  "أ": "A", "ا": "A",
  "ب": "B",
  "ح": "J",
  "د": "D",
  "ر": "R",
  "س": "S",
  "ص": "X",
  "ط": "T",
  "ع": "E",
  "ق": "G",
  "ك": "K",
  "ل": "L",
  "م": "Z",
  "ن": "N",
  "ه": "H", "هـ": "H",
  "و": "U",
  "ي": "V",
};

const AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

function arDigit(c: string): string {
  if (/\d/.test(c)) return AR_DIGITS[Number(c)];
  return c;
}

function enDigit(c: string): string {
  const i = AR_DIGITS.indexOf(c);
  if (i >= 0) return String(i);
  return c;
}

export function saudiPlateParts(plate: string): {
  lettersAr: string;
  lettersEn: string;
  digitsAr: string;
  digitsEn: string;
} {
  const chars = Array.from(plate);
  const letters: string[] = [];
  const digits: string[] = [];
  for (const c of chars) {
    if (/\p{L}/u.test(c) && letters.length < 3) letters.push(c);
    else if (/[0-9٠-٩]/.test(c) && digits.length < 4) digits.push(c);
  }
  while (letters.length < 3) letters.push("·");
  while (digits.length < 4) digits.push("·");
  const lettersAr = letters.join(" ");
  const lettersEn = letters.map((c) => AR_TO_LATIN[c] ?? (c === "·" ? "·" : c.toUpperCase())).join(" ");
  const digitsAr = digits.map(arDigit).join("");
  const digitsEn = digits.map(enDigit).join("");
  return { lettersAr, lettersEn, digitsAr, digitsEn };
}
