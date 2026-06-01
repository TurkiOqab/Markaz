import {
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  Check,
  ClipboardList,
  Clock,
  Flame,
  Gauge,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { approveTakmeels, getRabeaCenters } from "../../api/rabea";
import type { RabeaCenter } from "../../api/rabea";
import { listLiveIndicators } from "../../api/intelligence";
import { getIncidentsSummary, listIncidents } from "../../api/incidents";
import type { IncidentsSummary, Incident, IndicatorValue } from "../../types/models";
import { useAuth } from "../../auth/useAuth";
import { allBalances } from "./rabeaBalance";

const SEV_HEX: Record<string, string> = {
  كارثي: "#A4373A",
  خطير: "#A4373A",
  متوسط: "#C77D2E",
  بسيط: "#2D6A4F",
};
function sevHex(sev: string | undefined): string {
  return SEV_HEX[sev ?? "متوسط"] ?? "#C77D2E";
}

const IND_COLOR_HEX: Record<string, string> = {
  green: "#2D6A4F",
  amber: "#C77D2E",
  red: "#A4373A",
};

const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
function todayLabel(): string {
  const d = new Date();
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "HH:MM" → minutes since midnight, or null. */
function toMinutes(hhmm: string | null): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}
/** minutes → "h:mm ص/م". */
function fromMinutes(total: number): string {
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const period = h24 < 12 ? "ص" : "م";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function RabeaHomePage() {
  const { user } = useAuth();
  const [centers, setCenters] = useState<RabeaCenter[] | null>(null);
  // All live indicators built for ربيع — routed by their chosen placement.
  const [indicators, setIndicators] = useState<IndicatorValue[]>([]);
  const [approving, setApproving] = useState(false);
  // Real incidents (hierarchical: the rabea's centers) — summary + recent list.
  const [incSummary, setIncSummary] = useState<IncidentsSummary | null>(null);
  const [recentIncidents, setRecentIncidents] = useState<Incident[]>([]);

  async function handleApprove() {
    if (!window.confirm("اعتماد تكاميل اليوم المرفوعة وإرسالها إلى عناد؟")) return;
    setApproving(true);
    try {
      const r = await approveTakmeels();
      toast.success(`تم اعتماد ${r.approved} تكميل`);
      const cs = await getRabeaCenters();
      setCenters(cs.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الاعتماد");
    } finally {
      setApproving(false);
    }
  }

  useEffect(() => {
    getRabeaCenters()
      .then((r) => setCenters(r.items))
      .catch(() => setCenters([]));
    listLiveIndicators()
      .then(setIndicators)
      .catch(() => setIndicators([]));
    getIncidentsSummary()
      .then(setIncSummary)
      .catch(() => setIncSummary(null));
    listIncidents({ page_size: 4 })
      .then((r) => setRecentIncidents(r.items))
      .catch(() => setRecentIncidents([]));
  }, []);

  // Each indicator renders where its builder placed it.
  const kpiIndicators = indicators.filter((i) => i.placement === "kpi");
  const comparisonIndicator = indicators.find((i) => i.placement === "comparison") ?? null;

  const callSign = user?.call_sign || (user?.number != null ? `ربيع ${user.number}` : "ربيع");

  if (centers === null) {
    return <p className="py-16 text-center text-surface-500">جارٍ التحميل…</p>;
  }

  const total = centers.length;
  const submittedCenters = centers.filter((c) => c.submitted);
  const submitted = submittedCenters.length;
  const percent = total ? Math.round((submitted / total) * 100) : 0;
  const pending = centers.filter((c) => !c.submitted);

  const incCenterLabel = (id: number | null | undefined): string => {
    if (id == null) return "—";
    const c = centers.find((x) => x.id === id);
    return c ? c.center_name || c.call_sign || c.username : `مركز ${id}`;
  };

  const balances = allBalances(centers);
  const deficits = balances.filter((b) => b.driverDeficit || b.otherDeficit);
  const ready = balances.filter((b) => !b.driverDeficit && !b.otherDeficit).length;
  const readinessPct = balances.length ? Math.round((ready / balances.length) * 100) : 0;

  const submitMinutes = submittedCenters
    .map((c) => toMinutes(c.submitted_at))
    .filter((m): m is number => m !== null);
  const avgSubmit =
    submitMinutes.length > 0
      ? fromMinutes(Math.round(submitMinutes.reduce((a, b) => a + b, 0) / submitMinutes.length))
      : null;

  // الموازنة: بنود النقص الفعلية لكل مركز
  const mozanaItems = deficits.flatMap((b) => {
    const center = b.center.center_name || b.center.call_sign || b.center.username;
    const rows: { center: string; text: string; value: string }[] = [];
    if (b.driverDeficit) rows.push({ center, text: "نقص سائقين", value: `${b.drivers} / 2` });
    if (b.otherDeficit) rows.push({ center, text: "نقص تخصصات", value: `${b.others} / 3` });
    return rows;
  });

  // الحلقة: محيط دائرة نصف قطرها 52
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const ringOffset = CIRC * (1 - percent / 100);

  return (
    <div className="space-y-4">
      {/* عنوان الصفحة */}
      <div>
        <h1 className="flex items-center gap-3 font-display text-[22px] font-bold tracking-tight text-surface-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <LayoutDashboard size={20} />
          </span>
          نظرة عامة — {callSign}
        </h1>
        <p className="mt-1 text-[12.5px] text-surface-500">
          ملخّص مراكز الشعبة وحالة التكميل · {todayLabel()}
        </p>
      </div>

      {/* تنبيه موازنة الموارد — يظهر فقط عند وجود نقص */}
      {mozanaItems.length > 0 ? (
        <div
          role="alert"
          className="relative grid grid-cols-[auto_1fr_auto] items-center gap-4 overflow-hidden rounded-xl border border-[#f0d9b3] bg-gradient-to-b from-[#fff7e8] to-[#FBF2E2] px-5 py-4 shadow-[0_6px_18px_-10px_rgba(199,125,46,.4)]"
        >
          <span className="rb-mozana-strip" aria-hidden />
          <span className="rb-mozana-glow" aria-hidden />
          <span className="rb-pulse relative z-[1] grid h-[42px] w-[42px] flex-none place-items-center rounded-[11px] bg-[#C77D2E] text-white shadow-[0_6px_14px_-6px_rgba(199,125,46,.5)]">
            <Scale size={22} />
          </span>
          <div className="relative z-[1] min-w-0">
            <div className="mb-1 flex items-center gap-2 font-display text-[14px] font-bold text-surface-900">
              تنبيه موازنة الموارد
              <span className="rounded-full bg-[#C77D2E] px-2.5 py-px text-[12px] font-extrabold tabular-nums text-white">
                {mozanaItems.length} بنود
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] text-surface-700">
              {mozanaItems.map((it, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <span className="h-[5px] w-[5px] rounded-full bg-[#C77D2E]" />
                  {it.center} — {it.text}
                  <b className="font-bold text-surface-900">{it.value}</b>
                </span>
              ))}
            </div>
          </div>
          <Link
            to="/operations/takmeel"
            className="relative z-[1] inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C77D2E] bg-[#C77D2E] px-4 py-2.5 text-[12.5px] font-bold text-white transition-colors hover:bg-[#b06d24]"
          >
            مراجعة الموازنة
            <ArrowLeft size={13} />
          </Link>
        </div>
      ) : null}

      {/* الصف العلوي: التكميل اليومي + المؤشّرات */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1.5fr_1fr]">
        {/* بطاقة التكميل اليومي */}
        <section className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-6 py-5 shadow-soft-green">
          <span className="rb-card-strip rb-strip-takmeel" aria-hidden />
          <span className="rb-glow-green" aria-hidden />

          <header className="relative z-[1] mb-4 flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[9px] bg-brand-50 text-brand-600">
              <ClipboardList size={18} />
            </span>
            <div>
              <h2 className="font-display text-[16px] font-bold text-surface-900">
                التكميل اليومي للمراكز
              </h2>
              <p className="text-[11.5px] text-surface-500">متابعة رفع التكميل من كل مركز</p>
            </div>
            {/* زر الاعتماد يظهر فقط عند اكتمال تكميل جميع المراكز */}
            {total > 0 && pending.length === 0 ? (
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="ms-auto inline-flex items-center gap-2 rounded-[10px] bg-gradient-to-b from-brand-500 to-brand-700 px-4 py-2.5 text-[12.5px] font-bold text-white shadow-soft-green transition-all hover:brightness-105 disabled:opacity-60"
              >
                <ShieldCheck size={14} className="text-[#B08D57]" />
                {approving ? "جارٍ الاعتماد…" : "اعتماد التكميل"}
              </button>
            ) : null}
          </header>

          <div className="relative z-[1] mb-3.5 grid grid-cols-[auto_1fr] items-center gap-6 border-b border-dashed border-surface-300 pb-6">
            {/* عند اكتمال جميع المراكز: علامة ✓ ضخمة — وإلا حلقة التقدّم */}
            {total > 0 && pending.length === 0 ? (
              <div className="rb-check-big" aria-label="اكتمل التكميل">
                <Check size={56} strokeWidth={3} />
              </div>
            ) : (
              <div className="rb-ring relative h-[116px] w-[116px] flex-none">
                <svg viewBox="0 0 120 120" className="h-full w-full">
                  <defs>
                    <linearGradient id="rb-takmeel-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#52B788" />
                      <stop offset="55%" stopColor="#2D6A4F" />
                      <stop offset="100%" stopColor="#B08D57" />
                    </linearGradient>
                  </defs>
                  <circle className="bg" cx="60" cy="60" r={R} fill="none" strokeWidth="8" />
                  <circle
                    className="fg"
                    cx="60"
                    cy="60"
                    r={R}
                    fill="none"
                    strokeWidth="8"
                    strokeDasharray={CIRC}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 grid place-items-center text-center">
                  <div>
                    <div className="font-display text-[26px] font-extrabold leading-none tabular-nums tracking-tight text-brand-700">
                      {submitted} / {total}
                    </div>
                    <div className="mt-1 text-[10.5px] text-surface-500">مراكز اكتمل</div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1 text-start">
              <span className="text-[12.5px] text-surface-500">نسبة الإنجاز</span>
              <div className="flex items-center gap-2.5">
                <span className="font-display text-[28px] font-extrabold leading-none tabular-nums tracking-tight text-brand-700">
                  {percent}%
                </span>
                {total > 0 && pending.length === 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-[11.5px] font-bold text-brand-700">
                    <Check size={12} /> بدون تأخّر
                  </span>
                ) : pending.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-700">
                    <Clock size={12} /> {pending.length} قيد الانتظار
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[12px] text-surface-500">
                {submitted === 0
                  ? "لم يصل أي تكميل بعد اليوم."
                  : pending.length === 0
                    ? "جميع المراكز رفعت التكميل."
                    : `${submitted} من ${total} مراكز رفعت التكميل.`}
                {avgSubmit ? (
                  <>
                    {" "}متوسط وقت التسليم: <b className="font-semibold text-surface-700">{avgSubmit}</b>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {/* صفوف المراكز */}
          {total === 0 ? (
            <p className="relative z-[1] py-4 text-center text-[13px] text-surface-500">
              لا توجد مراكز مرتبطة بحسابك
            </p>
          ) : (
            <div className="relative z-[1] flex flex-col gap-2">
              {centers.map((c) => {
                const name = c.center_name || c.call_sign || c.username;
                return (
                  <div
                    key={c.id}
                    className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-[10px] border border-surface-200 bg-[#FAFCFB] px-3.5 py-2.5 transition-colors hover:border-brand-100 hover:bg-brand-50"
                  >
                    <span
                      className={`grid h-[26px] w-[26px] flex-none place-items-center rounded-full text-white ${
                        c.submitted ? "bg-brand-500" : "bg-amber-500"
                      }`}
                    >
                      {c.submitted ? <Check size={14} /> : <Clock size={13} />}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-[13.5px] font-bold text-surface-900">
                        {name}
                        {c.call_sign ? (
                          <span className="mr-1.5 text-[11px] font-normal text-surface-400">
                            {c.call_sign}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11.5px] text-surface-500">
                        المسؤول: <b className="font-semibold text-surface-700">{c.manager_name}</b>
                        {c.is_substitute ? " · بديل" : ""}
                      </div>
                    </div>
                    <div className="font-mono text-[12px] text-surface-500">
                      {c.submitted && c.submitted_at ? (
                        <>رُفع <b className="font-bold text-surface-700">{c.submitted_at}</b></>
                      ) : (
                        "لم يُرفع"
                      )}
                    </div>
                    <Link
                      to={`/operations/takmeel?center=${c.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-300 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-surface-700 transition-colors hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700"
                    >
                      تفاصيل التكميل
                      <ArrowLeft size={11} />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          <div className="relative z-[1] mt-3 flex justify-end">
            <Link
              to="/operations/takmeel"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-brand-700 hover:text-brand-500"
            >
              عرض التفاصيل
              <ArrowLeft size={12} />
            </Link>
          </div>
        </section>

        {/* المؤشّرات الرئيسية */}
        <aside className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-6 py-5 shadow-soft-green">
          <span className="rb-card-strip rb-strip-ind" aria-hidden />
          <header className="mb-4 flex items-center gap-2.5 border-b border-dashed border-surface-300 pb-3.5">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-lg bg-[#F4ECDC] text-[#B08D57]">
              <Gauge size={16} />
            </span>
            <div>
              <h3 className="font-display text-[15px] font-bold text-surface-900">المؤشّرات الرئيسية</h3>
              <p className="text-[11.5px] text-surface-500">قياس أداء الشعبة الإجمالي</p>
            </div>
          </header>

          <div className="flex flex-col gap-5">
            {/* المؤشرات التي اختار الباني عرضها هنا (مكان العرض = المؤشرات الرئيسية) */}
            {kpiIndicators.length > 0 ? (
              kpiIndicators.map((ind) => (
                <LiveIndicatorKpi key={ind.indicator_id} indicator={ind} />
              ))
            ) : (
              <>
                {/* لا مؤشرات معروضة هنا بعد — اشتقاق احتياطي للجاهزية + خانات بانتظار البناء */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-surface-700">
                      <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-50 text-brand-600">
                        <ShieldCheck size={13} />
                      </span>
                      جاهزية الشعبة
                    </span>
                    <span className="font-display text-[22px] font-extrabold leading-none tabular-nums text-surface-900">
                      {readinessPct}
                      <span className="ms-1 text-[11px] font-medium text-surface-400">٪</span>
                    </span>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-full bg-surface-100">
                    <div className="rb-kpi-fill green h-full rounded-full" style={{ width: `${readinessPct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-surface-400">
                    <span>{ready} من {balances.length || 0} مركز مكتمل الموازنة · اشتقاق احتياطي</span>
                  </div>
                </div>
                <ComingSoonKpi icon={Zap} tone="blue" label="متوسط الاستجابة" />
                <ComingSoonKpi icon={Star} tone="gold" label="متوسط تقييم المراكز" />
              </>
            )}
          </div>
        </aside>
      </div>

      {/* صف الحوادث: آخر الحوادث + مؤشّر الحوادث (كلاهما قيد الربط) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1.5fr_1fr]">
        {/* آخر الحوادث — قريباً */}
        <section className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-5 shadow-soft-green">
          <span className="rb-card-strip rb-strip-inc" aria-hidden />
          <header className="mb-4 flex items-center gap-2.5 border-b border-dashed border-surface-300 pb-3.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#F8E2E3] text-[#A4373A]">
              <Flame size={18} />
            </span>
            <div>
              <h3 className="font-display text-[15px] font-bold text-surface-900">آخر الحوادث</h3>
              <p className="text-[11.5px] text-surface-500">آخر الحوادث المسجَّلة في الشعبة</p>
            </div>
            <Link
              to="/operations/incidents"
              className="ms-auto inline-flex items-center gap-1.5 text-[12px] font-bold text-brand-700 hover:text-brand-500"
            >
              عرض السجل الكامل
              <ArrowLeft size={12} />
            </Link>
          </header>
          {recentIncidents.length === 0 ? (
            <ComingSoon
              icon={Flame}
              title="لا حوادث مسجّلة"
              description="تظهر هنا آخر الحوادث المسجّلة في مراكز الشعبة فور تسجيلها عند المركز."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {recentIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[10px] border border-surface-200 bg-[#FAFCFB] px-3.5 py-2.5"
                >
                  <span
                    className="h-2.5 w-2.5 flex-none rounded-full"
                    style={{ background: sevHex(inc.severity) }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-[13px] font-bold text-surface-900">
                      {inc.type} — {inc.location}
                    </div>
                    <div className="text-[11px] text-surface-500">
                      {incCenterLabel(inc.center_id)} ·{" "}
                      {new Date(inc.occurred_at).toLocaleString("ar-EG", {
                        month: "short",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  {inc.status !== "مكتمل" ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      متابعة
                    </span>
                  ) : (
                    <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                      مكتمل
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* مؤشّر الحوادث — مجمّع من مراكز الشعبة (مجموع) */}
        <aside className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-5 shadow-soft-green">
          <span className="rb-card-strip" style={{ background: "linear-gradient(90deg, #A4373A, #c4575a)" }} aria-hidden />
          <header className="mb-4 flex items-center gap-2.5 border-b border-dashed border-surface-300 pb-3.5">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-lg bg-[#F8E2E3] text-[#A4373A]">
              <BarChart3 size={16} />
            </span>
            <div>
              <h3 className="font-display text-[15px] font-bold text-surface-900">مؤشّر الحوادث</h3>
              <p className="text-[11.5px] text-surface-500">آخر ٧ أيام · مجموع مراكز الشعبة</p>
            </div>
          </header>

          {incSummary ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="font-display text-[40px] font-extrabold leading-none tabular-nums text-surface-900">
                    {incSummary.week_total}
                  </div>
                  <div className="mt-1 text-[11.5px] text-surface-500">إجمالي حوادث الأسبوع</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${
                    incSummary.delta <= 0
                      ? "border-brand-200 bg-brand-50 text-brand-700"
                      : "border-[#efc8c9] bg-[#F8E2E3] text-[#A4373A]"
                  }`}
                >
                  {incSummary.delta <= 0 ? "↓" : "↑"}{" "}
                  {incSummary.delta === 0
                    ? "كالأسبوع الماضي"
                    : `${Math.abs(incSummary.delta)} ${incSummary.delta < 0 ? "أقل" : "أكثر"}${
                        incSummary.delta_pct != null
                          ? ` (${Math.abs(incSummary.delta_pct)}%)`
                          : ""
                      }`}
                </span>
              </div>

              {incSummary.by_center.length > 0 ? (
                <div className="space-y-2 border-t border-dashed border-surface-300 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-surface-500">
                    مقارنة المراكز
                  </p>
                  {incSummary.by_center.map((row) => {
                    const max = Math.max(...incSummary.by_center.map((r) => r.count), 1);
                    return (
                      <div key={row.key} className="grid grid-cols-[110px_1fr_auto] items-center gap-2.5">
                        <span className="truncate text-[12.5px] font-semibold text-surface-900">
                          {row.label}
                        </span>
                        <div className="h-2.5 overflow-hidden rounded-full bg-surface-100">
                          <div
                            className="h-full rounded-full bg-[#A4373A]"
                            style={{ width: `${(row.count / max) * 100}%` }}
                          />
                        </div>
                        <span className="font-mono text-[12.5px] font-bold text-surface-900">
                          {row.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <div className="flex items-center justify-between rounded-lg border border-surface-200 bg-[#FAFCFB] px-3.5 py-2.5">
                <span className="text-[12px] text-surface-500">متوسط زمن الاستجابة</span>
                <span className="font-display text-[18px] font-extrabold tabular-nums text-surface-900">
                  {incSummary.avg_response_minutes != null
                    ? `${incSummary.avg_response_minutes} د`
                    : "—"}
                </span>
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-[13px] text-surface-500">لا بيانات حوادث بعد.</p>
          )}
        </aside>
      </div>

      {/* تدريب الأسبوع — قريباً */}
      <section className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-6 py-5 shadow-soft-green">
        <span className="rb-card-strip rb-strip-train" aria-hidden />
        <span className="rb-glow-gold" aria-hidden />
        <header className="relative z-[1] mb-4 flex items-center gap-3">
          <span className="grid h-[38px] w-[38px] place-items-center rounded-[10px] bg-[#F4ECDC] text-[#B08D57]">
            <Award size={20} />
          </span>
          <div>
            <h2 className="font-display text-[16px] font-bold text-surface-900">تدريب الأسبوع</h2>
            <p className="text-[11.5px] text-surface-500">الموضوع المقرّر · جلسات الأسبوع · الأجهزة المطلوبة</p>
          </div>
          <Link
            to="/operations/training"
            className="ms-auto inline-flex items-center gap-1.5 text-[12px] font-bold text-brand-700 hover:text-brand-500"
          >
            إدارة التدريب
            <ArrowLeft size={12} />
          </Link>
        </header>
        <div className="relative z-[1]">
          <ComingSoon
            icon={Award}
            title="تدريب الأسبوع قيد الربط"
            description="سيعرض هذا القسم موضوع التدريب الأسبوعي والجلسات والأجهزة المطلوبة بعد ربط وحدة التدريب."
          />
        </div>
      </section>

      {/* مقارنة المراكز — تظهر فقط عند بناء مؤشر «مكان العرض = مقارنة المراكز» */}
      {comparisonIndicator && comparisonIndicator.subjects.length > 0 ? (
        <section className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-5 shadow-soft-green">
          <span className="rb-card-strip rb-strip-chart" aria-hidden />
          <header className="mb-4 flex items-center justify-between gap-3 border-b border-dashed border-surface-300 pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-[30px] w-[30px] place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Building2 size={16} />
              </span>
              <div>
                <h3 className="font-display text-[15px] font-bold text-surface-900">مقارنة المراكز</h3>
                <p className="text-[11.5px] text-surface-500">{comparisonIndicator.name} لكل مركز</p>
              </div>
            </div>
            <div className="hidden items-center gap-2.5 text-[11px] text-surface-500 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2D6A4F]" />جيّد
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#C77D2E]" />متوسط
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#A4373A]" />منخفض
              </span>
            </div>
          </header>
          <div className="space-y-2.5">
            {comparisonIndicator.subjects.map((sub) => (
              <div
                key={`${sub.subject_id}-${sub.subject_label}`}
                className="grid grid-cols-[130px_1fr_auto] items-center gap-3"
              >
                <span className="truncate text-[13px] font-bold text-surface-900">
                  {sub.subject_label}
                </span>
                <div className="h-3 overflow-hidden rounded-full bg-surface-100">
                  <div
                    className="h-full rounded-full transition-[width] duration-700"
                    style={{
                      width: `${Math.max(0, Math.min(100, sub.value ?? 0))}%`,
                      background: sub.color ? IND_COLOR_HEX[sub.color] : "#C9D2CE",
                    }}
                  />
                </div>
                <span className="font-mono text-[13px] font-bold text-surface-900">
                  {sub.value != null ? `${sub.value}${comparisonIndicator.unit ?? ""}` : "—"}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// مؤشّر بانتظار البيانات (نفس شكل المؤشّر لكن بحالة «قريباً»)
// ─────────────────────────────────────────────────────────────

function LiveIndicatorKpi({
  indicator,
  icon: Icon = ShieldCheck,
}: {
  indicator: IndicatorValue;
  icon?: typeof ShieldCheck;
}) {
  const unit = indicator.unit ?? "";
  const color = indicator.color ? IND_COLOR_HEX[indicator.color] : "#5B6660";
  const pct = Math.max(0, Math.min(100, indicator.value ?? 0));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[12.5px] font-semibold text-surface-700">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-50 text-brand-600">
            <Icon size={13} />
          </span>
          {indicator.name}
        </span>
        <span
          className="font-display text-[22px] font-extrabold leading-none tabular-nums"
          style={{ color }}
        >
          {indicator.value != null ? indicator.value : "—"}
          <span className="ms-1 text-[11px] font-medium text-surface-400">{unit}</span>
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-surface-100">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {indicator.sources.map((s) => (
          <span
            key={s.source}
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              s.available ? "bg-surface-100 text-surface-500" : "bg-amber-50 text-amber-700"
            }`}
          >
            {s.source} {s.weight}٪
          </span>
        ))}
      </div>
    </div>
  );
}

function ComingSoonKpi({
  icon: Icon,
  tone,
  label,
}: {
  icon: typeof Zap;
  tone: "blue" | "gold";
  label: string;
}) {
  const iconCls =
    tone === "blue" ? "bg-[#e8f0fb] text-[#2761c9]" : "bg-[#F4ECDC] text-[#B08D57]";
  return (
    <div className="flex flex-col gap-2 opacity-70">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[12.5px] font-semibold text-surface-700">
          <span className={`grid h-6 w-6 place-items-center rounded-md ${iconCls}`}>
            <Icon size={13} />
          </span>
          {label}
        </span>
        <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
          قريباً
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-100">
        <div className="h-full w-0 rounded-full" />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// حالة فارغة موحَّدة بوسم «قريباً» للأقسام بانتظار ربط البيانات
// ─────────────────────────────────────────────────────────────

function ComingSoon({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Flame;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-9 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-surface-100 text-surface-400">
        <Icon size={22} />
      </span>
      <div className="flex items-center gap-2">
        <h4 className="font-display text-[14px] font-bold text-surface-700">{title}</h4>
        <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
          قريباً
        </span>
      </div>
      <p className="max-w-[440px] text-[12px] leading-relaxed text-surface-500">{description}</p>
    </div>
  );
}
