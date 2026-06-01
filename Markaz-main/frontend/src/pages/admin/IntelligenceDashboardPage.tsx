import { ArrowRight, Brain, ChevronLeft, LogOut } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { Loader } from "../../components/Loader";
import type { IntelDomain, IntelTargetRole } from "../../types/models";
import { DomainRulesView } from "./intel/DomainRulesView";
import {
  BUILD_TYPE_META,
  DOMAINS,
  INTEL_ROLES,
  domainConfig,
  roleConfig,
} from "./intel/domains";
import type { IntelBuildType } from "./intel/domains";

// ─────────────────────────── page ───────────────────────────
//
// Three-level navigation: choose the ROLE you're configuring for, then the
// DOMAIN, then what you BUILD (conditional rules or indicators). A persistent
// breadcrumb lets the user see where they are and step back at any level.

export function IntelligenceDashboardPage() {
  const { loading, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<IntelTargetRole | null>(null);
  const [domain, setDomain] = useState<IntelDomain | null>(null);
  const [buildType, setBuildType] = useState<IntelBuildType | null>(null);

  if (loading) return <Loader fullPage />;
  if (!authenticated) return <Navigate to="/login" replace />;
  if (user?.kind !== "admin") return <Navigate to="/welcome" replace />;

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const roleCfg = role ? roleConfig(role) : undefined;

  // Pick the domain — when the role has a single build type, pre-select it so
  // the user lands straight in the workspace (e.g. د → المؤشرات).
  function chooseDomain(d: IntelDomain) {
    setDomain(d);
    if (roleCfg && roleCfg.buildTypes.length === 1) {
      setBuildType(roleCfg.buildTypes[0]);
    } else {
      setBuildType(null);
    }
  }

  function resetToRoles() {
    setRole(null);
    setDomain(null);
    setBuildType(null);
  }
  function resetToDomains() {
    setDomain(null);
    setBuildType(null);
  }

  return (
    <main className="min-h-screen w-full bg-surface-50 px-6 py-8 text-surface-900">
      {/* Top header — same admin pattern */}
      <header className="mx-auto mb-6 flex max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#2D6A4F] to-[#1B4332] text-white shadow-md">
            <Brain size={22} />
          </span>
          <div className="text-sm leading-snug">
            <b className="block font-extrabold text-surface-900">لوحة تحكم الذكاء</b>
            <span className="text-surface-500">
              جهّز قواعد ومؤشرات كل صلاحية — صلاحية ← مجال ← نوع البناء
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/select")}
            className="flex items-center gap-2 rounded-full border border-surface-300 bg-white px-4 py-2 text-sm text-surface-600 transition-colors hover:border-surface-400 hover:text-surface-900"
          >
            <ArrowRight size={16} /> رجوع
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-full border border-surface-300 bg-white px-4 py-2 text-sm text-surface-600 transition-colors hover:border-surface-400 hover:text-surface-900"
          >
            <LogOut size={16} /> خروج
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-5">
        {/* Breadcrumb — appears once a role is chosen */}
        {role ? (
          <Breadcrumb
            role={role}
            domain={domain}
            buildType={buildType}
            onHome={resetToRoles}
            onRole={resetToDomains}
            onDomain={() => setBuildType(null)}
          />
        ) : null}

        {/* Level 1 — choose role */}
        {!role ? (
          <RoleStep onPick={(r) => { setRole(r); setDomain(null); setBuildType(null); }} />
        ) : !domain ? (
          /* Level 2 — choose domain */
          <DomainStep roleLabel={roleCfg?.label ?? ""} onPick={chooseDomain} />
        ) : !buildType ? (
          /* Level 3 — choose what to build */
          <BuildStep role={role} domain={domain} onPick={setBuildType} />
        ) : (
          /* Workspace */
          <DomainRulesView role={role} domain={domain} buildType={buildType} />
        )}
      </div>
    </main>
  );
}

// ─────────────────────────── Breadcrumb ───────────────────────────

function Breadcrumb({
  role,
  domain,
  buildType,
  onHome,
  onRole,
  onDomain,
}: {
  role: IntelTargetRole;
  domain: IntelDomain | null;
  buildType: IntelBuildType | null;
  onHome: () => void;
  onRole: () => void;
  onDomain: () => void;
}) {
  const roleCfg = roleConfig(role);
  return (
    <nav className="flex flex-wrap items-center gap-1.5 rounded-xl border border-surface-300 bg-white px-4 py-2.5 text-[13px] shadow-soft-green">
      <Crumb label="الذكاء" onClick={onHome} icon={<Brain size={13} />} />
      <Sep />
      <Crumb label={roleCfg?.label ?? role} onClick={domain ? onRole : undefined} />
      {domain ? (
        <>
          <Sep />
          <Crumb label={domainConfig(domain).label} onClick={buildType ? onDomain : undefined} />
        </>
      ) : null}
      {buildType ? (
        <>
          <Sep />
          <Crumb label={BUILD_TYPE_META[buildType].label} />
        </>
      ) : null}
    </nav>
  );
}

function Crumb({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick?: () => void;
  icon?: React.ReactNode;
}) {
  if (!onClick) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-bold text-surface-900">
        {icon}
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-surface-500 transition-colors hover:bg-brand-50 hover:text-brand-700"
    >
      {icon}
      {label}
    </button>
  );
}

function Sep() {
  return <ChevronLeft size={14} className="text-surface-300" aria-hidden />;
}

// ─────────────────────────── Level 1: role ───────────────────────────

function RoleStep({ onPick }: { onPick: (r: IntelTargetRole) => void }) {
  return (
    <section>
      <StepHeading step="الخطوة ١" title="لأي صلاحية تجهّز؟" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {INTEL_ROLES.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => onPick(r.key)}
              className="flex items-center gap-3 rounded-2xl border border-surface-300 bg-white p-4 text-start transition-all hover:border-brand-500 hover:shadow-lift-green"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#2D6A4F] to-[#1B4332] text-[#B08D57] shadow-md">
                <Icon size={20} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-base font-extrabold text-surface-900">{r.label}</span>
                <span className="block truncate text-[11.5px] text-surface-500">{r.scope}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ─────────────────────────── Level 2: domain ───────────────────────────

function DomainStep({
  roleLabel,
  onPick,
}: {
  roleLabel: string;
  onPick: (d: IntelDomain) => void;
}) {
  return (
    <section>
      <StepHeading step="الخطوة ٢" title={`أي مجال تجهّزه لصلاحية «${roleLabel}»؟`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {DOMAINS.map((d) => {
          const Icon = d.icon;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => onPick(d.key)}
              className="flex items-center gap-3 rounded-2xl border border-surface-300 bg-white p-4 text-start transition-all hover:border-brand-500 hover:shadow-lift-green"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon size={20} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-base font-extrabold text-surface-900">{d.label}</span>
                <span className="block truncate text-[11.5px] text-surface-500">{d.subtitle}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ─────────────────────────── Level 3: build type ───────────────────────────

function BuildStep({
  role,
  domain,
  onPick,
}: {
  role: IntelTargetRole;
  domain: IntelDomain;
  onPick: (b: IntelBuildType) => void;
}) {
  const cfg = roleConfig(role);
  const types = cfg?.buildTypes ?? ["rules", "indicators"];
  return (
    <section>
      <StepHeading step="الخطوة ٣" title={`ماذا تبني في «${domainConfig(domain).label}»؟`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {types.map((t) => {
          const meta = BUILD_TYPE_META[t];
          const Icon = meta.icon;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onPick(t)}
              className="flex items-start gap-3 rounded-2xl border border-surface-300 bg-white p-5 text-start transition-all hover:border-brand-500 hover:shadow-lift-green"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon size={22} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-extrabold text-surface-900">{meta.label}</span>
                <span className="mt-0.5 block text-[12px] text-surface-500">{meta.desc}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function StepHeading({ step, title }: { step: string; title: string }) {
  return (
    <div className="mb-3">
      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">{step}</span>
      <h2 className="font-display text-[18px] font-bold text-surface-900">{title}</h2>
    </div>
  );
}
