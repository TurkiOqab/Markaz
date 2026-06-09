import {
  ArrowLeft,
  Award,
  CalendarDays,
  Camera,
  IdCard,
  Medal,
  Pencil,
  Star,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { getEmployee, listRatings } from "../../api/employees";
import { listTeams } from "../../api/teams";
import { Loader } from "../../components/Loader";
import type { Employee, MonthlyRating, Team } from "../../types/models";
import { CertificationsTab } from "./tabs/CertificationsTab";
import { EquipmentTab } from "./tabs/EquipmentTab";
import { MainInfoTab } from "./tabs/MainInfoTab";
import { LeavesTab } from "./tabs/LeavesTab";
import { RatingsTab } from "./tabs/RatingsTab";

export type EmployeeTabKey = "main" | "certs" | "equipment" | "ratings" | "leaves";

// ─── Performance tone ───
type Tone = "ok" | "mid" | "low" | "na";
function toneFor(score: number | null | undefined): Tone {
  if (score == null) return "na";
  if (score > 70) return "ok";
  if (score >= 50) return "mid";
  return "low";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return parts[0][0] + parts[1][0];
}

function specClass(specialty: string): string {
  if (specialty === "سائق") return "driver";
  if (specialty === "غواص") return "diver";
  if (specialty === "مسعف") return "medic";
  if (specialty === "دفاع مدني") return "civdef";
  return "other";
}

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const employeeId = id ? Number(id) : NaN;
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [ratings, setRatings] = useState<MonthlyRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<EmployeeTabKey>("main");

  useEffect(() => {
    if (Number.isNaN(employeeId)) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    // We fetch ratings independently of getEmployee because the EmployeeRead
    // payload sometimes returns an empty monthly_ratings array (the data lives
    // in a sibling table), and we need a reliable avg for the Profile Hero.
    Promise.all([getEmployee(employeeId), listTeams(), listRatings(employeeId)])
      .then(([emp, teamRes, ratingsRes]) => {
        setEmployee(emp);
        setTeams(teamRes.items);
        setRatings(ratingsRes.items);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 404) {
          setNotFound(true);
        } else {
          toast.error(err instanceof ApiRequestError ? err.message : "فشل تحميل الموظف");
        }
        setLoading(false);
      });
  }, [employeeId]);

  // Overall avg — prefer the dedicated ratings endpoint, fall back to whatever
  // is embedded in the Employee payload.
  const avg = useMemo<number | null>(() => {
    const source = ratings.length > 0 ? ratings : employee?.monthly_ratings ?? [];
    if (source.length === 0) return null;
    const totals = source.map((r) => r.total);
    return Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10;
  }, [employee, ratings]);

  if (loading) return <Loader />;
  if (notFound) return <Navigate to="/employees" replace />;
  if (!employee) return null;

  const teamName = teams.find((t) => t.id === employee.team_id)?.name ?? "—";

  return (
    <div className="space-y-4">
      {/* Back link */}
      <Link
        to="/employees"
        className="group inline-flex items-center gap-1.5 text-xs font-medium text-surface-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
        الرجوع إلى القائمة
      </Link>

      {/* PROFILE HERO */}
      <ProfileHero
        employee={employee}
        teamName={teamName}
        avg={avg}
        onEdit={() => setTab("main")}
      />

      {/* TABS */}
      <ProfileTabs
        tab={tab}
        onChange={setTab}
        certsCount={employee.certifications.length}
        equipmentCount={employee.equipment.length}
        ratingsCount={Math.max(ratings.length, employee.monthly_ratings.length)}
      />

      {/* PANE — wrapped in the white card the design specifies */}
      <section className="rounded-xl border border-surface-300 bg-white p-5 shadow-soft-green md:p-7">
        {tab === "main" ? (
          <MainInfoTab employee={employee} onUpdated={setEmployee} onNavigate={setTab} />
        ) : tab === "certs" ? (
          <CertificationsTab employeeId={employee.id} />
        ) : tab === "equipment" ? (
          <EquipmentTab employeeId={employee.id} />
        ) : tab === "ratings" ? (
          <RatingsTab employeeId={employee.id} />
        ) : (
          <LeavesTab employeeId={employee.id} />
        )}
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Profile Hero — big avatar with rating ring, name, role line, avg score, edit
// ─────────────────────────────────────────────────────────────

function ProfileHero({
  employee, teamName, avg, onEdit,
}: { employee: Employee; teamName: string; avg: number | null; onEdit: () => void }) {
  const tone = toneFor(avg);
  const CIRC = 263.9;                               // 2π · r where r=42
  const pct = Math.max(0, Math.min(100, avg ?? 0));
  const dashOffset = CIRC * (1 - pct / 100);
  const spec = specClass(employee.specialty);

  return (
    <header className="relative grid grid-cols-1 items-center gap-5 overflow-hidden rounded-xl border border-surface-300 bg-white p-6 shadow-soft-green md:grid-cols-[auto_1fr_auto] md:p-7">
      {/* Top gradient stripe */}
      <span className="absolute inset-x-0 top-0 h-[3px] profile-hero-strip" />
      {/* Decorative corner circle */}
      <span
        aria-hidden
        className="pointer-events-none absolute -end-10 -top-10 h-56 w-56 rounded-full"
        style={{ background: "radial-gradient(circle at 30% 30%, rgba(82,183,136,.08), transparent 60%)" }}
      />

      {/* Avatar with rating ring + upload button */}
      <div className="relative h-[100px] w-[100px] shrink-0">
        <svg viewBox="0 0 90 90" className="rating-ring absolute inset-0 h-full w-full">
          <circle className="ring-bg" cx="45" cy="45" r="42" fill="none" strokeWidth="4" />
          <circle
            className={`ring-fg s-${tone}`}
            cx="45" cy="45" r="42" fill="none" strokeWidth="4"
            strokeDasharray={CIRC}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className={`absolute inset-2 grid place-items-center rounded-full text-3xl font-extrabold tracking-tight ${
          tone === "ok" ? "bg-gradient-to-br from-brand-50 to-[#d9eadf] text-brand-700"
          : tone === "mid" ? "bg-amber-50 text-amber-700"
          : tone === "low" ? "bg-red-50 text-red-700"
          : "bg-surface-100 text-surface-500"
        }`}>
          {employee.photo_path ? (
            <img
              src={`/uploads/${employee.photo_path}`}
              alt={employee.name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            initials(employee.name)
          )}
        </div>
        <button
          type="button"
          title="رفع صورة"
          className="absolute -bottom-0 end-0 grid h-7 w-7 place-items-center rounded-full border border-surface-300 bg-white text-brand-700 shadow-soft-green transition-colors hover:border-brand-200 hover:bg-brand-50"
        >
          <Camera size={13} />
        </button>
      </div>

      {/* Meta — name + role line */}
      <div className="relative z-10 min-w-0">
        <h1 className="truncate text-[26px] font-extrabold leading-tight tracking-tight text-surface-900">
          {employee.name}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-surface-500">
          <span className="font-medium text-surface-700">{employee.rank}</span>
          <span className="inline-block h-1 w-1 rounded-full bg-surface-300" />
          <span className={`spec-chip ${spec}`}>{employee.specialty}</span>
          <span className="inline-block h-1 w-1 rounded-full bg-surface-300" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-[11.5px] font-bold text-brand-700">
            الفرقة {teamName}
          </span>
        </div>
      </div>

      {/* Average score + edit button — مطابق لتصميم profile-score + btn-edit-profile */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex flex-col items-center gap-1.5 px-3">
          {/* dir="ltr" يمنع تكسير "80.0 / 100" في سياق RTL */}
          <div
            dir="ltr"
            className="whitespace-nowrap text-[36px] font-extrabold leading-none tracking-tight text-brand-700 tabular-nums"
          >
            {avg != null ? avg.toFixed(1) : "—"}
            <span className="ms-1 text-base font-medium text-surface-400">/ 100</span>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-surface-500">
            المتوسط الكلي
          </div>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-100 bg-white px-4 py-2 text-[13px] font-bold text-brand-700 transition-colors hover:border-brand-500 hover:bg-brand-50"
        >
          <Pencil size={14} />
          تعديل
        </button>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────
// Profile Tabs — solid green active + gold icon + count badge
// ─────────────────────────────────────────────────────────────

const TAB_DEFS: { key: EmployeeTabKey; label: string; icon: typeof IdCard }[] = [
  { key: "main",      label: "المعلومات الأساسية", icon: IdCard },
  { key: "certs",     label: "الشهادات والدورات",  icon: Award },
  { key: "equipment", label: "العهد الشخصية",       icon: Medal },
  { key: "ratings",   label: "التقييمات الشهرية",   icon: Star },
  { key: "leaves",    label: "الإجازات",            icon: CalendarDays },
];

function ProfileTabs({
  tab, onChange, certsCount, equipmentCount, ratingsCount,
}: {
  tab: EmployeeTabKey;
  onChange: (k: EmployeeTabKey) => void;
  certsCount: number;
  equipmentCount: number;
  ratingsCount: number;
}) {
  const counts: Record<EmployeeTabKey, number | null> = {
    main: null,
    certs: certsCount,
    equipment: equipmentCount,
    ratings: ratingsCount,
    leaves: null,
  };
  return (
    <nav className="flex items-center gap-0.5 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
      {TAB_DEFS.map((t) => {
        const Icon = t.icon;
        const on = tab === t.key;
        const count = counts[t.key];
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[13px] font-bold transition-colors ${
              on ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900 hover:bg-brand-50"
            }`}
          >
            <Icon size={14} className={on ? "text-[#B08D57]" : ""} />
            <span className="truncate">{t.label}</span>
            {count != null ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                  on ? "bg-white/20 text-white" : "bg-surface-100 text-surface-500"
                }`}
              >
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
