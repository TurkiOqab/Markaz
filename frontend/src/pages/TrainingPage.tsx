import {
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus,
  Save,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { listEmployees } from "../api/employees";
import { listTeams } from "../api/teams";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { FITNESS_INFO, TOPICS } from "../lib/trainingSchedule";
import type { EmployeeSummary, Team } from "../types/models";

/**
 * "التدريب" — design-only page (mock data, visual save). Shows the monthly
 * training schedule (fixed on-the-job rotation + Friday fitness + qualitative
 * sessions), and per-session evaluation of the trainer and the individuals.
 * Scores are computed live. No backend.
 */

let _uid = 0;
const uid = () => `q${++_uid}`;

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function isoDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function dayLabel(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
}
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------- types ----------

type TType = "التدريب على رأس العمل" | "لياقة" | "نوعي";

interface Session {
  id: string;
  date: string; // YYYY-MM-DD
  topic: string;
  type: TType;
  details?: string;
  equipment?: string[];
  place?: string;
  trainer?: string;
}

interface IndivScore {
  pre: number; // 1-20
  post: number; // 1-20
  performance: number; // 1-10
  interaction: number; // 1-10
}
interface TrainerEval {
  name: string;
  clarity: number; // 1-10
  prep: number; // 1-10
  management: number; // 1-10
}
interface SessionEval {
  trainer: TrainerEval;
  rows: Record<string, IndivScore>;
}

interface Person {
  id: string;
  name: string;
}

interface MemberGroups {
  others: Person[];
  drivers: Person[];
  divers: Person[];
}

// Real employees of the team, split: drivers (سائق) and divers (غواص) get their
// own lists; everyone else goes in the main list. teamId null = all teams.
function groupMembers(employees: EmployeeSummary[], teamId: number | null): MemberGroups {
  const inTeam = teamId == null ? employees : employees.filter((e) => e.team_id === teamId);
  const toP = (e: EmployeeSummary): Person => ({ id: String(e.id), name: e.name });
  return {
    drivers: inTeam.filter((e) => e.specialty === "سائق").map(toP),
    divers: inTeam.filter((e) => e.specialty === "غواص").map(toP),
    others: inTeam
      .filter((e) => e.specialty !== "سائق" && e.specialty !== "غواص")
      .map(toP),
  };
}

// ---------- type badge ----------

const TYPE_BADGE: Record<TType, string> = {
  "التدريب على رأس العمل": "bg-brand-50 text-brand-700 ring-brand-200",
  "لياقة": "bg-blue-50 text-blue-700 ring-blue-200",
  "نوعي": "bg-amber-50 text-amber-700 ring-amber-200",
};
const TYPE_STRIPE: Record<TType, string> = {
  "التدريب على رأس العمل": "bg-brand-600",
  "لياقة": "bg-blue-600",
  "نوعي": "bg-amber-500",
};

const ORDINALS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"];

function weekdayName(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return DAYS[new Date(y, m - 1, d).getDay()];
}
function weekStartIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(d - date.getDay()); // back to Sunday
  return isoDate(date);
}
function weekRangeLabel(startIso: string): string {
  const [y, m, d] = startIso.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${start.getDate()} - ${end.getDate()} ${MONTHS[end.getMonth()]}`;
}

// ---------- fixed monthly schedule ----------

function buildFixedSessions(year: number, month: number): Session[] {
  const out: Session[] = [];
  const firstDow = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= days; d++) {
    const date = new Date(year, month, d);
    const iso = isoDate(date);
    const wd = date.getDay(); // 0 Sun .. 6 Sat
    // Sunday-start week row → one on-the-job topic shared across the whole week.
    const weekIndex = Math.floor((d - 1 + firstDow) / 7);
    if (wd === 0 || wd === 1 || wd === 2) out.push(fixed(iso, weekIndex));
    else if (wd === 5) out.push(fitness(iso));
  }
  return out;
}
function fixed(iso: string, weekIndex: number): Session {
  const t = TOPICS[weekIndex % TOPICS.length];
  return {
    id: `fixed-${iso}`,
    date: iso,
    topic: t.title,
    details: t.details,
    equipment: t.equipment,
    type: "التدريب على رأس العمل",
  };
}
function fitness(iso: string): Session {
  return {
    id: `fit-${iso}`,
    date: iso,
    topic: FITNESS_INFO.title,
    details: FITNESS_INFO.details,
    equipment: FITNESS_INFO.equipment,
    type: "لياقة",
  };
}

// Seeded evaluated example session.
const EXAMPLE_ID = "fixed-2026-05-17";
const SEED_EVAL: Record<string, SessionEval> = {
  [EXAMPLE_ID]: {
    trainer: { name: "الرقيب أول فهد الحربي", clarity: 9, prep: 8, management: 9 },
    rows: {},
  },
};

// ---------- calculations ----------

function trainerAvg(t: TrainerEval): number {
  return r1((t.clarity + t.prep + t.management) / 3);
}
function indivScore(s: IndivScore): number {
  // Three equal thirds: performance, interaction, and post-test (20 → 10).
  return r2((s.performance + s.interaction + s.post / 2) / 3);
}

// ---------- page ----------

export function TrainingPage() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const [qualitative, setQualitative] = useState<Session[]>([]);
  const [evalMap, setEvalMap] = useState<Record<string, SessionEval>>(SEED_EVAL);
  const [evaluated, setEvaluated] = useState<Record<string, boolean>>({ [EXAMPLE_ID]: true });
  const [teamMap, setTeamMap] = useState<Record<string, string>>({ [EXAMPLE_ID]: "أ" });
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    listEmployees({ page_size: 200 })
      .then((res) => setEmployees(res.items))
      .catch(() => undefined);
    listTeams()
      .then((res) => setTeams(res.items))
      .catch(() => undefined);
  }, []);

  const trainerNames = useMemo(
    () => employees.filter((e) => e.specialty === "مدرب").map((e) => e.name),
    [employees],
  );
  const teamNames = useMemo(() => teams.map((t) => t.name), [teams]);
  const teamIdByName = useMemo(() => new Map(teams.map((t) => [t.name, t.id])), [teams]);

  const sessions = useMemo(() => {
    const fixedList = buildFixedSessions(year, month);
    const q = qualitative.filter((s) => {
      const [y, m] = s.date.split("-").map(Number);
      return y === year && m - 1 === month;
    });
    return [...fixedList, ...q].sort((a, b) => a.date.localeCompare(b.date));
  }, [year, month, qualitative]);

  const weekGroups = useMemo(() => {
    const map = new Map<string, Session[]>();
    for (const s of sessions) {
      const wk = weekStartIso(s.date);
      const arr = map.get(wk) ?? [];
      arr.push(s);
      map.set(wk, arr);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, list], i) => ({ key, label: ORDINALS[i] ?? `${i + 1}`, sessions: list }));
  }, [sessions]);

  const selected = sessions.find((s) => s.id === selectedId) ?? null;
  const selectedTeam = selected ? teamMap[selected.id] ?? teamNames[0] ?? "أ" : "أ";
  const groups = useMemo(() => {
    const tid = selectedTeam === "الكل" ? null : teamIdByName.get(selectedTeam) ?? null;
    return groupMembers(employees, tid);
  }, [employees, teamIdByName, selectedTeam]);

  function getEval(s: Session): SessionEval {
    return (
      evalMap[s.id] ?? {
        trainer: { name: s.trainer ?? "", clarity: 0, prep: 0, management: 0 },
        rows: {},
      }
    );
  }

  function setTrainer(id: string, patch: Partial<TrainerEval>) {
    setEvalMap((m) => {
      const cur = m[id] ?? getEval(selected!);
      return { ...m, [id]: { ...cur, trainer: { ...cur.trainer, ...patch } } };
    });
  }
  function setRow(id: string, personId: string, patch: Partial<IndivScore>) {
    setEvalMap((m) => {
      const cur = m[id] ?? getEval(selected!);
      const row = cur.rows[personId] ?? { pre: 0, post: 0, performance: 0, interaction: 0 };
      return { ...m, [id]: { ...cur, rows: { ...cur.rows, [personId]: { ...row, ...patch } } } };
    });
  }

  // ---- Evaluation screen (opens when a session is selected) ----
  if (selected) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1 text-sm font-bold text-surface-500 transition-colors hover:text-brand-700"
        >
          <ChevronRight size={16} /> العودة لجدول التدريب
        </button>
        <SessionDetail
          key={selected.id}
          session={selected}
          team={selectedTeam}
          teamNames={teamNames}
          onTeam={(t) => setTeamMap((m) => ({ ...m, [selected.id]: t }))}
          groups={groups}
          trainerOptions={trainerNames}
          evalData={getEval(selected)}
          onTrainer={(patch) => setTrainer(selected.id, patch)}
          onRow={(pid, patch) => setRow(selected.id, pid, patch)}
          onSave={() => {
            setEvaluated((e) => ({ ...e, [selected.id]: true }));
            toast.success("تم حفظ التقييم");
          }}
        />
      </div>
    );
  }

  // ---- Schedule screen ----
  return (
    <div className="space-y-6">
      <PageHeader
        title="التدريب"
        subtitle={`الجدول الشهري — ${MONTHS[month]} ${year}`}
        icon={Award}
        iconTone="brand"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus size={16} /> إضافة تدريب نوعي
          </Button>
        }
      />

      {sessions.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-surface-300 bg-white px-4 py-8 text-center text-sm text-surface-500">
          لا توجد حصص تدريب في هذا الشهر
        </p>
      ) : (
        <div className="space-y-4">
          {weekGroups.slice(0, 4).map((wg) => (
            <section
              key={wg.key}
              className="rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green"
            >
              <header className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-extrabold text-surface-900">الأسبوع {wg.label}</h2>
                <span className="text-[11px] text-surface-500">{weekRangeLabel(wg.key)}</span>
              </header>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {wg.sessions.map((s) => (
                  <SessionCard
                    key={s.id}
                    session={s}
                    selected={false}
                    evaluated={!!evaluated[s.id]}
                    onClick={() => setSelectedId(s.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {adding ? (
        <QualitativeModal
          onClose={() => setAdding(false)}
          onSubmit={(s) => {
            setQualitative((q) => [...q, s]);
            setAdding(false);
            toast.success("تمت إضافة التدريب النوعي");
          }}
        />
      ) : null}
    </div>
  );
}

// ---------- session card ----------

function SessionCard({
  session,
  selected,
  evaluated,
  onClick,
}: {
  session: Session;
  selected: boolean;
  evaluated: boolean;
  onClick: () => void;
}) {
  const d = Number(session.date.split("-")[2]);
  const mm = MONTHS[Number(session.date.split("-")[1]) - 1];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative overflow-hidden rounded-xl border bg-white p-3 text-right transition-all duration-200 ${
        selected
          ? "border-brand-500 ring-2 ring-brand-500/30"
          : "border-surface-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft-green"
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-[3px] ${TYPE_STRIPE[session.type]}`} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-surface-900">{weekdayName(session.date)}</span>
        <span className="text-[11px] text-surface-500">{d} {mm}</span>
      </div>
      <span
        className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${TYPE_BADGE[session.type]}`}
      >
        {session.type}
      </span>
      <p className="mt-2 truncate text-xs text-surface-600">{session.topic}</p>
      <div className="mt-2">
        {evaluated ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700">
            <CheckCircle2 size={12} /> مُقيّم
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
            <Clock size={12} /> بانتظار
          </span>
        )}
      </div>
    </button>
  );
}

// ---------- session detail ----------

const MANAGER = "مدير المركز";

function SessionDetail({
  session,
  team,
  teamNames,
  onTeam,
  groups,
  trainerOptions,
  evalData,
  onTrainer,
  onRow,
  onSave,
}: {
  session: Session;
  team: string;
  teamNames: string[];
  onTeam: (team: string) => void;
  groups: MemberGroups;
  trainerOptions: string[];
  evalData: SessionEval;
  onTrainer: (patch: Partial<TrainerEval>) => void;
  onRow: (personId: string, patch: Partial<IndivScore>) => void;
  onSave: () => void;
}) {
  const tAvg = trainerAvg(evalData.trainer);
  const totalMembers = groups.others.length + groups.drivers.length + groups.divers.length;
  const teamOptions = [
    ...teamNames.map((t) => ({ value: t, label: `الفرقة ${t}` })),
    { value: "الكل", label: "الكل" },
  ];
  const isManager = evalData.trainer.name === MANAGER;
  // Keep the currently-selected name visible even if it isn't in the fetched list.
  const names = Array.from(
    new Set([
      ...(evalData.trainer.name && evalData.trainer.name !== MANAGER ? [evalData.trainer.name] : []),
      ...trainerOptions,
    ]),
  );
  const trainerSelectOptions = [
    ...names.map((n) => ({ value: n, label: n })),
    { value: MANAGER, label: MANAGER },
  ];

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-600" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
              تدريب: {dayLabel(session.date)}
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-surface-900">{session.topic}</h2>
            <p className="mt-0.5 text-xs text-surface-500">
              النوع: {session.type}
              {session.place ? ` · المكان: ${session.place}` : ""}
            </p>
          </div>
          <div className="w-40">
            <SelectField
              label="الفرقة"
              value={team}
              onChange={(e) => onTeam(e.target.value)}
              options={teamOptions}
            />
          </div>
        </div>
      </section>

      {/* training details + equipment */}
      {session.details || (session.equipment && session.equipment.length > 0) ? (
        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green md:grid-cols-2">
          {session.details ? (
            <div>
              <h3 className="mb-1.5 text-sm font-extrabold text-surface-900">تفاصيل التدريب</h3>
              <p className="text-sm leading-relaxed text-surface-600">{session.details}</p>
            </div>
          ) : null}
          {session.equipment && session.equipment.length > 0 ? (
            <div>
              <h3 className="mb-1.5 text-sm font-extrabold text-surface-900">المعدات المستخدمة</h3>
              <div className="flex flex-wrap gap-2">
                {session.equipment.map((item, i) => (
                  <span
                    key={i}
                    className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-inset ring-brand-200"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* trainer evaluation */}
      <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-600" />
        <header className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Award size={18} />
          </span>
          <h3 className="text-sm font-extrabold text-surface-900">تقييم المدرب</h3>
        </header>

        <div className="mb-4 max-w-sm">
          <SelectField
            label="المدرب"
            value={evalData.trainer.name}
            onChange={(e) => onTrainer({ name: e.target.value })}
            placeholder="اختر المدرب"
            options={trainerSelectOptions}
          />
        </div>

        {!isManager ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                { label: "وضوح الشرح", key: "clarity" },
                { label: "التحضير", key: "prep" },
                { label: "إدارة الحصة", key: "management" },
              ] as const
            ).map((c) => (
              <div
                key={c.key}
                className="rounded-xl border border-surface-200 bg-surface-50 p-3 text-center"
              >
                <p className="mb-2 text-xs font-bold text-surface-600">{c.label}</p>
                <div className="flex items-baseline justify-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={evalData.trainer[c.key]}
                    onChange={(e) =>
                      onTrainer({ [c.key]: clampNum(e.target.value, 10) } as Partial<TrainerEval>)
                    }
                    className="w-14 rounded-md border border-surface-300 bg-white px-2 py-1.5 text-center text-lg font-black tabular-nums text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                  <span className="text-xs text-surface-400">/10</span>
                </div>
              </div>
            ))}
            <div className="flex flex-col items-center justify-center rounded-xl border border-brand-300 bg-brand-50 p-3 text-center">
              <p className="mb-1 text-xs font-bold text-brand-700">المتوسط</p>
              <p className="text-3xl font-black leading-none tabular-nums text-brand-700">
                {tAvg.toFixed(1)}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* individuals evaluation */}
      <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-600" />
        <header className="flex items-center gap-2 border-b border-surface-200 px-5 py-4">
          <Users size={16} className="text-brand-700" />
          <h3 className="text-sm font-extrabold text-surface-900">
            تقييم الأفراد (الفرقة {team})
          </h3>
        </header>
        {totalMembers === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-surface-500">
            لا يوجد أفراد في هذه الفرقة
          </p>
        ) : (
          <div className="divide-y divide-surface-200">
            <GroupTable title="الأفراد" tone="brand" members={groups.others} rows={evalData.rows} onRow={onRow} />
            <GroupTable title="السائقون" tone="blue" members={groups.drivers} rows={evalData.rows} onRow={onRow} />
            <GroupTable title="الغواصون" tone="amber" members={groups.divers} rows={evalData.rows} onRow={onRow} />
          </div>
        )}
        <div className="flex justify-end border-t border-surface-200 bg-surface-50 px-5 py-3">
          <Button onClick={onSave}>
            <Save size={16} /> حفظ التقييم
          </Button>
        </div>
      </section>
    </div>
  );
}

// ---------- individuals group table ----------

const GROUP_TONE: Record<"brand" | "blue" | "amber", string> = {
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
};

function GroupTable({
  title,
  tone,
  members,
  rows,
  onRow,
}: {
  title: string;
  tone: "brand" | "blue" | "amber";
  members: Person[];
  rows: Record<string, IndivScore>;
  onRow: (personId: string, patch: Partial<IndivScore>) => void;
}) {
  if (members.length === 0) return null;
  return (
    <div className="px-5 py-4">
      <span
        className={`mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ring-1 ring-inset ${GROUP_TONE[tone]}`}
      >
        {title}
        <span className="tabular-nums opacity-70">{members.length}</span>
      </span>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-right text-sm">
          <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
            <tr>
              <th className="px-4 py-3 text-xs font-bold">الفرد</th>
              <th className="px-3 py-3 text-xs font-bold">قبلي (1-20)</th>
              <th className="px-3 py-3 text-xs font-bold">بعدي (1-20)</th>
              <th className="px-3 py-3 text-xs font-bold">الأداء (1-10)</th>
              <th className="px-3 py-3 text-xs font-bold">التفاعل (1-10)</th>
              <th className="px-3 py-3 text-xs font-bold">الأثر</th>
              <th className="px-3 py-3 text-xs font-bold">الدرجة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-200">
            {members.map((p) => {
              const row = rows[p.id] ?? { pre: 0, post: 0, performance: 0, interaction: 0 };
              const diff = row.post - row.pre;
              return (
                <tr key={p.id}>
                  <td className="px-4 py-2 font-bold text-surface-900">{p.name}</td>
                  <td className="px-3 py-2"><NumCell max={20} value={row.pre} onChange={(v) => onRow(p.id, { pre: v })} /></td>
                  <td className="px-3 py-2"><NumCell max={20} value={row.post} onChange={(v) => onRow(p.id, { post: v })} /></td>
                  <td className="px-3 py-2"><NumCell max={10} value={row.performance} onChange={(v) => onRow(p.id, { performance: v })} /></td>
                  <td className="px-3 py-2"><NumCell max={10} value={row.interaction} onChange={(v) => onRow(p.id, { interaction: v })} /></td>
                  <td className="px-3 py-2">
                    <span className={`text-xs font-bold ${diff > 0 ? "text-brand-700" : "text-surface-500"}`}>
                      {diff > 0 ? `📈 +${diff}` : diff}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-base font-black tabular-nums text-brand-700">
                    {indivScore(row).toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- inputs ----------

function clampNum(raw: string, max: number): number {
  const n = Number(raw);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(max, n));
}

function NumCell({ max, value, onChange }: { max: number; value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      min={0}
      max={max}
      value={value}
      onChange={(e) => onChange(clampNum(e.target.value, max))}
      className="w-16 rounded-md border border-surface-300 px-2 py-1.5 text-center text-sm tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
    />
  );
}

// ---------- add qualitative modal ----------

const PLACES = ["فصل تعليمي", "ميدان"];

function QualitativeModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (s: Session) => void;
}) {
  const [topic, setTopic] = useState("");
  const [date, setDate] = useState(isoDate(new Date()));
  const [place, setPlace] = useState(PLACES[0]);
  const [trainer, setTrainer] = useState("");
  const [details, setDetails] = useState("");
  const [equipment, setEquipment] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim()) {
      toast.error("أدخل عنوان التدريب");
      return;
    }
    onSubmit({
      id: uid(),
      date,
      topic: topic.trim(),
      type: "نوعي",
      details: details.trim() || undefined,
      equipment: equipment
        .split("،")
        .map((s) => s.trim())
        .filter(Boolean),
      place,
      trainer: trainer.trim() || undefined,
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="إضافة تدريب نوعي"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button form="qual-form" type="submit">حفظ</Button>
        </>
      }
    >
      <form id="qual-form" onSubmit={submit} className="space-y-4">
        <TextField
          label="العنوان / الموضوع"
          value={topic}
          placeholder="مثال: التعامل مع المواد الخطرة"
          onChange={(e) => setTopic(e.target.value)}
          required
        />
        <TextField label="التاريخ" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <SelectField
          label="المكان"
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          options={PLACES.map((p) => ({ value: p, label: p }))}
        />
        <TextField label="المدرب" value={trainer} onChange={(e) => setTrainer(e.target.value)} />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-surface-900">تفاصيل التدريب</span>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="rounded-md border border-surface-300 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-surface-500"
          />
        </label>
        <TextField
          label="المعدات المستخدمة (افصل بفاصلة ،)"
          value={equipment}
          placeholder="مثال: حبال، خوذ، أجهزة تنفس"
          onChange={(e) => setEquipment(e.target.value)}
        />
      </form>
    </Modal>
  );
}
