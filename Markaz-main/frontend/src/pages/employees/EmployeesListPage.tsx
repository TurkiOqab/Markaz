import { ArrowLeft, Plus, Search, Star, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listEmployees } from "../../api/employees";
import { listTeams } from "../../api/teams";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import { RANKS, SPECIALTIES } from "../../constants/enums";
import type { EmployeeSummary, Team } from "../../types/models";

// ─────────────────────────────────────────────────────────────
// Performance tone — single source of truth for color thresholds.
// >70 جيد · 50-70 متوسط · <50 ضعيف · null → neutral
// ─────────────────────────────────────────────────────────────

type Tone = "ok" | "mid" | "low" | "na";

function toneFor(score: number | null | undefined): Tone {
  if (score == null) return "na";
  if (score > 70) return "ok";
  if (score >= 50) return "mid";
  return "low";
}

// Specialty → chip class (matches handoff design tokens).
function specClass(specialty: string): string {
  if (specialty === "سائق") return "driver";
  if (specialty === "غواص") return "diver";
  if (specialty === "مسعف") return "medic";
  if (specialty === "دفاع مدني") return "civdef";
  return "other";
}

// Team-level avg + meta computed from members on the frontend.
interface TeamSummary {
  team: Team;
  count: number;
  avg: number | null;
  topMember: EmployeeSummary | null;
}

// Two initials from an Arabic name for the avatar.
function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return parts[0][0] + parts[1][0];
}

// ─────────────────────────────────────────────────────────────

export function EmployeesListPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  const [specFilter, setSpecFilter] = useState("");
  const [rankFilter, setRankFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, teamRes] = await Promise.all([
        listEmployees({ page: 1, page_size: 200 }),
        listTeams(),
      ]);
      setEmployees(empRes.items);
      setTeams(teamRes.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل البيانات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Team summaries (count + avg + top performer) — computed from the full
  // employee list so the cards always show the true picture regardless of filters.
  const teamSummaries: TeamSummary[] = useMemo(() => {
    const byTeam = new Map<number, EmployeeSummary[]>();
    for (const e of employees) {
      if (e.specialty === "مدرب") continue;  // trainers are admin, not on team cards
      const arr = byTeam.get(e.team_id) ?? [];
      arr.push(e);
      byTeam.set(e.team_id, arr);
    }
    return teams.map((t) => {
      const members = byTeam.get(t.id) ?? [];
      const ratings = members
        .map((m) => m.rating_score)
        .filter((r): r is number => r != null);
      const avg = ratings.length
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;
      const topMember = members.reduce<EmployeeSummary | null>((best, m) => {
        if (m.rating_score == null) return best;
        if (best == null || (m.rating_score > (best.rating_score ?? -1))) return m;
        return best;
      }, null);
      return { team: t, count: members.length, avg, topMember };
    });
  }, [employees, teams]);

  // Filtered list for the per-team sections.
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return employees.filter((e) => {
      if (teamFilter && String(e.team_id) !== teamFilter) return false;
      if (specFilter && e.specialty !== specFilter) return false;
      if (rankFilter && e.rank !== rankFilter) return false;
      if (needle) {
        if (
          !e.name.toLowerCase().includes(needle) &&
          !e.national_id.toLowerCase().includes(needle)
        ) return false;
      }
      return true;
    });
  }, [employees, q, teamFilter, specFilter, rankFilter]);

  // Group filtered by team (+ admin section for مدرب).
  const groups = useMemo(() => {
    const byTeam = new Map<number, EmployeeSummary[]>();
    const admins: EmployeeSummary[] = [];
    for (const e of filtered) {
      if (e.specialty === "مدرب") { admins.push(e); continue; }
      const arr = byTeam.get(e.team_id) ?? [];
      arr.push(e);
      byTeam.set(e.team_id, arr);
    }
    const out: { key: string; team: Team | null; members: EmployeeSummary[]; avg: number | null }[] = teams
      .filter((t) => byTeam.has(t.id))
      .map((t) => {
        const members = byTeam.get(t.id)!;
        const r = members.map((m) => m.rating_score).filter((x): x is number => x != null);
        const avg = r.length ? Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10 : null;
        return { key: `team-${t.id}`, team: t, members, avg };
      });
    if (admins.length > 0) out.push({ key: "admin", team: null, members: admins, avg: null });
    return out;
  }, [filtered, teams]);

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700">
              <Users size={20} />
            </span>
            الموظفون والفرق
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            إدارة أعضاء الفرق · التقييم الشهري · العهد الشخصية والشهادات
          </p>
        </div>
        <Link to="/employees/new">
          <Button>
            <Plus size={14} /> إضافة موظف
          </Button>
        </Link>
      </header>

      {/* Team cards (3) — average rating ring + name + count + top performer */}
      <section className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {teamSummaries.map((s) => <TeamCard key={s.team.id} summary={s} />)}
      </section>

      {/* Filters bar */}
      <section className="flex flex-wrap items-center gap-2.5">
        <div className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-surface-300 bg-white px-3 max-w-sm">
          <Search size={14} className="text-surface-500" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث بالاسم أو الرقم الوطني…"
            className="w-full border-0 bg-transparent text-sm text-surface-900 placeholder:text-surface-400 focus:outline-none"
          />
        </div>
        <FilterSelect label="الفرقة" value={teamFilter} onChange={setTeamFilter}
          options={[{ value: "", label: "كل الفرق" }, ...teams.map((t) => ({ value: String(t.id), label: t.name }))]}
        />
        <FilterSelect label="التخصص" value={specFilter} onChange={setSpecFilter}
          options={[{ value: "", label: "كل التخصصات" }, ...SPECIALTIES.map((s) => ({ value: s, label: s }))]}
        />
        <FilterSelect label="الرتبة" value={rankFilter} onChange={setRankFilter}
          options={[{ value: "", label: "كل الرتب" }, ...RANKS.map((r) => ({ value: r, label: r }))]}
        />
        <span className="ms-auto text-xs text-surface-500">
          عرض <b className="text-surface-900">{filtered.length}</b> من <b className="text-surface-900">{employees.length}</b>
        </span>
      </section>

      {/* Body — per-team sections */}
      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-surface-300 bg-white px-6 py-14 text-center shadow-soft-green">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Users size={28} />
          </div>
          <h3 className="text-base font-bold text-surface-900">لا يوجد موظفون مطابقون</h3>
          <p className="mt-1 text-sm text-surface-500">جرّب تخفيف الفلاتر، أو أضف موظفاً جديداً.</p>
          <div className="mt-4">
            <Link to="/employees/new"><Button><Plus size={14} /> إضافة موظف</Button></Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <TeamSection key={g.key} team={g.team} members={g.members} avg={g.avg} />
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Helpers (filter select)
// ─────────────────────────────────────────────────────────────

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
// Team summary card
// ─────────────────────────────────────────────────────────────

function TeamCard({ summary }: { summary: TeamSummary }) {
  const { team, count, avg, topMember } = summary;
  const tone = toneFor(avg);
  // For a ring at radius=30, circumference = 2πr ≈ 188.5.
  const CIRC = 188.5;
  const pct = Math.max(0, Math.min(100, avg ?? 0));
  const dashOffset = CIRC * (1 - pct / 100);

  return (
    <article className="relative grid grid-cols-[1fr_auto] items-center gap-4 overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-4 shadow-soft-green transition-all hover:-translate-y-0.5 hover:shadow-lift-green">
      <span className={`absolute inset-x-0 top-0 h-[3px] team-card-strip s-${tone}`} />
      <div className="min-w-0">
        <div className="mb-1 text-base font-extrabold text-surface-900">الفرقة {team.name}</div>
        <div className="mb-2 text-xs text-surface-500">
          <b className="text-surface-700 font-bold">{count}</b> أعضاء
        </div>
        {topMember ? (
          <div className="inline-flex items-center gap-1.5 text-[11.5px] text-surface-500">
            <Star size={12} className="text-amber-600" />
            الأفضل: <b className="text-brand-700 font-bold">{topMember.name} · {topMember.rating_score?.toFixed(1)}</b>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col items-center gap-1">
        <div className="relative h-[76px] w-[76px]">
          <svg viewBox="0 0 70 70" className="rating-ring h-full w-full">
            <circle className="ring-bg" cx="35" cy="35" r="30" fill="none" strokeWidth="6" />
            <circle
              className={`ring-fg s-${tone}`}
              cx="35" cy="35" r="30" fill="none" strokeWidth="6"
              strokeDasharray={CIRC}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-[20px] font-extrabold leading-none tracking-tight text-surface-900 tabular-nums">
                {avg != null ? avg.toFixed(1) : "—"}
              </div>
              <div className="mt-0.5 text-[10px] text-surface-400">من 100</div>
            </div>
          </div>
        </div>
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-surface-500">متوسط التقييم</div>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// Team section + employee rows
// ─────────────────────────────────────────────────────────────

function TeamSection({
  team, members, avg,
}: {
  team: Team | null;
  members: EmployeeSummary[];
  avg: number | null;
}) {
  const tone = toneFor(avg);
  const label = team ? `الفرقة ${team.name}` : "اداري";
  const badge = team ? team.name : "د";
  return (
    <section>
      <header className="mb-2.5 flex items-center justify-between px-1">
        <h3 className="flex items-center gap-2.5 text-[13.5px] font-bold text-surface-700">
          <span className={`grid h-6 w-6 place-items-center rounded-md text-[11px] font-extrabold ${
            tone === "ok" ? "bg-brand-50 text-brand-700"
            : tone === "mid" ? "bg-amber-50 text-amber-700"
            : tone === "low" ? "bg-red-50 text-red-700"
            : "bg-surface-100 text-surface-500"
          }`}>
            {badge}
          </span>
          {label}
        </h3>
        <span className="text-[11.5px] text-surface-500">
          <b className="text-surface-700 font-bold">{members.length}</b> عضو
          {avg != null ? <> · متوسط <b className="text-surface-700 font-bold">{avg.toFixed(1)}</b></> : null}
        </span>
      </header>
      <ul className="flex flex-col gap-2">
        {members.map((m) => <EmployeeRow key={m.id} emp={m} />)}
      </ul>
    </section>
  );
}

function EmployeeRow({ emp }: { emp: EmployeeSummary }) {
  const tone = toneFor(emp.rating_score);
  // Ring SVG for the avatar (r=22 → circumference ≈ 138.2).
  const CIRC = 138.2;
  const pct = Math.max(0, Math.min(100, emp.rating_score ?? 0));
  const dashOffset = CIRC * (1 - pct / 100);
  const spec = specClass(emp.specialty);

  return (
    <li>
      <Link
        to={`/employees/${emp.id}`}
        className="group grid grid-cols-[56px_minmax(0,1.5fr)_auto_1px_auto_auto_auto] items-center gap-3 rounded-xl border border-surface-300 bg-white px-3.5 py-3 transition-all hover:-translate-y-px hover:border-surface-400 hover:bg-surface-50 hover:shadow-soft-green md:gap-5"
      >
        {/* Avatar with rating ring */}
        <div className="relative h-14 w-14 shrink-0">
          <svg viewBox="0 0 50 50" className="rating-ring absolute inset-0 h-full w-full">
            <circle className="ring-bg" cx="25" cy="25" r="22" fill="none" strokeWidth="3" />
            <circle
              className={`ring-fg s-${tone}`}
              cx="25" cy="25" r="22" fill="none" strokeWidth="3"
              strokeDasharray={CIRC}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className={`absolute inset-1.5 grid place-items-center rounded-full text-sm font-bold ${
            tone === "ok" ? "bg-brand-50 text-brand-700"
            : tone === "mid" ? "bg-amber-50 text-amber-700"
            : tone === "low" ? "bg-red-50 text-red-700"
            : "bg-surface-100 text-surface-500"
          }`}>
            {emp.photo_path ? (
              <img
                src={`/uploads/${emp.photo_path}`}
                alt={emp.name}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              initials(emp.name)
            )}
          </div>
        </div>

        {/* Name + rank + specialty chip */}
        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="truncate text-[14.5px] font-bold text-surface-900">{emp.name}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-surface-500">
            <span className="text-surface-700">{emp.rank}</span>
            <span className="inline-block h-1 w-1 rounded-full bg-surface-300" />
            <span className={`spec-chip ${spec}`}>{emp.specialty}</span>
          </div>
        </div>

        {/* Stats: rating · certs · proxy balance */}
        <Stat value={emp.rating_score != null ? emp.rating_score.toFixed(1) : "—"} label="التقييم" zero={emp.rating_score == null} />
        <span className="hidden h-8 w-px self-center bg-surface-200 md:block" />
        <Stat value={emp.certifications_count} label="شهادات" zero={emp.certifications_count === 0} />
        <Stat value={emp.proxy_balance} label="رصيد وكالات" zero={emp.proxy_balance === 0} amber={emp.proxy_balance >= 2} />

        {/* Arrow */}
        <span className="grid h-[26px] w-[26px] place-items-center rounded-md text-surface-400 transition-all group-hover:bg-brand-50 group-hover:text-brand-700">
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
        </span>
      </Link>
    </li>
  );
}

function Stat({
  value, label, zero, amber,
}: { value: number | string; label: string; zero?: boolean; amber?: boolean }) {
  return (
    <div className="flex min-w-[64px] flex-col items-center gap-0.5 px-1">
      <div className={`text-[18px] font-extrabold leading-none tabular-nums tracking-tight ${
        zero ? "text-surface-400" : amber ? "text-amber-700" : "text-surface-900"
      }`}>
        {value}
      </div>
      <div className="text-[10.5px] font-medium text-surface-500">{label}</div>
    </div>
  );
}
