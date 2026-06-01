import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Send,
  Siren,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import { createDReport, listDCenters, listDReports } from "../api/dReports";
import { getWorkHours } from "../api/workHours";
import { useAuth } from "../auth/useAuth";
import { BackgroundShape } from "../components/BackgroundShape";
import { Button } from "../components/Button";
import { Loader } from "../components/Loader";
import { LocationPicker } from "../components/LocationPicker";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { INCIDENT_TYPES } from "../constants/enums";
import {
  CITIES,
  CLASS_MAIN_BY_TYPE,
  CONTACT_METHODS,
  JAZAN_DISTRICTS,
  RECEIVING_ENTITIES,
  REGION_FIXED,
  SUB_TYPES_BY_TYPE,
} from "../pages/incidents/IncidentForm";
import type {
  DCenter,
  DReport,
  DReportInput,
  IncidentType,
  WorkHours,
} from "../types/models";

// ─────────────────────────── shared shell ───────────────────────────

function DShell({
  user,
  onLogout,
  children,
  workHours,
}: {
  user: { display_name?: string; call_sign?: string | null; number?: number | null } | null;
  onLogout: () => void;
  children: React.ReactNode;
  workHours: WorkHours | null;
}) {
  return (
    <div className="relative isolate min-h-screen">
      <BackgroundShape
        className="fixed -bottom-40 -right-40 h-[900px] w-[900px]"
        mask="/shape-ksa.webp"
        color="#2D6A4F"
        opacity={0.06}
        zIndex={-1}
      />

      {/* الهيدر الموحّد (نظام تصميم إنجاز · القسم الرابع) */}
      <header className="sticky top-0 z-40 border-b border-surface-300 bg-white">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-5 md:px-6">
          <div className="flex min-w-0 items-center gap-3 border-e border-surface-300 pe-4">
            <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-base font-black text-[#b08d57]">
              د
              <span className="pointer-events-none absolute inset-1 rounded-[6px] border border-dashed border-[#b08d57]/60" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-surface-900">
                نظام إنجاز · لوحة د
              </p>
              <p className="truncate text-[11px] text-surface-500">
                {user?.call_sign || (user?.number != null ? `د${user.number}` : "د")} — تسجيل البلاغات
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600">
              <Clock size={13} className="text-brand-700" />
              الدوام:
              <b className="tabular-nums text-surface-900">{workHours?.start_time ?? "--:--"}</b>
              ←
              <b className="tabular-nums text-surface-900">{workHours?.end_time ?? "--:--"}</b>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-full border border-surface-300 bg-white py-1 pe-3 ps-1 sm:flex">
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-black text-[#b08d57]">
                {(user?.display_name || "د").trim().charAt(0) || "د"}
              </div>
              <div className="text-start leading-tight">
                <p className="text-xs font-bold text-surface-900">
                  {user?.display_name || (user?.call_sign ?? "د")}
                </p>
                <p className="text-[10px] text-surface-500">مدير الإدارة</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-300 bg-white text-surface-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="injaz-surface min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-5 md:px-6 md:py-6">
        <div className="mx-auto w-full max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}

// ─────────────────────────── page (mode = list | new) ───────────────────────────

export function DReportsPage() {
  const { loading, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"list" | "new">("list");
  const [centers, setCenters] = useState<DCenter[]>([]);
  const [workHours, setWorkHours] = useState<WorkHours | null>(null);

  const loadShellData = useCallback(async () => {
    try {
      const [cs, wh] = await Promise.all([listDCenters(), getWorkHours()]);
      setCenters(cs);
      setWorkHours(wh);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تحميل البيانات");
    }
  }, []);

  useEffect(() => {
    if (authenticated && user?.kind === "app" && user.role === "daal") {
      void loadShellData();
    }
  }, [authenticated, user, loadShellData]);

  if (loading) return <Loader fullPage />;
  if (!authenticated) return <Navigate to="/login" replace />;
  if (user?.kind !== "app" || user.role !== "daal") {
    return <Navigate to="/welcome" replace />;
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <DShell user={user} onLogout={handleLogout} workHours={workHours}>
      {mode === "list" ? (
        <ReportsListView
          centers={centers}
          workHours={workHours}
          onNew={() => setMode("new")}
        />
      ) : (
        <ReportFormView
          centers={centers}
          workHours={workHours}
          onCancel={() => setMode("list")}
          onSaved={() => setMode("list")}
        />
      )}
    </DShell>
  );
}

// ─────────────────────────── reports list view ───────────────────────────

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ar-EG", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function typeBadgeClass(t: IncidentType): string {
  if (t === "إطفاء") return "bg-red-50 text-red-700 ring-red-200";
  if (t === "إنقاذ") return "bg-blue-50 text-blue-700 ring-blue-200";
  return "bg-amber-50 text-amber-700 ring-amber-200";
}

function ReportsListView({
  centers,
  workHours,
  onNew,
}: {
  centers: DCenter[];
  workHours: WorkHours | null;
  onNew: () => void;
}) {
  const [reports, setReports] = useState<DReport[]>([]);
  const [centerFilter, setCenterFilter] = useState<number | "all">("all");
  const [days, setDays] = useState<number>(7);
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await listDReports({
        center_id: centerFilter === "all" ? undefined : centerFilter,
        days,
      });
      setReports(r);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تحميل البلاغات");
    } finally {
      setRefreshing(false);
    }
  }, [centerFilter, days]);

  useEffect(() => { void reload(); }, [reload]);

  const counts = useMemo(() => {
    const pending = reports.filter((r) => r.status === "غير مكتمل").length;
    const done = reports.filter((r) => r.status === "مكتمل").length;
    return { total: reports.length, pending, done };
  }, [reports]);

  return (
    <div className="space-y-5">
      {/* رأس الصفحة */}
      <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-[#52B788] to-[#1B4332]" />
        <div className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-[#2D6A4F]/[0.06]" aria-hidden />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#2D6A4F] to-[#1B4332] text-white shadow-md">
              <Siren size={20} />
            </span>
            <div>
              <h1 className="text-base font-extrabold text-surface-900">بلاغات مراكزي</h1>
              <p className="text-xs text-surface-500">
                {centers.length > 0
                  ? `أنت مسؤول عن ${centers.length} مركز — ${centers.map((c) => c.username).join(" · ")}`
                  : "لم تُربط أي مراكز بحسابك بعد — راجع الأدمن"}
              </p>
            </div>
          </div>
          <Button onClick={onNew} disabled={centers.length === 0}>
            <Plus size={16} /> تسجيل بلاغ جديد
          </Button>
        </div>

        {/* عدّاد سريع */}
        <div className="relative z-10 mt-4 flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1 font-bold text-surface-700 tabular-nums">
            <Bell size={12} /> {counts.total} بلاغ
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 font-bold text-amber-700 ring-1 ring-inset ring-amber-200 tabular-nums">
            <Clock size={12} /> {counts.pending} بانتظار
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 font-bold text-brand-700 ring-1 ring-inset ring-brand-200 tabular-nums">
            <CheckCircle2 size={12} /> {counts.done} أُكمل
          </span>
        </div>
      </section>

      {/* الفلاتر */}
      <section className="rounded-2xl border border-surface-300 bg-white p-3 shadow-soft-green">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-surface-300 bg-white p-1">
            <button
              type="button"
              onClick={() => setCenterFilter("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                centerFilter === "all" ? "bg-brand-700 text-white" : "text-surface-500 hover:bg-brand-50"
              }`}
            >
              الكل
            </button>
            {centers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCenterFilter(c.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  centerFilter === c.id ? "bg-brand-700 text-white" : "text-surface-500 hover:bg-brand-50"
                }`}
              >
                {c.username}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1">
              {[1, 7, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDays(n)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    days === n ? "bg-brand-700 text-white" : "text-surface-500 hover:bg-brand-50"
                  }`}
                >
                  {n === 1 ? "اليوم" : n === 7 ? "7 أيام" : "30 يوم"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void reload()}
              className="rounded-lg border border-surface-300 bg-white p-2 text-surface-600 hover:bg-surface-100"
              title="تحديث"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
      </section>

      {/* القائمة */}
      {reports.length === 0 ? (
        <section className="rounded-2xl border border-surface-300 bg-white p-10 text-center shadow-soft-green">
          <p className="text-sm text-surface-500">لا توجد بلاغات لهذه الفترة. اضغط «تسجيل بلاغ جديد» للبدء.</p>
        </section>
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <ReportRow key={r.id} report={r} workHours={workHours} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReportRow({ report, workHours }: { report: DReport; workHours: WorkHours | null }) {
  const isInjaz = report.routed_to_role === "injaz";
  return (
    <article className="flex flex-wrap items-center gap-3 rounded-xl border border-surface-300 bg-white p-3 shadow-soft-green transition-colors hover:border-brand-300">
      {/* بطاقة المركز */}
      <div className="flex min-w-[110px] items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-[11px] font-extrabold text-brand-700">
          {report.center_call_sign || `م${report.center_id}`}
        </span>
      </div>

      {/* الجوهر */}
      <div className="flex-1 leading-tight">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${typeBadgeClass(report.incident_type)}`}>
            {report.incident_type}
          </span>
          {report.district ? (
            <span className="inline-flex items-center gap-1 text-xs text-surface-700">
              <MapPin size={11} className="text-brand-700" /> {report.district}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 text-[11px] text-surface-500">
            <Calendar size={11} /> {shortDate(report.occurred_at)}
          </span>
          {report.team ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-100 px-2 py-0.5 text-[10px] font-bold text-surface-700">
              <Users size={11} /> الفرقة {report.team}
            </span>
          ) : null}
        </div>
        {report.description ? (
          <p className="mt-1 truncate text-xs text-surface-500">{report.description}</p>
        ) : null}
      </div>

      {/* التوجيه */}
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
            isInjaz
              ? "bg-brand-50 text-brand-700 ring-brand-200"
              : "bg-blue-50 text-blue-700 ring-blue-200"
          }`}
          title={
            workHours
              ? `الدوام ${workHours.start_time} ← ${workHours.end_time}`
              : "حسب إعدادات الدوام"
          }
        >
          <Send size={11} /> وُجِّه لـ{report.routed_to_label}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
            report.status === "مكتمل"
              ? "bg-brand-50 text-brand-700 ring-brand-200"
              : "bg-amber-50 text-amber-700 ring-amber-200"
          }`}
        >
          {report.status === "مكتمل" ? (
            <>
              <CheckCircle2 size={11} /> أُكمل
            </>
          ) : (
            <>
              <Clock size={11} /> بانتظار
            </>
          )}
        </span>
      </div>
    </article>
  );
}

// ─────────────────────────── new report form ───────────────────────────

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function inWorkHours(when: string, wh: WorkHours | null): boolean {
  if (!wh) return true;
  return wh.start_time <= when && when < wh.end_time;
}

// Internal helper — matches the SubHeader pattern used in the إنجاز incident form
// so the same "إجراءات تلقي البلاغ" card looks identical here.
function SubHeader({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-2 border-b border-surface-200 pb-1 text-xs font-bold uppercase tracking-wider text-surface-500">
      {children}
    </h3>
  );
}

function nowIsoLocalMinute(): string {
  // "YYYY-MM-DDTHH:MM" — local, suitable for <input type="datetime-local" />.
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function ReportFormView({
  centers,
  workHours,
  onCancel,
  onSaved,
}: {
  centers: DCenter[];
  workHours: WorkHours | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  // ─── د-specific ───
  const [centerId, setCenterId] = useState<number | "">(centers[0]?.id ?? "");
  const [movementTime, setMovementTime] = useState<string>("");
  const [arrivalTime, setArrivalTime] = useState<string>("");
  const [returnTime, setReturnTime] = useState<string>("");

  // ─── Section 1 — top grid ───
  const [incidentType, setIncidentType] = useState<IncidentType>("إطفاء");
  const [subTypeCode, setSubTypeCode] = useState<string>("");
  const [receivingEntity, setReceivingEntity] = useState<string>("");
  const [occurredAt, setOccurredAt] = useState<string>(nowIsoLocalMinute());
  const [reportDateHijri, setReportDateHijri] = useState<string>("");

  // ─── Section 1 — location ───
  const [city, setCity] = useState<string>("جازان");
  const [governorate, setGovernorate] = useState<string>("");
  const [locationCenter, setLocationCenter] = useState<string>("");
  const [district, setDistrict] = useState<string>("");
  const [mainStreet, setMainStreet] = useState<string>("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // ─── Section 1 — reporter info ───
  const [reporterName, setReporterName] = useState<string>("");
  const [reporterNationality, setReporterNationality] = useState<string>("");
  const [reporterAge, setReporterAge] = useState<string>("");
  const [reporterId, setReporterId] = useState<string>("");
  const [reporterWorkplace, setReporterWorkplace] = useState<string>("");
  const [contactMethod, setContactMethod] = useState<string>("هاتف");
  const [contactPhone, setContactPhone] = useState<string>("");

  // ─── Section 1 — مضمون البلاغ ───
  const [description, setDescription] = useState<string>("");

  const [reportTime] = useState(nowHHMM());   // auto, display-only
  const [submitting, setSubmitting] = useState(false);

  const subOptions = SUB_TYPES_BY_TYPE[incidentType] ?? [];
  const hasSubOptions = subOptions.length > 0;
  const classMain = CLASS_MAIN_BY_TYPE[incidentType];
  // For جازان we show the curated district dropdown; for any other city, free text.
  const isJazanCity = city === "جازان";

  const willRouteTo: "injaz" | "wajib" = inWorkHours(reportTime, workHours) ? "injaz" : "wajib";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!centerId) {
      toast.error("اختر المركز المعني");
      return;
    }
    if (!district.trim()) {
      toast.error("اختر/أدخل حيّ البلاغ");
      return;
    }
    setSubmitting(true);
    try {
      const payload: DReportInput = {
        // د-specific
        center_id: Number(centerId),
        movement_time: movementTime || null,
        arrival_time: arrivalTime || null,
        return_time: returnTime || null,
        // Section 1
        incident_type: incidentType,
        sub_type_code: subTypeCode || null,
        receiving_entity: receivingEntity || null,
        occurred_at: occurredAt ? new Date(occurredAt).toISOString() : null,
        report_date_hijri: reportDateHijri || null,
        district: district.trim(),
        city: city || null,
        governorate: governorate || null,
        location_center: locationCenter || null,
        main_street: mainStreet || null,
        latitude,
        longitude,
        reporter_name: reporterName || null,
        reporter_nationality: reporterNationality || null,
        reporter_age: reporterAge || null,
        reporter_id: reporterId || null,
        reporter_workplace: reporterWorkplace || null,
        contact_method: contactMethod || null,
        contact_phone: contactPhone || null,
        description: description.trim(),
      };
      const saved = await createDReport(payload);
      toast.success(`تم تسجيل البلاغ — وُجِّه لـ${saved.routed_to_label}`);
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر حفظ البلاغ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-[#52B788] to-[#1B4332]" />
        <div className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-[#2D6A4F]/[0.06]" aria-hidden />
        <div className="relative z-10 mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#2D6A4F] to-[#1B4332] text-white shadow-md">
              <Bell size={20} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-surface-900">تسجيل بلاغ جديد — إجراءات تلقي البلاغ</h2>
              <p className="text-xs text-surface-500">
                نفس بطاقة إنجاز · وقت البلاغ ساعة النظام · الفرقة من تكميل اليوم · التوجيه يحسب من الدوام.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            title="إغلاق وعودة للقائمة"
            className="rounded-lg border border-surface-300 bg-white p-2 text-surface-600 hover:bg-surface-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          {/* المركز (د-specific — يحدِّد التبعية والفرقة تلقائياً) */}
          <SelectField
            label="المركز المعني"
            value={centerId === "" ? "" : String(centerId)}
            onChange={(e) => setCenterId(e.target.value ? Number(e.target.value) : "")}
            placeholder="اختر المركز"
            options={centers.map((c) => ({
              value: String(c.id),
              label: `${c.username}${c.center_name ? ` — ${c.center_name}` : ""}`,
            }))}
          />

          {/* الترتيب: النوع → النوع الفرعي → الرموز → جهة البلاغ → الأوقات */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SelectField
              label="نوع الحادث"
              value={incidentType}
              onChange={(e) => {
                setIncidentType(e.target.value as IncidentType);
                setSubTypeCode("");
              }}
              options={INCIDENT_TYPES.map((t) => ({ value: t, label: t }))}
            />
            <SelectField
              label="نوع الحادث الفرعي"
              value={subTypeCode}
              onChange={(e) => setSubTypeCode(e.target.value)}
              placeholder={hasSubOptions ? "اختر النوع الفرعي" : "لا توجد أنواع فرعية لهذا النوع"}
              options={subOptions.map((st) => ({ value: st.code, label: `${st.label} (${st.code})` }))}
              disabled={!hasSubOptions}
            />
            <TextField
              label="رمز التصنيف الرئيسي (تلقائي حسب النوع)"
              value={classMain}
              onChange={() => undefined}
              disabled
            />
            <TextField
              label={hasSubOptions ? "رمز التصنيف الفرعي (تلقائي)" : "رمز التصنيف الفرعي"}
              value={subTypeCode}
              onChange={(e) => setSubTypeCode(e.target.value)}
              disabled={hasSubOptions}
            />
            <SelectField
              label="جهة تلقي البلاغ"
              value={receivingEntity}
              onChange={(e) => setReceivingEntity(e.target.value)}
              placeholder="اختر الجهة"
              options={RECEIVING_ENTITIES.map((r) => ({ value: r, label: r }))}
            />
            <TextField
              label="وقت وقوع الحادث"
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
            <TextField
              label="تاريخ البلاغ (هجري)"
              value={reportDateHijri}
              onChange={(e) => setReportDateHijri(e.target.value)}
              placeholder="yyyy-mm-dd"
            />
            <TextField
              label="وقت البلاغ (تلقائي)"
              type="time"
              value={reportTime}
              onChange={() => undefined}
              disabled
            />
          </div>

          {/* موقع الحادث */}
          <SubHeader>موقع الحادث</SubHeader>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <TextField label="المنطقة" value={REGION_FIXED} onChange={() => undefined} disabled />
            <SelectField
              label="المدينة"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setDistrict("");   // قوائم الأحياء تختلف باختلاف المدينة
              }}
              placeholder="اختر المدينة"
              options={CITIES.map((c) => ({ value: c, label: c }))}
            />
            <TextField
              label="المحافظة"
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
            />
            <TextField
              label="المركز"
              value={locationCenter}
              onChange={(e) => setLocationCenter(e.target.value)}
            />
            {isJazanCity ? (
              <SelectField
                label="الحي"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="اختر الحي"
                options={JAZAN_DISTRICTS.map((d) => ({ value: d, label: d }))}
              />
            ) : (
              <TextField label="الحي" value={district} onChange={(e) => setDistrict(e.target.value)} />
            )}
            <TextField
              label="الشارع الرئيسي"
              value={mainStreet}
              onChange={(e) => setMainStreet(e.target.value)}
            />
          </div>

          {/* الموقع الجغرافي */}
          <SubHeader>الموقع الجغرافي</SubHeader>
          <div className="rounded-xl border border-surface-300 bg-surface-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-surface-900">
                <MapPin size={16} className="text-brand-700" />
                {latitude != null && longitude != null ? (
                  <span className="tabular-nums">
                    {latitude.toFixed(6)}, {longitude.toFixed(6)}
                  </span>
                ) : (
                  <span className="text-surface-500">لم يُحدَّد بعد</span>
                )}
              </div>
              <div className="flex gap-2">
                {latitude != null && longitude != null ? (
                  <button
                    type="button"
                    onClick={() => { setLatitude(null); setLongitude(null); }}
                    className="inline-flex items-center gap-1 rounded-lg border border-surface-300 bg-white px-2.5 py-1 text-xs font-bold text-surface-500 hover:bg-surface-100"
                  >
                    <X size={12} /> مسح
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50"
                >
                  <MapPin size={12} /> تحديد على الخريطة
                </button>
              </div>
            </div>
          </div>

          {/* معلومات المُبلِّغ */}
          <SubHeader>معلومات المُبلِّغ</SubHeader>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField label="الاسم" value={reporterName} onChange={(e) => setReporterName(e.target.value)} />
            <TextField label="الجنسية" value={reporterNationality} onChange={(e) => setReporterNationality(e.target.value)} />
            <TextField label="العمر" type="number" min={0} value={reporterAge} onChange={(e) => setReporterAge(e.target.value)} />
            <TextField label="رقم الهوية" value={reporterId} onChange={(e) => setReporterId(e.target.value)} />
            <TextField label="جهة العمل" value={reporterWorkplace} onChange={(e) => setReporterWorkplace(e.target.value)} />
            <SelectField
              label="وسيلة البلاغ"
              value={contactMethod}
              onChange={(e) => setContactMethod(e.target.value)}
              options={CONTACT_METHODS.map((m) => ({ value: m, label: m }))}
            />
            <TextField label="رقم هاتف الاتصال" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </div>

          {/* مضمون البلاغ */}
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-surface-900">مضمون البلاغ</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="ملخّص ما رواه المُبلِّغ — يُكمل مدير المركز / واجب بقية التفاصيل"
              className="rounded-md border border-surface-300 bg-white px-3 py-2 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </label>

          {/* الأوقات الميدانية (د) */}
          <SubHeader>الأوقات الميدانية (إضافة د)</SubHeader>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <TextField label="وقت التحرّك" type="time" value={movementTime} onChange={(e) => setMovementTime(e.target.value)} />
            <TextField label="وقت الوصول" type="time" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value)} />
            <TextField label="وقت العودة" type="time" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} />
          </div>

          {/* معاينة التوجيه */}
          <div
            className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              willRouteTo === "injaz"
                ? "border-brand-200 bg-brand-50 text-brand-800"
                : "border-blue-200 bg-blue-50 text-blue-800"
            }`}
          >
            <AlertTriangle size={14} className={willRouteTo === "injaz" ? "text-brand-700" : "text-blue-700"} />
            <span>
              وقت البلاغ <b className="tabular-nums">{reportTime}</b> {workHours ? `(الدوام ${workHours.start_time}–${workHours.end_time})` : ""} →
              سيُوجَّه لـ<b>{willRouteTo === "injaz" ? "إنجاز (مدير المركز)" : "واجب"}</b>
            </span>
          </div>
        </div>

        <div className="relative z-10 mt-4 flex justify-end gap-2 border-t border-surface-200 pt-3">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            <ArrowRight size={14} /> رجوع
          </Button>
          <Button type="submit" loading={submitting}>
            <CheckCircle2 size={14} /> حفظ البلاغ
          </Button>
        </div>
      </section>

      <LocationPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        initialLat={latitude}
        initialLng={longitude}
        onConfirm={(lat, lng) => { setLatitude(lat); setLongitude(lng); }}
      />
    </form>
  );
}
