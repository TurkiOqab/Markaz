import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Play,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { toast } from "sonner";
import { listEmployees } from "../api/employees";
import { listMaintenance } from "../api/maintenance";
import { listProxies } from "../api/proxies";
import { getTodayRollCall } from "../api/rollCalls";
import { getTodayTakmeel, upsertTodayTakmeel } from "../api/takmeel";
import { listTeams } from "../api/teams";
import { listVehicles } from "../api/vehicles";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { SelectField } from "./SelectField";
import type {
  EmployeeSummary,
  Proxy,
  TakmeelStatus,
  Team,
  VehicleStatus,
  VehicleSummary,
} from "../types/models";

/**
 * "التكميل اليومي" — smart, design-only flow wired to REAL data (teams,
 * employees+specialties, vehicles, proxies). The chief enters only the
 * NOT-present counts; present, specialties and proxies are derived. Save is
 * visual only (no persistence).
 */

const CATS = [
  { key: "mission", label: "مهمة" },
  { key: "absent", label: "غياب" },
  { key: "suspended", label: "موقوف" },
  { key: "catering", label: "إعاشة" },
] as const;
type CatKey = (typeof CATS)[number]["key"];

type VState = "جاهزة" | "عطلانة" | "صيانة";
const V_STATES: VState[] = ["جاهزة", "عطلانة", "صيانة"];
const V_BADGE: Record<VState, string> = {
  "جاهزة": "bg-[#EAF3EE] text-[#1B4332] ring-[#D7E8DE]",
  "عطلانة": "bg-[#F8E8D3] text-[#C77D2E] ring-[#f0d9b3]",
  "صيانة": "bg-[#F7E3E4] text-[#A4373A] ring-[#efc8c9]",
};

interface VehicleRow {
  id: number;
  name: string;
  state: VState;
  fault: string;
}

function vStateOf(status: VehicleStatus): VState {
  if (status === "صيانة") return "صيانة";
  if (status === "خارج الخدمة") return "عطلانة";
  return "جاهزة";
}
function toVehicleRows(
  vehicles: VehicleSummary[],
  faultByVehicle: Record<number, string> = {},
): VehicleRow[] {
  return vehicles.map((v) => ({
    id: v.id,
    name: `${v.type} — ${v.plate_number}`,
    state: vStateOf(v.status),
    // Pre-fill the fault from the active maintenance record (linked to maintenance).
    fault: faultByVehicle[v.id] ?? "",
  }));
}

function todayLabel(): string {
  return new Date().toLocaleDateString("ar-EG", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function countSpecs(specialties: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of specialties) out[s] = (out[s] ?? 0) + 1;
  return out;
}

// Readiness rules: need at least 3 drivers, and at least 3 from the other
// specialties combined (excluding the trainer "مدرب", who is administrative).
const MIN_DRIVERS = 3;
const MIN_OTHER = 3;
function readinessWarnings(specCounts: Record<string, number>): string[] {
  const drivers = specCounts["سائق"] ?? 0;
  const others = Object.entries(specCounts)
    .filter(([s]) => s !== "سائق" && s !== "مدرب")
    .reduce((sum, [, n]) => sum + n, 0);
  const out: string[] = [];
  if (drivers < MIN_DRIVERS) out.push(`السائقون ${drivers}/${MIN_DRIVERS}`);
  if (others < MIN_OTHER) out.push(`التخصصات الأخرى ${others}/${MIN_OTHER}`);
  return out;
}

function ReadinessWarning({ specCounts }: { specCounts: Record<string, number> }) {
  const warnings = readinessWarnings(specCounts);
  if (warnings.length === 0) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border-s-4 border-[#C77D2E] bg-[#F8E8D3] px-3 py-2 text-xs text-[#8f561d]">
      <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[#C77D2E]" />
      <p className="leading-relaxed">
        <span className="font-bold text-[#C77D2E]">تنبيه الجاهزية:</span> {warnings.join(" · ")}
      </p>
    </div>
  );
}

export interface TakmeelResult {
  team: string;
  presentCount: number;
  present: EmployeeSummary[];
  subIds: number[];
  specCounts: Record<string, number>;
  named: { cat: string; members: EmployeeSummary[] }[];
  proxies: Proxy[];
  vehicles: VehicleRow[];
}

// ---------- card ----------

export function DailyTakmeelCard() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [faultByVehicle, setFaultByVehicle] = useState<Record<number, string>>({});
  const [todayTeam, setTodayTeam] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<TakmeelResult | null>(null);
  const [status, setStatus] = useState<"draft" | "sent" | "approved">("draft");
  const [attMember, setAttMember] = useState<EmployeeSummary | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    listTeams().then((r) => setTeams(r.items)).catch(() => undefined);
    listEmployees({ page_size: 200 }).then((r) => setEmployees(r.items)).catch(() => undefined);
    listVehicles({ page_size: 100 }).then((r) => setVehicles(r.items)).catch(() => undefined);
    listProxies().then((r) => setProxies(r.items)).catch(() => undefined);
    // Active vehicle maintenance → fault per vehicle (links takmeel ↔ maintenance).
    listMaintenance({ target_type: "vehicle" })
      .then((r) =>
        setFaultByVehicle(
          Object.fromEntries(
            r.items
              .filter((x) => x.vehicle_id != null)
              .map((x) => [x.vehicle_id as number, x.fault_type]),
          ),
        ),
      )
      .catch(() => undefined);
    // Receiving team chosen on the Injaz welcome screen (saved in today's roll call).
    getTodayRollCall().then((rc) => setTodayTeam(rc?.team ?? null)).catch(() => undefined);
    // Restore today's saved takmeel (if already submitted earlier).
    getTodayTakmeel<TakmeelResult>()
      .then((rec) => {
        if (rec) {
          setResult(rec.payload);
          setStatus(rec.status);
        }
      })
      .catch(() => undefined);
  }, []);

  const readyCount = result
    ? result.vehicles.filter((v) => v.state === "جاهزة").length
    : vehicles.filter((v) => v.status === "في الخدمة").length;

  const absentMembers = result?.named.find((n) => n.cat === "غياب")?.members ?? [];
  const notPresentCount = result ? result.named.reduce((s, n) => s + n.members.length, 0) : 0;

  // Persist today's takmeel snapshot to the database.
  async function persist(r: TakmeelResult, s: TakmeelStatus): Promise<boolean> {
    try {
      await upsertTodayTakmeel<TakmeelResult>({ team: r.team, status: s, payload: r });
      return true;
    } catch {
      toast.error("تعذّر حفظ التكميل في قاعدة البيانات");
      return false;
    }
  }

  async function handleSubmit(r: TakmeelResult) {
    setResult(r);
    setStatus("sent");
    setOpen(false);
    if (await persist(r, "sent")) toast.success("تم إرسال التكميل وحفظه");
  }

  // "تحضير الغياب": a member marked absent later showed up at a given time —
  // move him to present, recompute his specialty into the auto totals, and save.
  function markPresent(member: EmployeeSummary, time: string) {
    if (!result) return;
    const updated: TakmeelResult = {
      ...result,
      presentCount: result.presentCount + 1,
      present: [...result.present, member],
      specCounts: {
        ...result.specCounts,
        [member.specialty]: (result.specCounts[member.specialty] ?? 0) + 1,
      },
      named: result.named.map((n) =>
        n.cat === "غياب"
          ? { ...n, members: n.members.filter((m) => m.id !== member.id) }
          : n,
      ),
    };
    setResult(updated);
    setAttMember(null);
    void persist(updated, status === "approved" ? "approved" : "sent");
    toast.success(`تم تحضير ${member.name} (حضر ${time}) وإرسال التحديث`);
  }

  return (
    <section
      className={`relative flex h-full flex-col overflow-hidden rounded-2xl border p-5 shadow-soft-green ${
        result
          ? "border-[#D7E8DE] bg-[linear-gradient(180deg,#EAF3EE_0%,#FFFFFF_70%)]"
          : "border-surface-300 bg-white"
      }`}
    >
      {/* شريط علوي متدرّج بالحرف من الملف (.takmeel::before): قبل الرفع g-mid→g-success،
          وبعد الاعتماد g-success→g-mid→gold — كلها 90deg (إلى اليمين). */}
      <div
        className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${
          status === "approved"
            ? "from-[#52B788] via-[#2D6A4F] to-[#B08D57]"
            : "from-[#2D6A4F] to-[#52B788]"
        }`}
      />
      <header className="relative z-10 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
              result ? "bg-[#2D6A4F] text-white" : "bg-[#EAF3EE] text-[#2D6A4F]"
            }`}
          >
            <ClipboardList size={18} />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-surface-900">تكميل اليوم</h3>
            <p className="text-[11px] text-surface-500">الجاهزية اليومية · {todayLabel()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={status} />
          {result && status !== "approved" ? (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              تعديل التكميل
            </Button>
          ) : null}
        </div>
      </header>

      {result ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <MiniStat label="الفرقة" value={result.team} icon={Users} tone="ok" />
            <MiniStat
              label="الموجود"
              value={result.presentCount}
              icon={CheckCircle2}
              tone={result.presentCount === 0 ? "zero" : "ok"}
            />
            <MiniStat
              label="غير موجود"
              value={notPresentCount}
              icon={AlertTriangle}
              tone={notPresentCount > 0 ? "warn" : "zero"}
            />
            <MiniStat
              label="آليات جاهزة"
              value={readyCount}
              icon={Truck}
              tone={readyCount === 0 ? "zero" : "ok"}
            />
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold text-[#6A7A72]">التخصصات</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(result.specCounts).map(([s, n]) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D7E8DE] bg-white px-3 py-1 text-xs font-bold text-[#1B4332]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2D6A4F]" />
                  {s}: {n}
                </span>
              ))}
            </div>
          </div>

          <ReadinessWarning specCounts={result.specCounts} />

          {absentMembers.length > 0 ? (
            <div className="rounded-xl border border-[#D7E2DB] bg-[#FAFCFB] p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs font-bold text-[#1C2B25]">الغياب</span>
                <span className="rounded-full bg-[#F7E3E4] px-2 py-0.5 text-[10px] font-bold text-[#A4373A]">
                  {absentMembers.length}
                </span>
              </div>
              <ul className="space-y-0.5">
                {absentMembers.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-white"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-sm">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#A4373A]" />
                      <span className="truncate font-semibold text-[#1C2B25]">{m.name}</span>
                      <span className="shrink-0 text-xs text-[#6A7A72]">{m.specialty}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttMember(m)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#D7E8DE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B4332] transition-colors hover:border-[#52B788] hover:bg-[#EAF3EE]"
                    >
                      <Clock size={12} /> تحضير
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {result.proxies.length > 0 ? (
            <div className="rounded-lg border border-[#f0d9b3] bg-[#F8E8D3] px-3 py-2 text-sm text-[#8f561d]">
              <span className="font-bold text-[#C77D2E]">الوكالات: </span>
              {result.proxies
                .map(
                  (p) =>
                    `${p.substitute_name} (فرقة ${p.substitute_team ?? "—"}) ينوب عن ${p.delegator_name}`,
                )
                .join(" · ")}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-surface-300 pt-3">
            {status === "sent" ? (
              <Button variant="secondary" onClick={() => setDetailsOpen(true)}>
                تفاصيل التكميل
              </Button>
            ) : null}
            {status === "approved" ? (
              <Button variant="secondary" onClick={() => setDetailsOpen(true)}>
                تفاصيل التكميل
              </Button>
            ) : null}
          </div>
        </div>
      ) : teams.length === 0 ? (
        <div className="relative z-10 flex flex-1 items-center justify-center py-8 text-sm text-surface-500">
          جارٍ تحميل البيانات…
        </div>
      ) : (
        // الحالة «قبل الرفع»: صندوق دعوة لإجراء واضح (نظام تصميم إنجاز · .takmeel-empty)
        <div className="relative z-10 flex flex-1 flex-col justify-center gap-1.5 rounded-lg border border-surface-300 bg-[#fafcfb] p-6">
          <div className="flex flex-col gap-1">
            <p className="text-[15px] font-semibold text-surface-900">لم يُرفع تكميل اليوم بعد</p>
            <p className="text-[12.5px] leading-relaxed text-surface-500">
              ستُحتسب الجاهزية تلقائياً عند بدء التكميل. الفرقة المستلِمة مُرحَّلة من ترحيب إنجاز.
            </p>
            {todayTeam ? (
              <span className="mt-2.5 inline-flex items-center gap-2 self-start rounded-full border border-brand-100 bg-white px-3 py-1 text-xs font-bold text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
                <span className="font-normal text-surface-500">الفرقة المستلِمة:</span>
                الفرقة {todayTeam}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 flex items-center justify-center gap-2.5 rounded-[10px] border border-[#2D6A4F] bg-[#2D6A4F] px-7 py-3.5 text-[14.5px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(45,106,79,.55)] transition-colors hover:border-[#1B4332] hover:bg-[#1B4332]"
          >
            <Play size={16} /> بدء التكميل
          </button>
        </div>
      )}

      {open ? (
        <TakmeelWizard
          teams={teams}
          employees={employees}
          vehicles={vehicles}
          proxies={proxies}
          faultByVehicle={faultByVehicle}
          initialTeam={result?.team ?? todayTeam ?? ""}
          onClose={() => setOpen(false)}
          onSubmit={(r) => void handleSubmit(r)}
        />
      ) : null}

      {attMember ? (
        <AttendanceTimeModal
          member={attMember}
          onClose={() => setAttMember(null)}
          onConfirm={(time) => markPresent(attMember, time)}
        />
      ) : null}

      {detailsOpen && result ? (
        <TakmeelDetailsModal result={result} onClose={() => setDetailsOpen(false)} />
      ) : null}
    </section>
  );
}

function TakmeelDetailsModal({ result, onClose }: { result: TakmeelResult; onClose: () => void }) {
  const named = result.named
    .filter((n) => n.members.length > 0)
    .slice()
    .sort((a, b) => (a.cat === "غياب" ? -1 : b.cat === "غياب" ? 1 : 0));
  return (
    <Modal
      open
      onClose={onClose}
      title={`تفاصيل التكميل — الفرقة ${result.team}`}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          إغلاق
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF3EE] px-2.5 py-1 text-[11px] font-bold text-[#1B4332] ring-1 ring-inset ring-[#D7E8DE]">
            <CheckCircle2 size={12} className="text-[#52B788]" /> مرسل ومعتمد
          </span>
          <span className="text-[#6A7A72]">{todayLabel()}</span>
        </div>

        <section className="rounded-xl border border-[#D7E8DE] bg-[#EAF3EE] p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#1C2B25]">
            <Users size={16} className="text-[#2D6A4F]" /> القوة البشرية
          </h4>
          <p className="text-sm text-[#3C4D45]">
            الموجود: <span className="font-black text-[#1B4332]">{result.presentCount}</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(result.specCounts).map(([s, n]) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D7E8DE] bg-white px-3 py-1 text-xs font-bold text-[#1B4332]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#2D6A4F]" />
                {s}: {n}
              </span>
            ))}
          </div>
          {result.present.length > 0 ? (
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {result.present.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#D7E2DB] bg-white px-3 py-1.5 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-medium text-[#1C2B25]">{m.name}</span>
                    {result.subIds.includes(m.id) ? (
                      <span className="shrink-0 rounded-full bg-[#F8E8D3] px-1.5 py-0.5 text-[10px] font-bold text-[#C77D2E]">
                        بديل
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[#6A7A72]">{m.specialty}</span>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        {named.length > 0 ? (
          <div className="space-y-1 text-sm">
            {named.map((n) => {
              const isAbsent = n.cat === "غياب";
              const isMission = n.cat === "مهمة";
              let cls = "text-[#3C4D45]";
              let labelCls = "text-[#6A7A72]";
              if (isAbsent) {
                cls = "rounded-md bg-[#F7E3E4] px-2 py-1 font-bold text-[#A4373A] ring-1 ring-inset ring-[#efc8c9]";
                labelCls = "text-[#A4373A]";
              } else if (isMission) {
                cls = "rounded-md bg-[#e8f0fb] px-2 py-1 font-bold text-[#2761c9] ring-1 ring-inset ring-[#c8d8f1]";
                labelCls = "text-[#2761c9]";
              }
              return (
                <p key={n.cat} className={cls}>
                  <span className={labelCls}>{n.cat}:</span>{" "}
                  {n.members.map((m) => `${m.name} (${m.specialty})`).join("، ")}
                </p>
              );
            })}
          </div>
        ) : null}

        {result.proxies.length > 0 ? (
          <div className="rounded-lg border border-[#f0d9b3] bg-[#F8E8D3] px-3 py-2 text-sm text-[#8f561d]">
            <span className="font-bold text-[#C77D2E]">الوكالات: </span>
            {result.proxies
              .map(
                (p) =>
                  `${p.substitute_name} (فرقة ${p.substitute_team ?? "—"}) ينوب عن ${p.delegator_name}`,
              )
              .join(" · ")}
          </div>
        ) : null}

        <section>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#1C2B25]">
            <Truck size={16} className="text-[#2D6A4F]" /> الآليات
          </h4>
          <div className="space-y-1.5">
            {result.vehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#D7E2DB] bg-white px-3 py-1.5 text-sm"
              >
                <span className="font-medium text-[#1C2B25]">{v.name}</span>
                <span className="flex items-center gap-2">
                  {v.state !== "جاهزة" && v.fault ? (
                    <span className="text-xs text-[#6A7A72]">{v.fault}</span>
                  ) : null}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${V_BADGE[v.state]}`}
                  >
                    {v.state}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Modal>
  );
}

function AttendanceTimeModal({
  member,
  onClose,
  onConfirm,
}: {
  member: EmployeeSummary;
  onClose: () => void;
  onConfirm: (time: string) => void;
}) {
  const [time, setTime] = useState(nowHHMM());
  return (
    <Modal
      open
      onClose={onClose}
      title="تحضير غائب"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={() => onConfirm(time)} disabled={!time}>
            تأكيد وإرسال
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-[#3C4D45]">
          تحضير <span className="font-bold text-[#1C2B25]">{member.name}</span> ({member.specialty})
          ونقله إلى الموجودين.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-[#3C4D45]">موعد الحضور</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full rounded-lg border border-[#D7E2DB] px-3 py-2 text-sm focus:border-[#52B788] focus:outline-none focus:ring-2 focus:ring-[#52B788]/30"
          />
        </label>
        <p className="text-[11px] text-[#6A7A72]">
          سيُرسل تحديث الحضور إلى ربيع تلقائياً عند التأكيد.
        </p>
      </div>
    </Modal>
  );
}

// بطاقة إحصاء التكميل (نظام تصميم إنجاز · .stats-row .s): دائرة أيقونة صغيرة 36px
// مسطّحة (g-50/g-mid · أو amber-soft للتحذير · أو bg-2/muted-2 للصفر) + عنوان + قيمة.
function MiniStat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  icon: ComponentType<{ size?: number }>;
  tone: "ok" | "warn" | "zero";
}) {
  const iconCls =
    tone === "warn"
      ? "bg-[#F8E8D3] text-[#C77D2E]"
      : tone === "zero"
        ? "bg-[#EDF1EE] text-[#95A39B]"
        : "bg-[#EAF3EE] text-[#2D6A4F]";
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg border border-[#D7E8DE] bg-white px-3 pb-3 pt-3.5 text-center transition-transform hover:-translate-y-0.5">
      <span className={`grid h-9 w-9 place-items-center rounded-full ${iconCls}`}>
        <Icon size={18} />
      </span>
      <span className="text-[11.5px] font-medium text-[#6A7A72]">{label}</span>
      <span
        className={`text-2xl font-bold leading-none tabular-nums ${tone === "zero" ? "text-[#95A39B]" : "text-[#1C2B25]"}`}
      >
        {value}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: "draft" | "sent" | "approved" }) {
  if (status === "approved")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF3EE] px-2.5 py-1 text-[11px] font-bold text-[#1B4332] ring-1 ring-inset ring-[#D7E8DE]">
        <CheckCircle2 size={12} className="text-[#52B788]" /> معتمد
      </span>
    );
  if (status === "sent")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 ring-1 ring-inset ring-blue-200">
        <Clock size={12} /> مرسل
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D7E2DB] bg-[#EDF1EE] px-2.5 py-1 text-[11px] font-bold text-[#6A7A72]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#95A39B]" />
      بانتظار الرفع
    </span>
  );
}

// ---------- wizard ----------

export function TakmeelWizard({
  teams,
  employees,
  vehicles,
  proxies,
  faultByVehicle = {},
  initialTeam,
  onClose,
  onSubmit,
  dark = false,
}: {
  teams: Team[];
  employees: EmployeeSummary[];
  vehicles: VehicleSummary[];
  proxies: Proxy[];
  /** Active maintenance fault per vehicle id, to pre-fill the vehicle step. */
  faultByVehicle?: Record<number, string>;
  initialTeam: string;
  onClose: () => void;
  onSubmit: (r: TakmeelResult) => void;
  /** Dark/transparent theme for use over the Rabea pages (substitute takmeel). */
  dark?: boolean;
}) {
  const [step, setStep] = useState(1);
  const [team, setTeam] = useState(initialTeam || teams[0]?.name || "");
  const [counts, setCounts] = useState<Record<CatKey, number>>({
    mission: 0,
    absent: 0,
    suspended: 0,
    catering: 0,
  });
  const [selected, setSelected] = useState<Record<CatKey, number[]>>({
    mission: [],
    absent: [],
    suspended: [],
    catering: [],
  });
  const [vrows, setVrows] = useState<VehicleRow[]>(() => toVehicleRows(vehicles, faultByVehicle));

  const teamId = teams.find((t) => t.name === team)?.id ?? null;
  const members = employees.filter((e) => e.team_id === teamId);
  const nonPresentSum = CATS.reduce((s, c) => s + counts[c.key], 0);
  const present = members.length - nonPresentSum;
  // Auto-linked proxies: substitute (from another team) covers a member of this team.
  const teamProxies = proxies.filter((p) => p.delegator_team === team && !p.settled);
  const needsNames = nonPresentSum > 0;

  function resetForTeam(name: string) {
    setTeam(name);
    setCounts({ mission: 0, absent: 0, suspended: 0, catering: 0 });
    setSelected({ mission: [], absent: [], suspended: [], catering: [] });
  }
  function setCount(key: CatKey, n: number) {
    setCounts((c) => ({ ...c, [key]: n }));
    setSelected((s) => ({ ...s, [key]: s[key].slice(0, n) }));
  }

  const allChosenIds = new Set(CATS.flatMap((c) => selected[c.key]));
  function toggle(cat: CatKey, id: number) {
    setSelected((s) => {
      const cur = s[cat];
      if (cur.includes(id)) return { ...s, [cat]: cur.filter((x) => x !== id) };
      if (cur.length >= counts[cat]) return s;
      return { ...s, [cat]: [...cur, id] };
    });
  }

  // A delegator covered by a proxy is OFF; his substitute (from another team)
  // takes his place in the present list.
  const delegatorIds = new Set(teamProxies.map((p) => p.delegator_id));
  const subs = teamProxies
    .map((p) => employees.find((e) => e.id === p.substitute_id))
    .filter((e): e is EmployeeSummary => !!e);
  const subIds = new Set(subs.map((s) => s.id));
  const presentMembers = [
    ...members.filter((m) => !allChosenIds.has(m.id) && !delegatorIds.has(m.id)),
    ...subs,
  ];
  const specCounts = countSpecs(presentMembers.map((m) => m.specialty));

  function next() {
    if (step === 1) {
      if (!teamId) {
        toast.error("اختر الفرقة");
        return;
      }
      if (nonPresentSum > members.length) {
        toast.error("العدد أكبر من أفراد الفرقة");
        return;
      }
      setStep(needsNames ? 2 : 3);
      return;
    }
    if (step === 2) {
      for (const c of CATS) {
        if (selected[c.key].length !== counts[c.key]) {
          toast.error(`حدّد ${counts[c.key]} في «${c.label}»`);
          return;
        }
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      const missing = vrows.find((v) => v.state === "صيانة" && !v.fault.trim());
      if (missing) {
        toast.error(`أدخل نوع العطل للآلية في الصيانة: ${missing.name}`);
        return;
      }
      setStep(4);
    }
  }
  function back() {
    if (step === 4) setStep(3);
    else if (step === 3) setStep(needsNames ? 2 : 1);
    else if (step === 2) setStep(1);
  }
  function submit() {
    onSubmit({
      team,
      presentCount: presentMembers.length,
      present: presentMembers,
      subIds: [...subIds],
      specCounts,
      named: CATS.filter((c) => counts[c.key] > 0).map((c) => ({
        cat: c.label,
        members: members.filter((m) => selected[c.key].includes(m.id)),
      })),
      proxies: teamProxies,
      vehicles: vrows,
    });
  }

  const STEP_LABELS = ["الفرقة", "الأسماء", "الآليات", "المراجعة"];

  // Gold buttons (over the dark Rabea pages) vs the default green Button.
  const goldBtn =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-injaz-gold-soft px-5 py-2 text-sm font-bold text-[#0d3a24] transition-all duration-200 hover:-translate-y-px hover:bg-white";
  const ghostBtn =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-sm font-bold text-white/85 transition-colors hover:bg-white/10";

  return (
    <Modal
      open
      onClose={onClose}
      title="التكميل اليومي"
      size="xl"
      dark={dark}
      footer={
        dark ? (
          <>
            <button type="button" className={ghostBtn} onClick={step > 1 ? back : onClose}>
              {step > 1 ? "السابق" : "إلغاء"}
            </button>
            <button type="button" className={goldBtn} onClick={step < 4 ? next : submit}>
              {step < 4 ? "التالي ←" : "إرسال التكميل ←"}
            </button>
          </>
        ) : (
          <>
            {step > 1 ? (
              <Button variant="secondary" onClick={back}>السابق</Button>
            ) : (
              <Button variant="secondary" onClick={onClose}>إلغاء</Button>
            )}
            {step < 4 ? (
              <Button onClick={next}>التالي ←</Button>
            ) : (
              <Button onClick={submit}>إرسال التكميل ←</Button>
            )}
          </>
        )
      }
    >
      <div className={dark ? "takmeel-dark" : undefined}>
      <div className="mb-5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
        {STEP_LABELS.map((label, i) => {
          const n = i + 1;
          const active = n === step;
          const done = n < step;
          return (
            <span
              key={label}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ring-1 ring-inset ${
                active
                  ? "bg-brand-700 text-white ring-brand-600"
                  : done
                    ? "bg-brand-50 text-brand-700 ring-brand-200"
                    : "bg-surface-100 text-surface-500 ring-surface-200"
              }`}
            >
              {n}. {label}
            </span>
          );
        })}
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <div className="max-w-xs">
            <SelectField
              label="الفرقة المستلمة"
              value={team}
              onChange={(e) => resetForTeam(e.target.value)}
              options={teams.map((t) => ({ value: t.name, label: `الفرقة ${t.name}` }))}
            />
          </div>
          <p className="text-sm text-surface-600">
            الفرقة {team} — العدد الكلي:{" "}
            <span className="font-bold text-surface-900">{members.length}</span> أفراد
          </p>
          <div>
            <p className="mb-2 text-sm font-bold text-surface-900">أدخل من ليس موجوداً:</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CATS.map((c) => (
                <div key={c.key} className="rounded-xl border border-surface-200 bg-surface-50 p-3 text-center">
                  <p className="mb-2 text-xs font-bold text-surface-600">{c.label}</p>
                  <input
                    type="number"
                    min={0}
                    max={members.length}
                    value={counts[c.key]}
                    onChange={(e) =>
                      setCount(c.key, Math.max(0, Math.min(members.length, Number(e.target.value) || 0)))
                    }
                    className="w-16 rounded-md border border-surface-300 bg-white px-2 py-1.5 text-center text-lg font-black tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </div>
              ))}
            </div>
          </div>
          <div
            className={`rounded-xl border px-4 py-3 ${
              nonPresentSum > members.length ? "border-red-300 bg-red-50" : "border-brand-300 bg-brand-50"
            }`}
          >
            {nonPresentSum > members.length ? (
              <p className="flex items-center gap-2 text-sm font-bold text-red-700">
                <AlertTriangle size={16} /> العدد أكبر من أفراد الفرقة
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-sm font-bold text-brand-800">
                <CheckCircle2 size={16} className="text-brand-600" />
                الموجود: <span className="text-xl tabular-nums">{present}</span>
              </p>
            )}
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <p className="text-sm text-surface-600">حدّد الأفراد لكل بند:</p>
          {CATS.filter((c) => counts[c.key] > 0).map((c) => (
            <div key={c.key} className="rounded-xl border border-surface-200 p-3">
              <p className="mb-2 text-sm font-bold text-surface-900">
                {c.label} ({selected[c.key].length}/{counts[c.key]})
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {members.map((m) => {
                  const checked = selected[c.key].includes(m.id);
                  const inOther = allChosenIds.has(m.id) && !checked;
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        inOther
                          ? "cursor-not-allowed border-surface-200 bg-surface-50 opacity-40"
                          : "cursor-pointer border-surface-200 hover:border-brand-300 hover:bg-brand-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={inOther}
                        onChange={() => toggle(c.key, m.id)}
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span className="font-medium text-surface-900">{m.name}</span>
                      <span className="text-xs text-surface-500">({m.specialty})</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-3">
          <p className="text-sm text-surface-600">حالة الآليات</p>
          {vrows.length === 0 ? (
            <p className="py-6 text-center text-sm text-surface-500">لا توجد آليات مسجّلة</p>
          ) : (
            vrows.map((v) => (
              <div key={v.id} className="rounded-xl border border-surface-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="font-bold text-surface-900">{v.name}</span>
                  <div className="w-40">
                    <SelectField
                      label=""
                      value={v.state}
                      onChange={(e) =>
                        setVrows((list) =>
                          list.map((x) => (x.id === v.id ? { ...x, state: e.target.value as VState } : x)),
                        )
                      }
                      options={V_STATES.map((s) => ({ value: s, label: s }))}
                    />
                  </div>
                </div>
                {v.state !== "جاهزة" ? (
                  <input
                    type="text"
                    value={v.fault}
                    placeholder="نوع العطل"
                    onChange={(e) =>
                      setVrows((list) => list.map((x) => (x.id === v.id ? { ...x, fault: e.target.value } : x)))
                    }
                    className="mt-2 w-full rounded-md border border-surface-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-4">
          <section className="rounded-xl border border-surface-200 bg-surface-50 p-4">
            <h4 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-surface-900">
              <Users size={16} className="text-brand-700" /> القوة البشرية — الفرقة {team}
            </h4>
            <p className="text-sm text-surface-700">
              الموجود: <span className="font-black text-brand-700">{presentMembers.length}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(specCounts).map(([s, n]) => (
                <span
                  key={s}
                  className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-inset ring-brand-200"
                >
                  {s}: {n}
                </span>
              ))}
            </div>

            <div className="mt-3">
              <ReadinessWarning specCounts={specCounts} />
            </div>

            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-bold text-surface-500">
                أسماء الموجودين ({presentMembers.length})
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {presentMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium text-surface-900">{m.name}</span>
                      {subIds.has(m.id) ? (
                        <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                          بديل
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-surface-400">{m.specialty}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 space-y-1 text-sm">
              {CATS.filter((c) => counts[c.key] > 0)
                // الغياب دائماً في الأعلى عند وجوده
                .slice()
                .sort((a, b) => (a.key === "absent" ? -1 : b.key === "absent" ? 1 : 0))
                .map((c) => {
                  const isAbsent = c.key === "absent";
                  const isMission = c.key === "mission";
                  const names =
                    members
                      .filter((m) => selected[c.key].includes(m.id))
                      .map((m) => `${m.name} (${m.specialty})`)
                      .join("، ") || "—";
                  let cls = "text-surface-700";
                  let labelCls = "text-surface-500";
                  if (isAbsent) {
                    cls = "rounded-md bg-red-50 px-2 py-1 font-bold text-red-700 ring-1 ring-inset ring-red-200";
                    labelCls = "text-red-600";
                  } else if (isMission) {
                    cls = "rounded-md bg-blue-50 px-2 py-1 font-bold text-blue-700 ring-1 ring-inset ring-blue-200";
                    labelCls = "text-blue-600";
                  }
                  return (
                    <p key={c.key} className={cls}>
                      <span className={labelCls}>{c.label}:</span> {names}
                    </p>
                  );
                })}
            </div>

            {teamProxies.length > 0 ? (
              <div className="mt-3 rounded-lg border border-[#f0d9b3] bg-[#F8E8D3] px-3 py-2">
                <p className="mb-0.5 text-[11px] font-bold text-[#C77D2E]">الوكالات</p>
                {teamProxies.map((p, i) => (
                  <p key={i} className="text-sm text-[#8f561d]">
                    {p.substitute_name} (فرقة {p.substitute_team ?? "—"}) ينوب عن {p.delegator_name}
                  </p>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-surface-200 bg-surface-50 p-4">
            <h4 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-surface-900">
              <Truck size={16} className="text-brand-700" /> الآليات
            </h4>
            <div className="mb-3 flex flex-wrap gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-brand-700 ring-1 ring-inset ring-brand-200">
                <CheckCircle2 size={12} /> جاهزة: {vrows.filter((v) => v.state === "جاهزة").length}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-amber-700 ring-1 ring-inset ring-amber-200">
                <AlertTriangle size={12} /> عطلانة: {vrows.filter((v) => v.state === "عطلانة").length}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-red-700 ring-1 ring-inset ring-red-200">
                <Wrench size={12} /> صيانة: {vrows.filter((v) => v.state === "صيانة").length}
              </span>
            </div>
            <div className="space-y-1.5">
              {vrows.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-200 bg-white px-3 py-2"
                >
                  <span className="text-sm font-medium text-surface-900">{v.name}</span>
                  <div className="flex items-center gap-2">
                    {v.state !== "جاهزة" && v.fault ? (
                      <span className="text-xs text-surface-500">{v.fault}</span>
                    ) : null}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${V_BADGE[v.state]}`}
                    >
                      {v.state}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
      </div>
    </Modal>
  );
}
