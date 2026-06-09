// Static mock data for the Rabea roll-call (جدول الاستلام) tab. Design-only:
// no backend, no persistence — edits live in component state for the session.

export interface Officer {
  full: string;
  short: string;
}

export const OFFICERS: Officer[] = [
  { full: "الملازم خالد العتيبي", short: "خالد" },
  { full: "الملازم أحمد القحطاني", short: "أحمد" },
  { full: "الملازم سعد الشمري", short: "سعد" },
  { full: "الملازم فهد الزهراني", short: "فهد" },
  { full: "النقيب يوسف الحربي", short: "يوسف" },
];

export const DOCUMENTERS: string[] = [
  "الرقيب أول محمد العتيبي",
  "الرقيب أول سلطان الشمري",
  "العريف يوسف القحطاني",
];

export const SUPERVISORS: string[] = [
  "الرائد فهد القحطاني",
  "الرائد عبدالله الزهراني",
  "النقيب سعد الشمري",
  "النقيب يوسف الحربي",
  "الملازم أول خالد الزهراني",
];

export const CENTERS: string[] = ["مركز م22 - جازان", "مركز م23 - صبيا"];

// Design reference month/day (per the handoff): مايو ٢٠٢٦, "today" = 17.
export const REF_YEAR = 2026;
export const REF_MONTH = 4; // 0-based → May
export const TODAY_DOM = 17;

// Monthly rotation (handoff §8): 1-7 خالد · 8-14 أحمد · 15-21 سعد · 22-31 فهد.
export function officerForDay(dom: number): Officer {
  if (dom <= 7) return OFFICERS[0];
  if (dom <= 14) return OFFICERS[1];
  if (dom <= 21) return OFFICERS[2];
  return OFFICERS[3];
}

export interface DayDetails {
  officer: string; // full name
  documenter: string;
  supervisors: string[];
  visitCenter: string; // "" = random
  message: string;
}

/** Default (seed) details for a given day-of-month. */
export function seedDetails(dom: number): DayDetails {
  return {
    officer: officerForDay(dom).full,
    documenter: DOCUMENTERS[0],
    supervisors: [SUPERVISORS[0], SUPERVISORS[2]],
    visitCenter: dom % 2 === 1 ? CENTERS[0] : "",
    message: "",
  };
}

const AR = "٠١٢٣٤٥٦٧٨٩";
export const ar = (s: string | number) =>
  String(s).replace(/\d/g, (d) => AR[Number(d)]);

export const WEEK_DAYS = [
  "أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت",
];
export const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
