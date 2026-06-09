import { ArrowRight, CheckCircle2, ClipboardList, Plus, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { listEmployees } from "../api/employees";
import { createProxy, listProxies, notifyProxiesChanged } from "../api/proxies";
import { getRabeaCenters, submitSubstituteTakmeel } from "../api/rabea";
import type { RabeaCenter } from "../api/rabea";
import { listTeams } from "../api/teams";
import { listVehicles } from "../api/vehicles";
import { useAuth } from "../auth/useAuth";
import { ApiRequestError } from "../api/client";
import { TakmeelWizard } from "../components/DailyTakmeelCard";
import type { TakmeelResult } from "../components/DailyTakmeelCard";
import { InjazAuraBackdrop } from "../components/InjazAuraBackdrop";
import { Modal } from "../components/Modal";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { todayIso, today } from "../lib/clock";
import type { EmployeeSummary, Proxy, Team, VehicleSummary } from "../types/models";
import { isRabeaMode } from "./rabeaSession";
import { OperationsStickyHeader } from "./welcome/OperationsStickyHeader";

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (s: string | number) => String(s).replace(/\d/g, (d) => AR[Number(d)]);
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
function longDate(d: Date) {
  return `${DAYS[d.getDay()]} ${ar(d.getDate())} ${MONTHS[d.getMonth()]} ${ar(d.getFullYear())}`;
}

const PANEL =
  "rounded-[22px] border border-[rgba(245,241,230,.16)] bg-[linear-gradient(180deg,rgba(245,241,230,.04),rgba(245,241,230,.02)),rgba(6,26,16,.55)] p-[22px] shadow-[0_30px_80px_-30px_rgba(0,0,0,.55),inset_0_1px_0_rgba(245,241,230,.06)] backdrop-blur-[8px]";
const GOLD_BTN =
  "group inline-flex items-center gap-2.5 rounded-full bg-injaz-gold-soft px-7 py-[14px] text-[15px] font-semibold tracking-wide text-[#0d3a24] shadow-[0_12px_32px_rgba(232,217,184,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50";
const GHOST_BTN =
  "inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-6 py-[14px] text-[14px] font-semibold text-white/85 transition-colors hover:bg-white/10";

function centerLabel(c: RabeaCenter): string {
  const call = c.call_sign || (c.number != null ? `إنجاز ${c.number}` : c.username);
  return c.center_name ? `${c.center_name} (${call})` : call;
}

export function SubstituteTakmeelPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pending, setPending] = useState<RabeaCenter[] | null>(null);
  const [selected, setSelected] = useState<RabeaCenter | null>(null);
  // selected center's real data for the wizard
  const [teams, setTeams] = useState<Team[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [proxyOpen, setProxyOpen] = useState(false);
  const [pendingResult, setPendingResult] = useState<TakmeelResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  const isRealRabea = user?.role === "rabea";
  const rabeaLabel = user?.call_sign || (user?.number != null ? `ربيع ${user.number}` : "ربيع");

  useEffect(() => {
    getRabeaCenters()
      .then((r) => setPending(r.items.filter((c) => !c.submitted)))
      .catch(() => setPending([]));
  }, []);

  async function selectCenter(c: RabeaCenter) {
    setSelected(c);
    setLoadingData(true);
    try {
      const [t, e, v, p] = await Promise.all([
        listTeams(),
        listEmployees({ center_id: c.id, page_size: 200 }),
        listVehicles({ center_id: c.id, page_size: 100 }),
        listProxies(),
      ]);
      const empIds = new Set(e.items.map((x) => x.id));
      setTeams(t.items);
      setEmployees(e.items);
      setVehicles(v.items);
      setProxies(p.items.filter((x) => empIds.has(x.delegator_id)));
    } catch {
      toast.error("تعذّر تحميل بيانات المركز");
    } finally {
      setLoadingData(false);
    }
  }

  async function refreshProxies() {
    const empIds = new Set(employees.map((x) => x.id));
    const p = await listProxies();
    setProxies(p.items.filter((x) => empIds.has(x.delegator_id)));
  }

  async function confirmSubmit() {
    if (!selected || !pendingResult) return;
    setSubmitting(true);
    try {
      await submitSubstituteTakmeel(selected.id, {
        team: pendingResult.team,
        status: "sent",
        payload: { ...pendingResult, is_substitute: true, submitted_by: rabeaLabel },
      });
      setSaved(true);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر رفع التكميل");
      setSubmitting(false);
    }
  }

  const now = today();

  if (!isRabeaMode() && !isRealRabea) {
    return <Navigate to="/login" replace />;
  }

  // ---- success ----
  if (saved && selected) {
    return (
      <Shell now={now} navigate={navigate}>
        <div className={`mx-auto max-w-[540px] ${PANEL}`}>
          <div className="flex items-center gap-3 border-b border-[rgba(245,241,230,.12)] pb-4">
            <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[rgba(70,169,106,.16)] text-[#46a96a]">
              <CheckCircle2 size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className="m-0 text-[17px] font-bold text-[#f5f1e6]">تم رفع التكميل البديل</h2>
              <p className="m-0 mt-0.5 text-[12px] text-[#a9b8ad]">
                سُجّل كتكميل بديل ولا يمكن لمدير المركز تعديله
              </p>
            </div>
          </div>
          <div className="mt-4 rounded-[12px] border border-[rgba(245,241,230,.10)] bg-[rgba(245,241,230,.03)] px-4 py-3 text-[13.5px] leading-relaxed text-[#e6dfcc]">
            تم رفع تكميل <b className="text-[#e8d9b8]">{centerLabel(selected)}</b> باسمك ({rabeaLabel}){" "}
            بالنيابة عن {selected.manager_name}.
          </div>
          <button
            type="button"
            onClick={() => navigate("/operations-welcome")}
            className={`mt-5 ${GOLD_BTN}`}
          >
            العودة للصفحة الترحيبية
          </button>
        </div>
      </Shell>
    );
  }

  // ---- center pre-step (proxy + start wizard) ----
  if (selected) {
    return (
      <Shell now={now} navigate={navigate}>
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-[#a9b8ad] transition-colors hover:text-[#e6dfcc]"
        >
          <ArrowRight size={14} aria-hidden="true" /> رجوع لقائمة المراكز
        </button>

        <h2 className="m-0 mb-1 flex items-center gap-2.5 font-display text-[24px] font-extrabold tracking-tight text-[#f5f1e6]">
          <ClipboardList size={20} aria-hidden="true" className="text-[#e8d9b8]" />
          تكميل بديل — {centerLabel(selected)}
        </h2>
        <p className="m-0 mb-5 text-[13px] text-[#a9b8ad]">المسؤول: {selected.manager_name}</p>

        <div className="mb-5 flex items-start gap-2.5 rounded-[14px] border border-[rgba(225,160,74,.3)] bg-[rgba(225,160,74,.08)] p-3.5 text-[12.5px] leading-relaxed text-[#e6dfcc]">
          <span aria-hidden="true">⚠️</span>
          <span>
            سيُسجّل هذا التكميل باسمك ({rabeaLabel}) كتكميل بديل، ولا يمكن لمدير المركز تعديله بعد رفعه.
          </span>
        </div>

        {loadingData ? (
          <div className={`${PANEL} text-center text-[#a9b8ad]`}>جارٍ تحميل بيانات المركز…</div>
        ) : (
          <div className={`${PANEL} flex flex-col gap-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[#a9b8ad]">
                أفراد المركز: <b className="text-[#e6dfcc]">{ar(employees.length)}</b> · الآليات:{" "}
                <b className="text-[#e6dfcc]">{ar(vehicles.length)}</b> · الوكالات:{" "}
                <b className="text-[#e6dfcc]">{ar(proxies.length)}</b>
              </div>
              <button type="button" onClick={() => setProxyOpen(true)} className={GHOST_BTN}>
                <UserPlus size={16} aria-hidden="true" /> إضافة وكالة
              </button>
            </div>

            {proxies.length > 0 ? (
              <ul className="flex flex-col gap-1.5 text-[12.5px] text-[#e6dfcc]">
                {proxies.map((p) => (
                  <li
                    key={p.id}
                    className="rounded-[10px] border border-[rgba(245,241,230,.10)] bg-[rgba(245,241,230,.03)] px-3 py-2"
                  >
                    {p.substitute_name} ينوب عن {p.delegator_name}
                  </li>
                ))}
              </ul>
            ) : null}

            <div>
              <button
                type="button"
                disabled={employees.length === 0}
                onClick={() => setWizardOpen(true)}
                className={GOLD_BTN}
              >
                بدء التكميل البديل
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1" />
              </button>
              {employees.length === 0 ? (
                <p className="mt-2 text-[12px] text-[#ff8a7a]">لا يوجد أفراد مسجّلون لهذا المركز.</p>
              ) : null}
            </div>
          </div>
        )}

        {wizardOpen ? (
          <TakmeelWizard
            teams={teams}
            employees={employees}
            vehicles={vehicles}
            proxies={proxies}
            initialTeam=""
            dark
            onClose={() => setWizardOpen(false)}
            onSubmit={(r) => {
              setPendingResult(r);
              setWizardOpen(false);
            }}
          />
        ) : null}

        {proxyOpen ? (
          <ProxyModal
            employees={employees}
            onClose={() => setProxyOpen(false)}
            onCreated={async () => {
              setProxyOpen(false);
              await refreshProxies();
              notifyProxiesChanged();
              toast.success("تم تسجيل الوكالة");
            }}
          />
        ) : null}

        {pendingResult ? (
          <Modal
            open
            onClose={() => setPendingResult(null)}
            title="تأكيد رفع التكميل البديل"
            size="sm"
            dark
            footer={
              <>
                <button type="button" className={GHOST_BTN} onClick={() => setPendingResult(null)}>
                  إلغاء
                </button>
                <button type="button" className={GOLD_BTN} disabled={submitting} onClick={confirmSubmit}>
                  {submitting ? "جارٍ الرفع..." : "نعم، تأكيد الرفع"}
                </button>
              </>
            }
          >
            <div className="takmeel-dark space-y-2 text-sm text-surface-700">
              <p>
                سترفع التكميل لـ <span className="font-bold text-surface-900">{centerLabel(selected)}</span>{" "}
                بالنيابة عن {selected.manager_name}.
              </p>
              <p className="font-bold text-red-600">
                لا يمكن التراجع، ولا يمكن لمدير المركز تعديله بعد الرفع.
              </p>
            </div>
          </Modal>
        ) : null}
      </Shell>
    );
  }

  // ---- pending centers list ----
  return (
    <Shell now={now} navigate={navigate}>
      <PageHead
        title="تكميل المراكز المعلّقة"
        subtitle="تكميل بالنيابة عن المراكز التي لم ترفع التكميل"
      />
      <div className="mb-6 flex items-start gap-2.5 rounded-[14px] border border-[rgba(225,160,74,.3)] bg-[rgba(225,160,74,.08)] p-3.5 text-[12.5px] leading-relaxed text-[#e6dfcc]">
        <span aria-hidden="true">⚠️</span>
        <span>
          هذا التكميل سيُسجّل باسمك ({rabeaLabel}) كتكميل بديل، ولا يمكن لمدير المركز تعديله بعد رفعه.
        </span>
      </div>

      {pending === null ? (
        <div className={`${PANEL} text-center text-[#a9b8ad]`}>جارٍ التحميل…</div>
      ) : pending.length === 0 ? (
        <div className={`mx-auto max-w-[540px] text-center ${PANEL}`}>
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[rgba(70,169,106,.16)] text-[#46a96a]">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <p className="m-0 mb-1 text-[16px] font-semibold text-[#f5f1e6]">كل المراكز رفعت التكميل اليوم</p>
          <p className="m-0 mb-6 text-[12.5px] text-[#a9b8ad]">لا توجد مراكز معلّقة حالياً</p>
          <button type="button" onClick={() => navigate("/operations-welcome")} className={GHOST_BTN}>
            العودة للصفحة الترحيبية
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#a9b8ad]">
            اختر المركز لرفع تكميله:
          </p>
          {pending.map((c) => (
            <div key={c.id} className={`flex flex-wrap items-center justify-between gap-4 ${PANEL}`}>
              <div>
                <div className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-[#f5f1e6]">
                  <span
                    className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[rgba(225,160,74,.16)] text-[#e1a04a]"
                    aria-hidden="true"
                  >
                    ⏳
                  </span>
                  {centerLabel(c)}
                </div>
                <div className="text-[12px] leading-relaxed text-[#a9b8ad]">
                  المسؤول: {c.manager_name}
                </div>
              </div>
              <button type="button" onClick={() => void selectCenter(c)} className={GOLD_BTN}>
                اختيار هذا المركز
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

// ---------- add-proxy modal (within the substitute flow) ----------

function ProxyModal({
  employees,
  onClose,
  onCreated,
}: {
  employees: EmployeeSummary[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [delegator, setDelegator] = useState<number | "">("");
  const [substitute, setSubstitute] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const delEmp = employees.find((e) => e.id === delegator);
  // Substitute must be from a different team than the delegator.
  const subOptions = employees.filter(
    (e) => e.id !== delegator && (!delEmp || e.team_id !== delEmp.team_id),
  );

  async function save() {
    if (delegator === "" || substitute === "") {
      toast.error("اختر الموظف والبديل");
      return;
    }
    setSaving(true);
    try {
      await createProxy({
        delegator_id: Number(delegator),
        substitute_id: Number(substitute),
        shift_date: todayIso(),
        reason: reason.trim() || null,
      });
      onCreated();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تسجيل الوكالة");
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="إضافة وكالة"
      size="sm"
      dark
      footer={
        <>
          <button type="button" className={GHOST_BTN} onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className={GOLD_BTN} disabled={saving} onClick={save}>
            <Plus size={16} /> {saving ? "جارٍ الحفظ..." : "تسجيل الوكالة"}
          </button>
        </>
      }
    >
      <div className="takmeel-dark space-y-4">
        <SelectField
          label="الموظف (الموكِّل)"
          value={delegator === "" ? "" : String(delegator)}
          onChange={(e) => {
            setDelegator(e.target.value === "" ? "" : Number(e.target.value));
            setSubstitute("");
          }}
          placeholder="اختر الموظف"
          options={employees.map((e) => ({ value: e.id, label: `${e.name} (${e.specialty})` }))}
        />
        <SelectField
          label="البديل (من فرقة أخرى)"
          value={substitute === "" ? "" : String(substitute)}
          onChange={(e) => setSubstitute(e.target.value === "" ? "" : Number(e.target.value))}
          placeholder={delegator === "" ? "اختر الموظف أولاً" : "اختر البديل"}
          disabled={delegator === ""}
          options={subOptions.map((e) => ({ value: e.id, label: `${e.name} (${e.specialty})` }))}
        />
        <TextField
          label="السبب (اختياري)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="سبب الوكالة"
        />
      </div>
    </Modal>
  );
}

// ---------- shared shell ----------

function Shell({
  children,
  now,
  navigate,
}: {
  children: React.ReactNode;
  now: Date;
  navigate: ReturnType<typeof useNavigate>;
}) {
  return (
    <main dir="rtl" className="relative min-h-screen text-[#f5f1e6]">
      <InjazAuraBackdrop />
      <OperationsStickyHeader dateLabel={longDate(now)} />
      <div className="relative z-10 mx-auto w-full max-w-[1000px] px-7 py-[22px] max-[560px]:px-4">
        <button
          type="button"
          onClick={() => navigate("/operations-welcome")}
          className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] text-[#a9b8ad] transition-colors hover:text-[#e6dfcc]"
        >
          <ArrowRight size={14} aria-hidden="true" /> رجوع للصفحة الترحيبية
        </button>
        {children}
      </div>
    </main>
  );
}

function PageHead({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <div className="mb-3 inline-flex items-center gap-2 self-start text-[11px] font-semibold uppercase tracking-[0.22em] text-[#d9c79a] before:h-px before:w-[22px] before:bg-[rgba(217,199,154,.4)] before:content-[''] after:h-px after:w-[22px] after:bg-[rgba(217,199,154,.4)] after:content-['']">
        INJAZ · OPERATIONS CENTER
      </div>
      <h1 className="m-0 font-display text-[clamp(30px,4.4vw,52px)] font-extrabold leading-[1.08] tracking-[-.02em] text-[#f5f1e6]">
        {title}
      </h1>
      <p className="m-0 mt-2 text-[14px] text-[#a9b8ad]">{subtitle}</p>
    </div>
  );
}
