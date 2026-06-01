import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Plus,
  Search,
  ShieldCheck,
  Truck,
  User as UserIcon,
  Wrench,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { fetchDashboardStats } from "../../api/dashboard";
import { listVehicles } from "../../api/vehicles";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import {
  VEHICLE_STATUS_OPTIONS,
  VehicleIcon,
  saudiPlateParts,
  statusKey,
  statusLabel,
  typeCategory,
  typeChipLabel,
} from "./vehicleVisuals";
import { VEHICLE_TYPES } from "../../constants/enums";
import type { DashboardStats } from "../../types/dashboard";
import type { VehicleSummary } from "../../types/models";

const PAGE_SIZE = 24;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function VehiclesListPage() {
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [stats, setStats] = useState<DashboardStats["vehicles"] | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters (client-side once page is loaded)
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [line, setLine] = useState("");

  useEffect(() => {
    fetchDashboardStats()
      .then((s) => setStats(s.vehicles))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listVehicles({ page: 1, page_size: PAGE_SIZE });
      setVehicles(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل المركبات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (type && v.type !== type) return false;
      if (status && v.status !== status) return false;
      if (line && v.line !== line) return false;
      if (needle) {
        if (
          !v.plate_number.toLowerCase().includes(needle) &&
          !v.type.toLowerCase().includes(needle) &&
          !(v.driver_name ?? "").toLowerCase().includes(needle)
        )
          return false;
      }
      return true;
    });
  }, [vehicles, q, type, status, line]);

  // Group filtered by line for the two sections (الأول + الثاني)
  const groupedByLine = useMemo(() => {
    const first = filtered.filter((v) => v.line === "الأول");
    const second = filtered.filter((v) => v.line === "الثاني");
    return { first, second };
  }, [filtered]);

  const total = stats?.total ?? 0;
  const inService = stats?.by_status?.["في الخدمة"] ?? 0;
  const maintenance = stats?.by_status?.["صيانة"] ?? 0;
  const outOfService = stats?.by_status?.["خارج الخدمة"] ?? 0;

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
              <Truck size={20} />
            </span>
            المركبات
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            إدارة جاهزية المركبات · الصيانة · الفحوص الفنية · العهدة
          </p>
        </div>
        <Link to="/vehicles/new">
          <Button>
            <Plus size={14} /> إضافة مركبة
          </Button>
        </Link>
      </header>

      {/* Stat cards (4) — total / ready / broken / maint with colored top stripe */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatTile tone="total"  label="إجمالي المركبات" value={total}         icon={Truck} />
        <StatTile tone="ready"  label="جاهزة للعمل"     value={inService}     icon={ShieldCheck} />
        <StatTile tone="broken" label="عطلانة"          value={outOfService}  icon={AlertTriangle} />
        <StatTile tone="maint"  label="في الصيانة"      value={maintenance}   icon={Wrench} />
      </section>

      {/* Filter bar */}
      <section className="flex flex-wrap items-center gap-2.5">
        <div className="flex h-10 min-w-[240px] max-w-sm flex-1 items-center gap-2 rounded-lg border border-surface-300 bg-white px-3">
          <Search size={14} className="text-surface-500" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث بالرقم أو اللوحة أو السائق…"
            className="w-full border-0 bg-transparent text-sm text-surface-900 placeholder:text-surface-400 focus:outline-none"
          />
        </div>
        <FilterSelect
          label="النوع"
          value={type}
          onChange={setType}
          options={[{ value: "", label: "كل الأنواع" }, ...VEHICLE_TYPES.map((t) => ({ value: t, label: t }))]}
        />
        <FilterSelect
          label="الحالة"
          value={status}
          onChange={setStatus}
          options={[{ value: "", label: "كل الحالات" }, ...VEHICLE_STATUS_OPTIONS]}
        />
        <FilterSelect
          label="الخط"
          value={line}
          onChange={setLine}
          options={[
            { value: "", label: "كل الخطوط" },
            { value: "الأول", label: "الخط الأول" },
            { value: "الثاني", label: "الخط الثاني" },
          ]}
        />
        <span className="ms-auto text-xs text-surface-500">
          عرض <b className="text-surface-900">{filtered.length}</b> من{" "}
          <b className="text-surface-900">{vehicles.length}</b>
        </span>
      </section>

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-surface-300 bg-white px-6 py-14 text-center shadow-soft-green">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-500">
            <Truck size={28} />
          </div>
          <h3 className="text-base font-bold text-surface-900">لا توجد مركبات مطابقة</h3>
          <p className="mt-1 text-sm text-surface-500">جرّب تخفيف الفلاتر، أو أضف مركبة جديدة.</p>
          <div className="mt-4">
            <Link to="/vehicles/new">
              <Button>
                <Plus size={14} /> إضافة مركبة
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <LineSection
            title="الخط الأول · الاستجابة الأولى"
            vehicles={groupedByLine.first}
          />
          <LineSection
            title="الخط الثاني · الإسناد"
            vehicles={groupedByLine.second}
          />
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Components
// ─────────────────────────────────────────────────────────────

function StatTile({
  tone,
  label,
  value,
  icon: Icon,
}: {
  tone: "total" | "ready" | "broken" | "maint";
  label: string;
  value: number | string;
  icon: typeof Truck;
}) {
  const iconCls =
    tone === "broken"
      ? "bg-amber-50 text-amber-500"
      : tone === "maint"
        ? "bg-red-50 text-red-500"
        : tone === "ready"
          ? "bg-brand-50 text-brand-400"
          : "bg-brand-50 text-brand-500";
  const valueCls =
    tone === "broken" ? "text-amber-500" : tone === "maint" ? "text-red-500" : "text-surface-900";
  return (
    <article className="relative flex items-center gap-3.5 overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-4 shadow-soft-green transition-all hover:-translate-y-0.5 hover:shadow-lift-green">
      <span className={`veh-stat-strip ${tone}`} aria-hidden />
      <div className={`grid h-[46px] w-[46px] flex-none place-items-center rounded-[11px] ${iconCls}`}>
        <Icon size={22} />
      </div>
      <div className="min-w-0">
        <div className="mb-1 text-xs font-medium text-surface-500">{label}</div>
        <div className={`font-display text-[30px] font-extrabold leading-none tabular-nums tracking-tight ${valueCls}`}>
          {value}
        </div>
      </div>
    </article>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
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
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function LineSection({ title, vehicles }: { title: string; vehicles: VehicleSummary[] }) {
  if (vehicles.length === 0) return null;
  const ready = vehicles.filter((v) => v.status === "في الخدمة").length;
  const broken = vehicles.filter((v) => v.status === "خارج الخدمة").length;
  const maint = vehicles.filter((v) => v.status === "صيانة").length;
  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between px-0.5">
        <h2 className="font-display flex items-center gap-2.5 text-[14px] font-bold text-surface-700">
          <span className="h-[18px] w-1 rounded-sm bg-[#B08D57]" aria-hidden />
          {title}
        </h2>
        <span className="text-[11.5px] text-surface-500">
          <b className="text-surface-700 font-bold">{vehicles.length}</b> مركبات
          {" · "}
          <b className="text-surface-700 font-bold">{ready}</b> جاهزة
          {broken > 0 ? (
            <>
              {" · "}
              <b className="text-surface-700 font-bold">{broken}</b> عطلانة
            </>
          ) : null}
          {maint > 0 ? (
            <>
              {" · "}
              <b className="text-surface-700 font-bold">{maint}</b> في الصيانة
            </>
          ) : null}
        </span>
      </header>
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {vehicles.map((v) => (
          <VehicleCard key={v.id} v={v} />
        ))}
      </div>
    </section>
  );
}

function VehicleCard({ v }: { v: VehicleSummary }) {
  const sk = statusKey(v.status);
  const cat = typeCategory(v.type);
  return (
    <Link
      to={`/vehicles/${v.id}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-surface-300 bg-white shadow-soft-green transition-all hover:-translate-y-0.5 hover:border-surface-300 hover:shadow-lift-green"
    >
      {/* Status stripe (3px) */}
      <span className={`absolute inset-x-0 top-0 z-10 h-[3px] veh-card-strip ${sk}`} aria-hidden />
      {/* Status tag (top-end corner) */}
      <span className={`veh-status-tag ${sk} absolute end-4 top-3.5 z-10`}>
        <span className="d" /> {statusLabel(v.status)}
      </span>

      {/* Top — icon + identity */}
      <div className="relative flex items-stretch gap-3 border-b border-dashed border-surface-300 px-4 pb-3 pt-3.5">
        <div className={`veh-icon-box size-md ${sk} flex-none`}>
          <VehicleIcon type={v.type} size={32} />
        </div>
        <div className="min-w-0 flex-1 ps-2 pe-20">
          <div className="font-display truncate text-[18px] font-bold leading-tight text-surface-900">
            {v.type}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-surface-500">
            <span className={`veh-type-chip ${cat}`}>{typeChipLabel(cat)}</span>
            <span className="truncate">الخط {v.line}</span>
          </div>
        </div>
      </div>

      {/* Saudi plate */}
      <div className="px-4 pb-1 pt-3.5">
        <SaudiPlate plate={v.plate_number} size="sm" />
      </div>

      {/* Body — meta + footer */}
      <div className="flex flex-col gap-2.5 px-4 pb-3.5 pt-3">
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-surface-300 bg-[#FAFCFB] px-3 py-2.5">
          <Meta
            icon={<UserIcon size={11} />}
            label="السائق"
            value={v.driver_name ?? "— لم يُسند"}
            muted={!v.driver_name}
          />
          <Meta
            icon={<Calendar size={11} />}
            label="آخر فحص"
            value={v.last_inspection_date ? formatDate(v.last_inspection_date) : "—"}
            muted={!v.last_inspection_date}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-surface-500">
          <span className="inline-flex items-center gap-1.5">
            <Wrench size={11} className="text-surface-500" />
            {v.open_maintenance_count > 0 ? (
              <>
                صيانة مفتوحة{" "}
                <b className="text-surface-700 font-semibold">{v.open_maintenance_count}</b>
              </>
            ) : (
              <>لا صيانة مفتوحة</>
            )}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-brand-500">
            التفاصيل
            <ArrowLeft
              size={12}
              className="transition-transform group-hover:-translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

function Meta({
  icon,
  label,
  value,
  muted = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5 text-[10.5px] text-surface-500">
        <span className="text-surface-500">{icon}</span>
        {label}
      </span>
      <span
        className={`font-display truncate text-[13px] font-semibold ${
          muted ? "text-surface-500" : "text-surface-700"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Saudi plate component (3 letters + 4 digits, ar + en rows)
// ─────────────────────────────────────────────────────────────

export function SaudiPlate({ plate, size = "sm" }: { plate: string; size?: "sm" | "lg" }) {
  const { lettersAr, lettersEn, digitsAr, digitsEn } = saudiPlateParts(plate);
  return (
    <div className={`saudi-plate size-${size}`}>
      {/* DOM order: letters row, then digits row. In RTL grid columns: first col = end-side (right). */}
      <div className="pl-row">
        <div className="pl-ar">{lettersAr}</div>
        <div className="pl-en">{lettersEn}</div>
      </div>
      <div className="pl-row">
        <div className="pl-ar">{digitsAr}</div>
        <div className="pl-en">{digitsEn}</div>
      </div>
    </div>
  );
}
