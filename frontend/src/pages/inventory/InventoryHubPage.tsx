import {
  AlertTriangle,
  ArrowLeft,
  Droplets,
  Gauge,
  HardHat,
  Info,
  Package,
  Recycle,
  Truck,
  Warehouse,
} from "lucide-react";
import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchSummary } from "../../api/inventory";
import { Loader } from "../../components/Loader";
import type { InventorySummary } from "../../types/inventory";

type AssetTone = "green" | "warm" | "blue" | "gold";
type ConsTone = "ok" | "warn" | "crit";

const ASSET_TONE: Record<
  AssetTone,
  { iconBg: string; iconFg: string; arrowHover: string }
> = {
  green: { iconBg: "bg-brand-50", iconFg: "text-brand-500", arrowHover: "group-hover:bg-brand-50 group-hover:text-brand-500" },
  warm:  { iconBg: "bg-amber-50", iconFg: "text-amber-500", arrowHover: "group-hover:bg-amber-50 group-hover:text-amber-500" },
  blue:  { iconBg: "bg-blue-50",  iconFg: "text-blue-600",  arrowHover: "group-hover:bg-blue-50 group-hover:text-blue-600" },
  gold:  { iconBg: "bg-[#F4ECDC]", iconFg: "text-[#B08D57]", arrowHover: "group-hover:bg-[#F4ECDC] group-hover:text-[#B08D57]" },
};

const CONS_TONE: Record<ConsTone, { iconBg: string; iconFg: string; badge: string }> = {
  ok:   { iconBg: "bg-brand-50", iconFg: "text-brand-500", badge: "bg-brand-50 text-brand-700 border-brand-100" },
  warn: { iconBg: "bg-amber-50", iconFg: "text-amber-500", badge: "bg-amber-50 text-amber-700 border-amber-100" },
  crit: { iconBg: "bg-red-50",   iconFg: "text-red-500",   badge: "bg-red-50 text-red-700 border-red-100" },
};

export function InventoryHubPage() {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSummary()
      .then(setSummary)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader fullPage />;

  const consPending = summary?.consumption_pending ?? 0;
  const consTone: ConsTone = summary && summary.consumables.low > 0 ? "crit" : "ok";
  const cylTone: ConsTone = summary && summary.cylinders.low > 0 ? "warn" : "ok";

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <header>
        <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
            <Package size={20} />
          </span>
          المخزون
        </h1>
        <p className="mt-1 text-[12.5px] text-surface-500">
          نظرة شاملة على معدات ومواد المركز — مرتبطة بقاعدة أصناف موحَّدة
        </p>
      </header>

      {/* Alert strip — only if pending incidents exist */}
      {consPending > 0 ? (
        <div className="relative flex flex-wrap items-center gap-3 overflow-hidden rounded-xl border border-amber-100 bg-amber-50 px-4 py-3.5 text-[13.5px] font-medium text-amber-500">
          <span className="inv-alert-strip" aria-hidden />
          <div className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-[rgba(199,125,46,0.20)] text-amber-500">
            <AlertTriangle size={18} />
          </div>
          <div className="flex-1 text-surface-900">
            <span className="font-display me-1 text-[17px] font-extrabold text-amber-500 tabular-nums">
              {consPending}
            </span>
            حادث بانتظار تسجيل المواد المستهلكة —{" "}
            <b className="font-display font-bold text-surface-700">
              افتح الحادث لتسجيل الاستهلاك
            </b>
          </div>
          <Link
            to="/incidents"
            className="inline-flex flex-none items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-[12.5px] font-bold text-white transition-all hover:brightness-110"
          >
            سجل الحوادث
            <ArrowLeft size={12} />
          </Link>
        </div>
      ) : null}

      {/* Section: المعدات (أصول) */}
      <section className="space-y-3">
        <SectionTitle
          icon={Package}
          title="المعدات (أصول)"
          hint="تُتبَّع بالكمية والحالة والموقع"
        />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <AssetCard
            to="/inventory/warehouse"
            tone="green"
            icon={Warehouse}
            title="المستودع"
            value={summary?.warehouse.items ?? 0}
            unit="صنف"
            sub={summary ? (
              <>
                <b className="font-bold text-surface-700">{summary.warehouse.quantity}</b> قطعة
              </>
            ) : "—"}
          />
          <AssetCard
            to="/inventory/scrap"
            tone="warm"
            icon={Recycle}
            title="الرجيع"
            value={summary?.scrap.items ?? 0}
            unit="صنف"
            sub="معدات تالفة بانتظار النقل"
          />
          <AssetCard
            to="/inventory/vehicles"
            tone="blue"
            icon={Truck}
            title="معدات المركبات"
            value={summary?.vehicles.equipment_items ?? 0}
            unit="عنصر"
            sub="موزَّعة على الآليات"
          />
          <AssetCard
            to="/inventory/personal"
            tone="gold"
            icon={HardHat}
            title="المعدات الشخصية"
            value={summary?.personal.items ?? 0}
            unit="قطعة"
            sub="موزَّعة على الأفراد"
          />
        </div>
      </section>

      {/* Section: المواد الاستهلاكية */}
      <section className="space-y-3">
        <SectionTitle
          icon={Droplets}
          iconTone="gold"
          title="المواد الاستهلاكية"
          hint="منفصلة عن المعدات"
        />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <ConsCard
            to="/inventory/consumables"
            tone={consTone}
            icon={Droplets}
            title="مواد عادية"
            value={summary?.consumables.items ?? 0}
            unit="مادة"
            sub="تُتبَّع بالكمية والحد الأدنى"
            badge={
              summary && summary.consumables.low > 0
                ? `${summary.consumables.low} تحت الحد`
                : null
            }
          />
          <ConsCard
            to="/inventory/cylinders"
            tone={cylTone}
            icon={Gauge}
            title="أسطوانات الهواء"
            value={summary?.cylinders.count ?? 0}
            unit="أسطوانة"
            sub="تُتبَّع بالضغط — فحص أسبوعي"
            badge={
              summary && summary.cylinders.low > 0
                ? `${summary.cylinders.low} منخفضة`
                : null
            }
          />
        </div>
      </section>

      {/* Footnote */}
      <p className="flex items-center gap-2 rounded-xl border border-dashed border-surface-300 bg-[#EDF1EE] px-4 py-3 text-[11.5px] text-surface-500">
        <Info size={14} className="flex-none text-surface-500" />
        تُختار الأصناف من قاعدة موحَّدة معتمدة يديرها الأدمن — لا كتابة حرّة.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Section title (icon-pill + title + " — hint")
// ─────────────────────────────────────────────────────────────

function SectionTitle({
  icon: Icon,
  iconTone = "brand",
  title,
  hint,
}: {
  icon: ComponentType<{ size?: number }>;
  iconTone?: "brand" | "gold";
  title: string;
  hint?: string;
}) {
  const cls =
    iconTone === "gold"
      ? "bg-[#F4ECDC] text-[#B08D57]"
      : "bg-brand-50 text-brand-500";
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="font-display flex items-center gap-2.5 text-[15px] font-bold text-surface-900">
        <span className={`grid h-[26px] w-[26px] place-items-center rounded-md ${cls}`}>
          <Icon size={14} />
        </span>
        {title}
      </h2>
      {hint ? <span className="text-[12px] text-surface-500">— {hint}</span> : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Asset card (smaller, 4 in a row)
// ─────────────────────────────────────────────────────────────

function AssetCard({
  to,
  tone,
  icon: Icon,
  title,
  value,
  unit,
  sub,
}: {
  to: string;
  tone: AssetTone;
  icon: ComponentType<{ size?: number }>;
  title: string;
  value: number;
  unit: string;
  sub: React.ReactNode;
}) {
  const t = ASSET_TONE[tone];
  return (
    <Link
      to={to}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-surface-300 bg-white px-5 pb-4 pt-4 shadow-soft-green transition-all hover:-translate-y-0.5 hover:border-surface-300 hover:shadow-lift-green"
    >
      <span className={`inv-asset-strip ${tone} absolute inset-x-0 top-0 h-[3px]`} aria-hidden />
      <div className="mb-3.5 flex items-start justify-between gap-2.5">
        <span className={`grid h-9 w-9 place-items-center rounded-[10px] ${t.iconBg} ${t.iconFg}`}>
          <Icon size={20} />
        </span>
        <span
          className={`grid h-[26px] w-[26px] place-items-center rounded-md bg-[#EDF1EE] text-surface-500 transition-all ${t.arrowHover}`}
        >
          <ArrowLeft size={14} />
        </span>
      </div>
      <div className="text-[13px] font-medium text-surface-500">{title}</div>
      <div className="font-display mt-1.5 flex items-baseline gap-1.5 text-[30px] font-extrabold leading-none tracking-tight text-surface-900 tabular-nums">
        {value}
        <span className="text-[14px] font-medium text-surface-500">{unit}</span>
      </div>
      <div className="mt-1.5 text-[11.5px] text-surface-500">{sub}</div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────
// Consumable card (larger, 2 in a row, with status badge)
// ─────────────────────────────────────────────────────────────

function ConsCard({
  to,
  tone,
  icon: Icon,
  title,
  value,
  unit,
  sub,
  badge,
}: {
  to: string;
  tone: ConsTone;
  icon: ComponentType<{ size?: number }>;
  title: string;
  value: number;
  unit: string;
  sub: string;
  badge: string | null;
}) {
  const t = CONS_TONE[tone];
  return (
    <Link
      to={to}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-surface-300 bg-white px-5 pb-4 pt-4 shadow-soft-green transition-all hover:-translate-y-0.5 hover:border-surface-300 hover:shadow-lift-green"
    >
      <span className={`inv-cons-strip ${tone} absolute inset-x-0 top-0 h-[3px]`} aria-hidden />
      <div className="mb-3.5 flex items-start justify-between gap-2.5">
        <span className={`grid h-10 w-10 place-items-center rounded-[11px] ${t.iconBg} ${t.iconFg}`}>
          <Icon size={22} />
        </span>
        {badge ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${t.badge}`}
          >
            <span
              className={`h-[6px] w-[6px] rounded-full ${
                tone === "crit" ? "bg-red-500" : tone === "warn" ? "bg-amber-500" : "bg-brand-400"
              }`}
            />
            {badge}
          </span>
        ) : (
          <ArrowLeft size={16} className="text-surface-500 transition-colors group-hover:text-brand-500" />
        )}
      </div>
      <div className="text-[13px] font-medium text-surface-500">{title}</div>
      <div className="font-display mt-1.5 flex items-baseline gap-2 text-[32px] font-extrabold leading-none tracking-tight text-surface-900 tabular-nums">
        {value}
        <span className="text-[16px] font-medium text-surface-500">{unit}</span>
      </div>
      <div className="mt-1.5 text-[12px] text-surface-500">{sub}</div>
    </Link>
  );
}

