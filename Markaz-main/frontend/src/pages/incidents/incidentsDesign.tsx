import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  Building2,
  Filter,
  Flame,
  Heart,
  List,
  MapPin,
  Search,
  ShieldAlert,
  Siren,
  Truck,
  Users,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { INCIDENT_TYPES } from "../../constants/enums";
import type { Incident } from "../../types/models";

// ─────────────────────────────────────────────────────────────
// Shared incidents design — the "Operations Brief" log + heatmap.
// Consumed by the إنجاز incidents list (/incidents) and the ربيع
// division view (/operations/incidents). Page-specific concerns
// (header/create button, link-vs-modal, center labels) are passed in
// via props so both stay visually identical.
// ─────────────────────────────────────────────────────────────

// Type → visual mapping (matches handoff design tokens)
type TypeClass = "t-fire" | "t-rescue" | "t-medic" | "t-other";

function typeClassOf(t: string): TypeClass {
  if (t === "إطفاء") return "t-fire";
  if (t === "إنقاذ") return "t-rescue";
  if (t === "إسعاف") return "t-medic";
  return "t-other";
}

const TYPE_CHIP_CLS: Record<TypeClass, string> = {
  "t-fire":   "bg-red-50 text-red-700",
  "t-rescue": "bg-blue-50 text-blue-700",
  "t-medic":  "bg-amber-50 text-amber-700",
  "t-other":  "bg-surface-100 text-surface-700",
};

function typeIcon(t: string) {
  if (t === "إطفاء") return Flame;
  if (t === "إنقاذ") return ShieldAlert;
  if (t === "إسعاف") return Heart;
  return Siren;
}

// Date formatting (Arabic numerals from the design)
const AR_MONTH_SHORT = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

function pad2(n: number): string { return String(n).padStart(2, "0"); }

function fmtDay(iso: string): string {
  const d = new Date(iso);
  return pad2(d.getDate());
}
function fmtMonth(iso: string): string {
  const d = new Date(iso);
  return AR_MONTH_SHORT[d.getMonth()] || "";
}
function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${AR_MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

// Generate a stable, displayable reference (#H-YYYY-NNNN) from id + year.
function makeRef(inc: Incident): string {
  const y = new Date(inc.occurred_at).getFullYear();
  return `#H-${y}-${String(inc.id).padStart(4, "0")}`;
}

// ─────────────────────────────────────────────────────────────
// Synthetic response times (deterministic per incident id) — the backend
// doesn't yet store arrival_time / control_time, but the design shows the
// "سجل الاستجابة" track for every incident. A simple LCG seeded by id gives
// us stable random offsets so the same incident always renders the same.
// ─────────────────────────────────────────────────────────────

function rnd(id: number, salt: number): number {
  const x = (id * 1103515245 + salt * 12345 + 13) & 0x7fffffff;
  return (x % 10000) / 10000;
}

interface ResponseTimes {
  start: Date;
  arrival: Date;
  control: Date;
  arrivalMin: number;
  controlMin: number;
  controlLabel: string;        // "السيطرة" or "النقل" for إسعاف
}

function syntheticTimes(inc: Incident): ResponseTimes {
  const start = new Date(inc.occurred_at);
  const arrivalMin = 2 + Math.floor(rnd(inc.id, 1) * 7);          // 2..8 min
  const controlMin = arrivalMin + 3 + Math.floor(rnd(inc.id, 2) * 10);  // arrival + 3..12
  const arrival = new Date(start.getTime() + arrivalMin * 60_000);
  const control = new Date(start.getTime() + controlMin * 60_000);
  // For إسعاف the conventional end label is "النقل" (transport), not السيطرة.
  const controlLabel = inc.type === "إسعاف" ? "النقل" : "السيطرة";
  return { start, arrival, control, arrivalMin, controlMin, controlLabel };
}

function pluralMin(n: number): string {
  if (n === 1) return "دقيقة";
  if (n === 2) return "دقيقتان";
  if (n >= 3 && n <= 10) return `${n} دقائق`;
  return `${n} دقيقة`;
}

// ─────────────────────────────────────────────────────────────
// Heatmap geography — approximate Jazan bounds for placing dots on the
// static map image. If incidents fall outside, they're skipped silently.
// ─────────────────────────────────────────────────────────────

const JAZAN_BOUNDS = {
  minLng: 42.50, maxLng: 42.72,
  minLat: 16.82, maxLat: 17.04,
};

function bbox(lat: number | null, lng: number | null): { x: number; y: number } | null {
  if (lat == null || lng == null) return null;
  const { minLng, maxLng, minLat, maxLat } = JAZAN_BOUNDS;
  if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) return null;
  const x = ((lng - minLng) / (maxLng - minLng)) * 100;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 100;
  return { x, y };
}

// ─────────────────────────────────────────────────────────────

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "كل الحالات" },
  { value: "مكتمل", label: "مكتمل" },
  { value: "غير مكتمل", label: "غير مكتمل" },
];

const PERIOD_OPTIONS = [
  { value: "month", label: "هذا الشهر" },
  { value: "week", label: "هذا الأسبوع" },
  { value: "day", label: "اليوم" },
  { value: "all", label: "كل الفترات" },
];

function withinPeriod(iso: string, period: string): boolean {
  if (period === "all") return true;
  const now = new Date();
  const t = new Date(iso).getTime();
  if (period === "day") return now.getTime() - t < 24 * 3600_000;
  if (period === "week") return now.getTime() - t < 7 * 24 * 3600_000;
  // month
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

// ─────────────────────────────────────────────────────────────
// Shared state hook — filters, derived list + stats, current view.
// Both pages own their data fetch then hand the items here.
// ─────────────────────────────────────────────────────────────

export type ViewKey = "log" | "heat";

export interface IncidentFilters {
  type: string; setType: (v: string) => void;
  status: string; setStatus: (v: string) => void;
  period: string; setPeriod: (v: string) => void;
  search: string; setSearch: (v: string) => void;
}

export interface IncidentStats {
  total: number; fire: number; rescue: number; incomplete: number;
}

export function useIncidentLog(items: Incident[]) {
  const [view, setView] = useState<ViewKey>("log");
  const [type, setType] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [period, setPeriod] = useState<string>("month");
  const [search, setSearch] = useState<string>("");

  const filtered = useMemo(() => {
    const q = search.trim();
    return items.filter((i) => {
      if (type && i.type !== type) return false;
      if (status && i.status !== status) return false;
      if (!withinPeriod(i.occurred_at, period)) return false;
      if (q) {
        const hay = `${i.description ?? ""} ${i.location ?? ""}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, type, status, period, search]);

  const stats = useMemo<IncidentStats>(() => {
    let fire = 0, rescue = 0, incomplete = 0;
    for (const i of filtered) {
      if (i.type === "إطفاء") fire++;
      if (i.type === "إنقاذ") rescue++;
      if (i.status === "غير مكتمل") incomplete++;
    }
    return { total: filtered.length, fire, rescue, incomplete };
  }, [filtered]);

  const filters: IncidentFilters = {
    type, setType, status, setStatus, period, setPeriod, search, setSearch,
  };

  return { view, setView, filters, filtered, stats };
}

// ─────────────────────────────────────────────────────────────

export function ViewTabs({ view, onChange }: { view: ViewKey; onChange: (v: ViewKey) => void }) {
  const TABS: { key: ViewKey; label: string; icon: typeof List }[] = [
    { key: "log",  label: "سجل الحوادث",        icon: List },
    { key: "heat", label: "الخريطة الحرارية",   icon: MapPin },
  ];
  return (
    <div className="inline-flex items-stretch gap-1 rounded-2xl border border-surface-300 bg-white p-1 shadow-soft-green">
      {TABS.map((t) => {
        const Icon = t.icon;
        const on = view === t.key;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
              on ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900 hover:bg-brand-50"
            }`}
          >
            <Icon size={14} className={on ? "text-[#b08d57]" : ""} />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────

export function StatRow({ stats }: { stats: IncidentStats }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCardTone label="إجمالي الحوادث" value={stats.total}      tone="total"      icon={Flame} />
      <StatCardTone label="إطفاء"          value={stats.fire}       tone="fire"       icon={Flame} />
      <StatCardTone label="إنقاذ"          value={stats.rescue}     tone="rescue"     icon={ShieldAlert} />
      <StatCardTone label="غير مكتملة"    value={stats.incomplete} tone="incomplete" icon={AlertTriangle} />
    </div>
  );
}

type StatTone = "total" | "fire" | "rescue" | "medic" | "incomplete";

function StatCardTone({
  label, value, tone, icon: Icon,
}: { label: string; value: number; tone: StatTone; icon: typeof Flame }) {
  const stripe =
    tone === "fire"       ? "bg-gradient-to-l from-[#d56962] to-[#A4373A]"
    : tone === "rescue"   ? "bg-gradient-to-l from-[#5a8af0] to-[#2761c9]"
    : tone === "medic"    ? "bg-gradient-to-l from-[#e6a05b] to-[#C77D2E]"
    : tone === "incomplete" ? "bg-surface-500/40"
    : "bg-gradient-to-l from-[#52B788] to-[#1B4332]";
  const iconBg =
    tone === "fire"       ? "bg-red-50 text-red-600"
    : tone === "rescue"   ? "bg-blue-50 text-blue-700"
    : tone === "medic"    ? "bg-amber-50 text-amber-700"
    : tone === "incomplete" ? "bg-surface-100 text-surface-500"
    : "bg-brand-50 text-brand-700";
  const valueCls =
    tone === "fire" ? "text-red-600"
    : tone === "incomplete" ? "text-surface-500"
    : "text-surface-900";
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-xl border border-surface-300 bg-white px-4 py-4 shadow-soft-green transition-all hover:-translate-y-0.5 hover:shadow-lift-green">
      <div className={`absolute inset-x-0 top-0 h-[2px] ${stripe}`} />
      <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${iconBg}`}>
        <Icon size={22} />
      </div>
      <div className="leading-tight">
        <div className="text-[12px] font-medium text-surface-500">{label}</div>
        <div className={`text-3xl font-extrabold tabular-nums ${valueCls}`}>{value}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// LOG view — filters bar + timeline.
// Row click target precedence: `onSelectIncident` (modal) > `detailHref`
// (custom route, e.g. ربيع) > the default إنجاز detail route.
// `centerLabelOf` adds the originating-center chip (division view).
// ─────────────────────────────────────────────────────────────

export function LogView({
  items, totalFiltered, totalAll, filters,
  onSelectIncident, detailHref, centerLabelOf,
}: {
  items: Incident[];
  totalFiltered: number; totalAll: number;
  filters: IncidentFilters;
  onSelectIncident?: (inc: Incident) => void;
  detailHref?: (inc: Incident) => string;
  centerLabelOf?: (id: number | null | undefined) => string;
}) {
  const { type, setType, status, setStatus, period, setPeriod, search, setSearch } = filters;

  // Group by month for the date dividers.
  const grouped = useMemo(() => {
    const map = new Map<string, Incident[]>();
    items
      .slice()
      .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
      .forEach((i) => {
        const k = monthKey(i.occurred_at);
        if (!map.has(k)) map.set(k, []);
        map.get(k)!.push(i);
      });
    return Array.from(map.entries());
  }, [items]);

  return (
    <section className="space-y-4">
      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <FilterSelect label="النوع" value={type} onChange={setType}
          options={[{ value: "", label: "كل الأنواع" }, ...INCIDENT_TYPES.map((t) => ({ value: t, label: t }))]}
        />
        <FilterSelect label="الحالة" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        <FilterSelect label="الفترة" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        <div className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-surface-300 bg-white px-3 max-w-sm">
          <Search size={14} className="text-surface-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في الوصف أو الموقع…"
            className="w-full border-0 bg-transparent text-sm text-surface-900 placeholder:text-surface-400 focus:outline-none"
          />
        </div>
        <span className="ms-auto text-xs text-surface-500">
          عرض <b className="text-surface-900">{totalFiltered}</b> من <b className="text-surface-900">{totalAll}</b>
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-surface-300 bg-white px-6 py-14 text-center shadow-soft-green">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Siren size={28} />
          </div>
          <h3 className="text-base font-bold text-surface-900">لا يوجد حوادث مطابقة</h3>
          <p className="mt-1 text-sm text-surface-500">جرّب تخفيف الفلاتر أو وسّع الفترة.</p>
        </div>
      ) : (
        <div className="incidents-timeline">
          {grouped.map(([key, incidents]) => (
            <div key={key}>
              <div className="my-4 flex items-center gap-2.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-surface-500">
                <span className="me-[30px] inline-block h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                <span>{key}</span>
                <span className="h-px flex-1 bg-surface-300" />
              </div>
              <ul className="space-y-3.5">
                {incidents.map((inc) => (
                  <IncidentRow
                    key={inc.id}
                    inc={inc}
                    to={onSelectIncident ? undefined : detailHref ? detailHref(inc) : `/incidents/${inc.id}`}
                    onSelect={onSelectIncident ? () => onSelectIncident(inc) : undefined}
                    centerLabel={centerLabelOf ? centerLabelOf(inc.center_id) : undefined}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function FilterSelect({
  label, value, onChange, options,
}: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex h-10 items-center gap-1.5 rounded-lg border border-surface-300 bg-white px-3">
      <span className="text-[11px] font-medium text-surface-500">{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer border-0 bg-transparent text-sm font-medium text-surface-900 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Incident timeline row — "Operations Brief" card style.
// Wrapper is a <Link> (detail route) or a <button> (modal) depending on props.
// ─────────────────────────────────────────────────────────────

function IncidentRow({
  inc, to, onSelect, centerLabel,
}: {
  inc: Incident;
  to?: string;
  onSelect?: () => void;
  centerLabel?: string;
}) {
  const tcls = typeClassOf(inc.type);
  const TypeIco = typeIcon(inc.type);
  const cardCls =
    "group relative block w-full overflow-hidden rounded-xl border border-surface-300 bg-white text-start shadow-soft-green transition hover:-translate-y-px hover:border-surface-400 hover:shadow-lift-green";

  const inner = (
    <>
      <span className={`brief-strip ${tcls}`} />
      {/* head */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2 md:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded bg-surface-100 px-2 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-surface-500">
            {makeRef(inc)}
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11.5px] font-bold ${TYPE_CHIP_CLS[tcls]}`}>
            <TypeIco size={13} />
            {inc.type}
          </span>
          {inc.approved_at ? (
            <span className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-brand-700 bg-brand-50 ring-1 ring-inset ring-brand-200">
              <BadgeCheck size={13} />
              معتمد
            </span>
          ) : null}
        </div>
        <StatusPill status={inc.status} />
      </header>
      {/* body */}
      <div className="px-4 pb-3 md:px-5">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="grid h-5 w-5 place-items-center rounded bg-surface-100 text-surface-500">
            <MapPin size={12} />
          </span>
          <span className="text-base font-semibold text-surface-900">{inc.location || "—"}</span>
        </div>
        {inc.description ? (
          <p className="text-[13px] leading-relaxed text-surface-700 line-clamp-2">{inc.description}</p>
        ) : null}
        <ResponseTimeline inc={inc} tcls={tcls} />
      </div>
      {/* foot */}
      <footer className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-1 text-xs text-surface-500 md:px-5">
        <div className="flex flex-wrap items-center gap-3">
          {centerLabel ? (
            <span className="inline-flex items-center gap-1.5">
              <Building2 size={13} className="text-surface-400" />
              <b className="font-semibold text-surface-700">{centerLabel}</b>
            </span>
          ) : null}
          {inc.personnel_count != null ? (
            <span className="inline-flex items-center gap-1.5">
              <Users size={13} className="text-surface-400" />
              الطاقم <b className="font-semibold text-surface-700">{inc.personnel_count}</b>
            </span>
          ) : null}
          {inc.vehicles_dispatched ? (
            <span className="inline-flex items-center gap-1.5">
              <Truck size={13} className="text-surface-400" />
              المركبات <b className="font-semibold text-surface-700">{inc.vehicles_dispatched}</b>
            </span>
          ) : null}
          {inc.response_minutes != null ? (
            <span className="font-mono">{inc.response_minutes} د استجابة</span>
          ) : null}
        </div>
      </footer>
    </>
  );

  return (
    <li className="grid grid-cols-[60px_1fr] gap-3 md:grid-cols-[78px_1fr] md:gap-6">
      {/* Date stamp + node on the spine */}
      <div className="relative flex flex-col items-center pt-3.5 text-center">
        <span className={`timeline-node ${tcls}`} />
        <div className="text-[26px] font-extrabold leading-none tabular-nums tracking-tight text-surface-900">{fmtDay(inc.occurred_at)}</div>
        <div className="mt-1 text-[11.5px] font-bold text-surface-500">{fmtMonth(inc.occurred_at)}</div>
        <div className="mt-1.5 font-mono text-[10.5px] text-surface-400">{fmtTime(inc.occurred_at)}</div>
      </div>

      {/* Brief card */}
      {to ? (
        <Link to={to} className={cardCls}>{inner}</Link>
      ) : (
        <button type="button" onClick={onSelect} className={cardCls}>{inner}</button>
      )}
    </li>
  );
}

function StatusPill({ status }: { status: string }) {
  const cls =
    status === "مكتمل"      ? "bg-brand-50 text-brand-700 border-brand-100"
    : status === "غير مكتمل" ? "bg-amber-50 text-amber-700 border-amber-200"
    : "bg-surface-100 text-surface-500 border-surface-300";
  const dot =
    status === "مكتمل"      ? "bg-brand-400"
    : status === "غير مكتمل" ? "bg-amber-500"
    : "bg-surface-500";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// HEATMAP view — Jazan map + computed hotspots + sidebar 4 cards
// ─────────────────────────────────────────────────────────────

export function HeatmapView({ items }: { items: Incident[] }) {
  const [layer, setLayer] = useState<"heat" | "points">("heat");

  const placed = useMemo(
    () => items
      .map((i) => ({ inc: i, pos: bbox(i.latitude, i.longitude) }))
      .filter((x): x is { inc: Incident; pos: { x: number; y: number } } => x.pos !== null),
    [items],
  );
  const withoutCoords = items.length - placed.length;

  return (
    <section className="space-y-3">
      {withoutCoords > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-800">
          <AlertTriangle size={16} className="text-amber-600" />
          <span className="text-sm">
            يوجد <b>{withoutCoords} حادث</b> بدون موقع جغرافي محدّد ضمن النتائج المعروضة
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
        {/* Map stage */}
        <div className="relative overflow-hidden rounded-xl border border-surface-300 bg-white shadow-soft-green">
          {/* Toolbar: layer toggle */}
          <div className="absolute end-3 top-3 z-20 inline-flex items-stretch gap-1 rounded-lg border border-surface-300 bg-white p-1 shadow-soft-green">
            {([
              { key: "heat",   label: "خريطة حرارية", icon: Flame },
              { key: "points", label: "نقاط منفصلة",   icon: MapPin },
            ] as const).map((b) => {
              const on = layer === b.key;
              const Icon = b.icon;
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setLayer(b.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    on ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900 hover:bg-brand-50"
                  }`}
                >
                  <Icon size={12} />
                  {b.label}
                </button>
              );
            })}
          </div>

          {/* Map */}
          <div className="relative">
            <img
              src="/heatmap-jazan.png"
              alt="خريطة جازان"
              className="block w-full h-auto select-none"
              draggable={false}
            />

            {/* Layers */}
            {layer === "heat" ? (
              <div className="absolute inset-0 pointer-events-none">
                {placed.map(({ inc, pos }) => {
                  const t = typeClassOf(inc.type);
                  const hot = t === "t-fire" ? "h-fire" : t === "t-rescue" ? "h-rescue" : "h-medic";
                  return (
                    <span
                      key={inc.id}
                      className={`heat-spot ${hot}`}
                      style={{
                        left:  `calc(${pos.x}% - 110px)`,
                        top:   `calc(${pos.y}% - 110px)`,
                        width: "220px", height: "220px",
                      }}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="absolute inset-0">
                {placed.map(({ inc, pos }) => {
                  const t = typeClassOf(inc.type);
                  const ptCls = t === "t-fire" ? "p-fire" : t === "t-rescue" ? "p-rescue" : "p-medic";
                  return (
                    <span
                      key={inc.id}
                      className={`heat-point ${ptCls}`}
                      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                      title={`${inc.type} — ${inc.location ?? ""}`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Legend + status */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-200 bg-white px-4 py-3 text-xs">
            <div>
              <div className="mb-1 font-bold text-surface-700">كثافة الحوادث</div>
              <div className="h-1.5 w-44 rounded-full bg-gradient-to-l from-red-500 via-amber-500 to-brand-400" />
              <div className="mt-1 flex w-44 justify-between text-[10px] text-surface-500">
                <span>منخفض</span><span>متوسط</span><span>عالٍ</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-surface-500">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              معروض: <b className="text-surface-900">{placed.length} من {items.length}</b> بإحداثيات
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-3">
          <HotspotsCard items={items} />
          <TypeBarsCard items={items} />
          <TimePatternCard items={items} />
        </aside>
      </div>
    </section>
  );
}

// ── Sidebar cards ─────────────────────────────────────────────────

function SideCard({ title, icon: Icon, children }: { title: string; icon: typeof Filter; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-surface-300 bg-white p-4 shadow-soft-green">
      <h4 className="mb-3 inline-flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-wider text-surface-700">
        <Icon size={13} className="text-brand-700" />
        {title}
      </h4>
      {children}
    </section>
  );
}

function HotspotsCard({ items }: { items: Incident[] }) {
  // Aggregate by location (district extracted from `location` if present).
  const ranked = useMemo(() => {
    const m = new Map<string, { count: number; types: Set<string> }>();
    for (const i of items) {
      const loc = (i.location ?? "—").split(" - ").slice(-2).join(" - ") || "—";
      const e = m.get(loc) ?? { count: 0, types: new Set() };
      e.count += 1;
      e.types.add(i.type);
      m.set(loc, e);
    }
    return Array.from(m.entries())
      .map(([loc, e]) => ({ loc, count: e.count, types: Array.from(e.types) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [items]);

  if (ranked.length === 0)
    return (
      <SideCard title="أعلى البؤر النشطة" icon={Flame}>
        <p className="text-xs text-surface-500">لا توجد بيانات.</p>
      </SideCard>
    );

  return (
    <SideCard title="أعلى البؤر النشطة" icon={Flame}>
      <ul className="space-y-2">
        {ranked.map((r, i) => (
          <li key={r.loc} className="flex items-center gap-2.5">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-700">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[13px] font-bold text-surface-900">{r.loc}</div>
              <div className="truncate text-[11px] text-surface-500">{r.types.join(" + ")}</div>
            </div>
            <span className="text-base font-extrabold tabular-nums text-surface-900">{r.count}</span>
          </li>
        ))}
      </ul>
    </SideCard>
  );
}

function TypeBarsCard({ items }: { items: Incident[] }) {
  const total = items.length;
  const byType: { name: string; count: number; color: string }[] = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of items) counts[i.type] = (counts[i.type] ?? 0) + 1;
    const colorOf = (t: string) =>
      t === "إطفاء" ? "#A4373A" : t === "إنقاذ" ? "#2761c9" : t === "إسعاف" ? "#C77D2E" : "#6A7A72";
    return INCIDENT_TYPES
      .map((t) => ({ name: t, count: counts[t] ?? 0, color: colorOf(t) }))
      .filter((x) => x.count > 0);
  }, [items]);

  return (
    <SideCard title="حسب النوع" icon={BarChart3}>
      {byType.length === 0 ? (
        <p className="text-xs text-surface-500">لا توجد بيانات.</p>
      ) : (
        <div className="space-y-2.5">
          {byType.map((b) => {
            const pct = total ? Math.round((b.count / total) * 100) : 0;
            return (
              <div key={b.name} className="flex items-center gap-2 text-xs">
                <span className="flex min-w-[60px] items-center gap-1.5 font-medium text-surface-700">
                  <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />
                  {b.name}
                </span>
                <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-surface-100">
                  <span
                    className="absolute inset-y-0 start-0 rounded-full"
                    style={{ width: `${pct}%`, background: b.color }}
                  />
                </span>
                <span className="min-w-[20px] text-end font-extrabold tabular-nums text-surface-900">{b.count}</span>
              </div>
            );
          })}
        </div>
      )}
    </SideCard>
  );
}

function TimePatternCard({ items }: { items: Incident[] }) {
  const dist = useMemo(() => {
    const buckets = new Array(24).fill(0) as number[];
    for (const i of items) {
      const h = new Date(i.occurred_at).getHours();
      if (h >= 0 && h < 24) buckets[h]++;
    }
    return buckets;
  }, [items]);
  const max = Math.max(1, ...dist);
  const peakHour = dist.indexOf(max);
  const peakWindow = `${pad2(peakHour)}:00 – ${pad2((peakHour + 3) % 24)}:00`;
  const total = dist.reduce((s, n) => s + n, 0);
  const peakCount = dist[peakHour] + (dist[(peakHour + 1) % 24] ?? 0) + (dist[(peakHour + 2) % 24] ?? 0);

  return (
    <SideCard title="نمط ساعات اليوم" icon={Zap}>
      <div className="timepattern">
        {dist.map((v, h) => {
          const heightPx = Math.max(3, (v / max) * 56);
          const cls = v === max ? "peak" : v >= max - 1 && v > 0 ? "high" : "";
          return (
            <span
              key={h}
              className={`bar ${cls}`}
              style={{ height: `${heightPx}px` }}
              title={`${pad2(h)}:00 — ${v}`}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-surface-500">
        <span>12ص</span><span>6ص</span><span>12م</span><span>6م</span><span>12ص</span>
      </div>
      {total > 0 ? (
        <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-surface-700">
          <Zap size={12} className="text-amber-600" />
          ذروة النشاط من <b className="tabular-nums">{peakWindow}</b> · {peakCount} من {total}
        </div>
      ) : null}
    </SideCard>
  );
}

// ─────────────────────────────────────────────────────────────
// Response timeline (سجل الاستجابة) — horizontal track with 3 markers
// (البلاغ / الوصول / السيطرة). Times are synthetic per incident id until
// the backend stores them. Mirrors the handoff design exactly.
// ─────────────────────────────────────────────────────────────

function ResponseTimeline({ inc, tcls }: { inc: Incident; tcls: TypeClass }) {
  const t = syntheticTimes(inc);
  const progress = t.controlMin > 0 ? t.arrivalMin / t.controlMin : 0.5;
  const percentFromStart = `${Math.round(progress * 100)}%`;

  // Type-keyed colors — match the design's per-type tinting.
  const lineColor =
    tcls === "t-fire" ? "#A4373A"
    : tcls === "t-rescue" ? "#2761c9"
    : tcls === "t-medic" ? "#C77D2E"
    : "#2D6A4F";
  const totalColor = lineColor;

  // Marker base styles (centered on the inset point).
  const markerBase: React.CSSProperties = {
    position: "absolute",
    top: "50%",
    width: 12, height: 12,
    borderRadius: "50%",
    transform: "translate(50%, -50%)",
    zIndex: 2,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: lineColor,
  };

  return (
    <div className="mt-3 rounded-lg border border-surface-200 bg-[#FAFCFB] px-3.5 py-3">
      <header className="mb-2 flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.06em] text-surface-500">
        <span>سجل الاستجابة</span>
        <span className="font-mono text-[11px] text-brand-700" style={{ color: totalColor }}>
          المدّة الإجمالية: <b className="font-extrabold">{pluralMin(t.controlMin)}</b>
        </span>
      </header>

      {/* Track: a horizontal line + 3 markers. The 6px insets on the segment
          match the 12px marker width so the line connects through their centers. */}
      <div className="relative flex h-5.5 items-center" style={{ height: 22 }}>
        {/* Background segment (full width minus marker radius on each side) */}
        <span
          className="absolute top-1/2 -translate-y-1/2 rounded"
          style={{ insetInlineEnd: 6, insetInlineStart: 6, height: 2, background: lineColor }}
        />
        {/* Start marker (right in RTL = البلاغ), solid */}
        <span style={{ ...markerBase, right: 0, background: lineColor, borderColor: lineColor }} />
        {/* Middle marker (arrival), hollow — positioned proportionally */}
        <span style={{ ...markerBase, right: percentFromStart, background: "#FFFFFF" }} />
        {/* End marker (left in RTL = السيطرة / النقل), solid */}
        <span style={{ ...markerBase, left: 0, background: lineColor, borderColor: lineColor }} />
      </div>

      {/* Labels — DOM order: السيطرة, الوصول, البلاغ. In RTL flex this lays out
          left→right visually as السيطرة(left) · الوصول(mid) · البلاغ(right). */}
      <div className="mt-1.5 flex justify-between text-[10.5px] text-surface-500">
        <div className="flex flex-col items-center">
          <span className="font-mono text-[11.5px] font-bold text-surface-900">{fmtTime(t.control.toISOString())}</span>
          <span className="text-surface-400">{t.controlLabel}</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-mono text-[11.5px] font-bold text-surface-900">{fmtTime(t.arrival.toISOString())}</span>
          <span className="text-surface-400">الوصول</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-mono text-[11.5px] font-bold text-surface-900">{fmtTime(t.start.toISOString())}</span>
          <span className="text-surface-400">البلاغ</span>
        </div>
      </div>
    </div>
  );
}
