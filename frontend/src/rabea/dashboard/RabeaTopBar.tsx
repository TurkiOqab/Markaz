import { Bell, Calendar, Settings, ShieldCheck, User } from "lucide-react";
import { today } from "../../lib/clock";
import { RBadge } from "./ui";

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (s: string | number) =>
  String(s).replace(/\d/g, (d) => AR[Number(d)]);
const DAYS = [
  "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت",
];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function arabicDate(d: Date): string {
  return `${DAYS[d.getDay()]} ${ar(d.getDate())} ${MONTHS[d.getMonth()]} ${ar(d.getFullYear())}`;
}

// Mirrors the Injaz light chrome (white, surface/brand tokens). Design-only —
// the bell / settings are non-navigating placeholders.
export function RabeaTopBar() {
  const now = today();
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-300 bg-white px-5 py-3 shadow-soft-green">
      <div className="flex items-center gap-3">
        <img
          src="/logo.png"
          alt="إنجاز"
          className="h-10 w-10 flex-none rounded-xl object-contain"
        />
        <div className="leading-tight">
          <div className="text-sm font-extrabold text-surface-900">نظام إنجاز</div>
          <div className="text-[11px] font-medium text-surface-500">
            لوحة شعبة العمليات
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          aria-label="الإشعارات"
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-surface-300 bg-white text-surface-500 shadow-soft-green transition-all hover:border-brand-300 hover:text-brand-700 hover:shadow-lift-green"
        >
          <Bell size={18} aria-hidden="true" />
          <span className="absolute -end-1 -top-1 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold tabular-nums text-white ring-2 ring-white">
            {ar(4)}
          </span>
        </button>

        <span className="inline-flex items-center gap-2 rounded-full border border-surface-300 bg-surface-50 px-3 py-2 text-xs font-medium text-surface-500">
          <Calendar size={14} aria-hidden="true" />
          {arabicDate(now)}
        </span>

        <RBadge tone="brand">
          <ShieldCheck size={12} aria-hidden="true" />
          الإنذار: عادي
        </RBadge>

        <span className="inline-flex items-center gap-2 rounded-full border border-surface-300 bg-white px-3 py-2 text-xs font-bold text-surface-900">
          <User size={14} aria-hidden="true" className="text-brand-700" />
          ربيع
        </span>

        <button
          type="button"
          aria-label="الإعدادات"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-surface-300 bg-white text-surface-500 shadow-soft-green transition-all hover:border-brand-300 hover:text-brand-700 hover:shadow-lift-green"
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
