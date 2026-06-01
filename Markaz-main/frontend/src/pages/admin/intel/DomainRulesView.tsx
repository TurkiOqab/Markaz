import {
  Bell,
  CheckCircle2,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import {
  applyIntelAlert,
  deleteIntelIndicator,
  deleteIntelRule,
  dismissIntelAlert,
  getIndicatorValue,
  listAlertImpact,
  listIntelAlerts,
  listIntelIndicators,
  listIntelRules,
} from "../../../api/intelligence";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import type {
  IndicatorValue,
  IntelAlert,
  IntelAlertImpact,
  IntelDomain,
  IntelIndicator,
  IntelRule,
  IntelTargetRole,
  IntelWindowUnit,
} from "../../../types/models";
import { IMPACT_WINDOW_PRESETS, domainConfig, previewTemplate, roleLabel } from "./domains";
import type { IntelBuildType } from "./domains";
import { IndicatorBuilderModal } from "./IndicatorBuilderModal";
import { RuleBuilderModal } from "./RuleBuilderModal";

type SubTab = "thresholds" | "patterns" | "impact";

const SUB_TABS: { key: SubTab; label: string; icon: typeof Target }[] = [
  { key: "thresholds", label: "الحدود", icon: Target },
  { key: "patterns", label: "الأنماط والاقتراحات", icon: Sparkles },
  { key: "impact", label: "قياس الأثر", icon: TrendingUp },
];

export function DomainRulesView({
  role,
  domain,
  buildType,
}: {
  role: IntelTargetRole;
  domain: IntelDomain;
  buildType: IntelBuildType;
}) {
  const cfg = domainConfig(domain);
  // Capitalised alias so JSX renders the icon as a component (lowercase
  // `cfg.icon` reads as an HTML tag to JSX even though dotted access works).
  const DomainIcon = cfg.icon;
  const [tab, setTab] = useState<SubTab>("patterns");
  const [rules, setRules] = useState<IntelRule[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<IntelAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<IntelRule | null>(null);
  const [deleting, setDeleting] = useState<IntelRule | null>(null);

  // Indicators (4th sub-tab) — separate list + builder state.
  const [indicators, setIndicators] = useState<IntelIndicator[]>([]);
  const [indLoading, setIndLoading] = useState(true);
  const [indCreating, setIndCreating] = useState(false);
  const [indEditing, setIndEditing] = useState<IntelIndicator | null>(null);
  const [indDeleting, setIndDeleting] = useState<IntelIndicator | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [rs, alerts] = await Promise.all([
        listIntelRules(domain),
        listIntelAlerts({ domain, alert_status: "new" }),
      ]);
      setRules(rs);
      setActiveAlerts(alerts);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التحميل");
    } finally {
      setLoading(false);
    }
  }, [domain]);

  const reloadIndicators = useCallback(async () => {
    setIndLoading(true);
    try {
      setIndicators(await listIntelIndicators(domain));
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تحميل المؤشرات");
    } finally {
      setIndLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    void reload();
    void reloadIndicators();
  }, [reload, reloadIndicators]);

  async function handleDeleteIndicator() {
    if (!indDeleting) return;
    try {
      await deleteIntelIndicator(indDeleting.id);
      toast.success("تم حذف المؤشر");
      await reloadIndicators();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحذف");
    } finally {
      setIndDeleting(null);
    }
  }

  async function handleApplyAlert(alert: IntelAlert) {
    try {
      await applyIntelAlert(alert.id);
      toast.success("تم تطبيق الاقتراح — يُحسب الأثر تلقائياً في تبويب «قياس الأثر»");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التطبيق");
    }
  }

  async function handleDismissAlert(alert: IntelAlert) {
    try {
      await dismissIntelAlert(alert.id);
      toast.success("تم تجاهل التنبيه");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التجاهل");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteIntelRule(deleting.id);
      toast.success("تم الحذف");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحذف");
    } finally {
      setDeleting(null);
    }
  }

  // Everything is scoped to the selected role — a rule/indicator built for
  // ربيع shows only under ربيع. (Backend stores target_role on each row.)
  const roleRules = rules.filter((r) => r.target_role === role);
  const roleIndicators = indicators.filter((i) => i.target_role === role);
  const isRules = buildType === "rules";

  return (
    <div className="space-y-4">
      {/* Sub-tab strip — only for the rules workspace */}
      {isRules ? (
        <nav className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
          {SUB_TABS.map((t) => {
            const active = tab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-all ${
                  active ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900"
                }`}
              >
                <Icon size={14} className={active ? "text-[#B08D57]" : ""} />
                {t.label}
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* Domain heading + add button */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display flex items-center gap-2.5 text-[16px] font-bold text-surface-900">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-50 text-brand-500">
              <DomainIcon size={15} />
            </span>
            {cfg.label}{" "}
            <span className="text-[12.5px] font-medium text-surface-500">— {cfg.subtitle}</span>
          </h2>
        </div>
        {isRules ? (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
          >
            <Plus size={13} /> إضافة قاعدة
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIndCreating(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
          >
            <Plus size={13} /> إضافة مؤشر
          </button>
        )}
      </div>

      {/* Active alerts banner — only in the rules workspace, for this role's
          rules. The engine fires alerts; the user acts on them here. */}
      {isRules && activeAlerts.length > 0 ? (
        <ActiveAlertsBanner
          alerts={activeAlerts}
          onApply={handleApplyAlert}
          onDismiss={handleDismissAlert}
        />
      ) : null}

      {/* Body */}
      {!isRules ? (
        <IndicatorsView
          indicators={roleIndicators}
          loading={indLoading}
          domain={domain}
          onEdit={(i) => setIndEditing(i)}
          onDelete={(i) => setIndDeleting(i)}
          onAdd={() => setIndCreating(true)}
        />
      ) : tab === "patterns" ? (
        <PatternsView
          rules={roleRules}
          loading={loading}
          domain={domain}
          onEdit={(r) => setEditing(r)}
          onDelete={(r) => setDeleting(r)}
          onAdd={() => setCreating(true)}
        />
      ) : tab === "thresholds" ? (
        <ThresholdsView rules={roleRules} loading={loading} />
      ) : (
        <ImpactView domain={domain} />
      )}

      {/* Add / Edit rule modal — role is locked to the navigation context */}
      {creating ? (
        <RuleBuilderModal
          domain={domain}
          editing={null}
          lockedRole={role}
          onClose={() => setCreating(false)}
          onSaved={async () => {
            setCreating(false);
            await reload();
          }}
        />
      ) : null}
      {editing ? (
        <RuleBuilderModal
          domain={domain}
          editing={editing}
          lockedRole={role}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await reload();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!deleting}
        title="حذف القاعدة"
        message={`هل تريد حذف القاعدة «${deleting?.criterion ?? ""} ${deleting?.trend ?? ""} ${deleting?.threshold_value ?? ""}»؟`}
        confirmLabel="حذف"
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      {/* Indicator add / edit modal — role locked to the navigation context */}
      {indCreating ? (
        <IndicatorBuilderModal
          domain={domain}
          editing={null}
          lockedRole={role}
          onClose={() => setIndCreating(false)}
          onSaved={async () => {
            setIndCreating(false);
            await reloadIndicators();
          }}
        />
      ) : null}
      {indEditing ? (
        <IndicatorBuilderModal
          domain={domain}
          editing={indEditing}
          lockedRole={role}
          onClose={() => setIndEditing(null)}
          onSaved={async () => {
            setIndEditing(null);
            await reloadIndicators();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!indDeleting}
        title="حذف المؤشر"
        message={`هل تريد حذف المؤشر «${indDeleting?.name ?? ""}»؟`}
        confirmLabel="حذف"
        onConfirm={handleDeleteIndicator}
        onCancel={() => setIndDeleting(null)}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-tab: المؤشرات — the indicator list + each one's live number and
// auto per-center comparison (no separate «build» step for the comparison).
// ─────────────────────────────────────────────────────────────

const IND_COLOR_HEX: Record<string, string> = {
  green: "#2D6A4F",
  amber: "#C77D2E",
  red: "#A4373A",
};

const AGG_LABEL: Record<string, string> = {
  avg: "متوسط",
  sum: "مجموع",
  min: "أدنى",
  max: "أعلى",
};

const PLACEMENT_LABEL: Record<string, string> = {
  kpi: "المؤشرات الرئيسية",
  comparison: "مقارنة المراكز",
};

function IndicatorsView({
  indicators,
  loading,
  domain,
  onEdit,
  onDelete,
  onAdd,
}: {
  indicators: IntelIndicator[];
  loading: boolean;
  domain: IntelDomain;
  onEdit: (i: IntelIndicator) => void;
  onDelete: (i: IntelIndicator) => void;
  onAdd: () => void;
}) {
  if (loading) {
    return <p className="py-6 text-center text-xs text-surface-500">جارٍ التحميل…</p>;
  }
  if (indicators.length === 0) {
    const cfg = domainConfig(domain);
    const Icon = cfg.icon;
    return (
      <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-[#F4ECDC] text-[#B08D57]">
          <Icon size={24} />
        </div>
        <h3 className="text-base font-bold text-surface-900">لا مؤشرات بعد</h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
          المؤشر قياس مستمر (مصادر + أوزان + عتبات → رقم) — يظهر في لوحة الصلاحية المختارة.
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-4 py-2 text-[13px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={14} /> إضافة مؤشرك الأول
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {indicators.map((ind) => (
        <IndicatorCard
          key={ind.id}
          indicator={ind}
          onEdit={() => onEdit(ind)}
          onDelete={() => onDelete(ind)}
        />
      ))}
    </div>
  );
}

function IndicatorCard({
  indicator,
  onEdit,
  onDelete,
}: {
  indicator: IntelIndicator;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [value, setValue] = useState<IndicatorValue | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getIndicatorValue(indicator.id)
      .then((v) => {
        if (!cancelled) setValue(v);
      })
      .catch(() => {
        if (!cancelled) setValue(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [indicator.id]);

  const unit = indicator.unit ?? "";
  const color = value?.color ? IND_COLOR_HEX[value.color] : "#5B6660";

  return (
    <article className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-4 shadow-soft-green">
      <span
        className={`absolute inset-x-0 top-0 h-[3px] ${indicator.active ? "" : "bg-surface-300"}`}
        style={indicator.active ? { background: "linear-gradient(90deg, #52B788, #2D6A4F, #B08D57)" } : undefined}
        aria-hidden
      />
      <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[10.5px] font-bold text-brand-700">
              صلاحية: {roleLabel(indicator.target_role)}
            </span>
            <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
              {indicator.kind === "composite" ? "مركّب" : "بسيط"} · {indicator.level} · تجميع:{" "}
              {AGG_LABEL[indicator.aggregation] ?? indicator.aggregation}
            </span>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10.5px] font-bold text-brand-700">
              عرض: {PLACEMENT_LABEL[indicator.placement] ?? indicator.placement}
            </span>
            {!indicator.active ? (
              <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
                معطّل
              </span>
            ) : null}
          </div>
          <h3 className="font-display text-[15px] font-bold text-surface-900">{indicator.name}</h3>
          <div className="flex flex-wrap gap-1.5">
            {indicator.sources.map((s) => (
              <span
                key={s.source}
                className="inline-flex items-center rounded-md border border-surface-300 bg-[#FAFCFB] px-2 py-0.5 text-[11.5px] font-semibold text-surface-700"
              >
                {s.source} · {s.weight}٪
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Live value */}
          <span
            className="font-display text-[26px] font-extrabold leading-none tabular-nums"
            style={{ color }}
          >
            {loading ? "…" : value?.value != null ? `${value.value}${unit}` : "—"}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
              title="تعديل"
              aria-label="تعديل"
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
              title="حذف"
              aria-label="حذف"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </header>

      {/* Auto per-center comparison — generated from the indicator, not built */}
      {value && value.subjects.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-surface-200 bg-[#FAFCFB] p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-surface-500">
            مقارنة المراكز
          </p>
          {value.subjects.map((sub) => (
            <div
              key={`${sub.subject_id}-${sub.subject_label}`}
              className="grid grid-cols-[120px_1fr_auto] items-center gap-3"
            >
              <span className="truncate text-[12.5px] font-semibold text-surface-900">
                {sub.subject_label}
              </span>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface-100">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, sub.value ?? 0))}%`,
                    background: sub.color ? IND_COLOR_HEX[sub.color] : "#C9D2CE",
                  }}
                />
              </div>
              <span className="font-mono text-[12px] font-bold text-surface-900">
                {sub.value != null ? `${sub.value}${unit}` : "—"}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {value && value.missing_sources.length > 0 ? (
        <p className="mt-2 text-[11px] text-amber-700">
          مصادر بلا بيانات: {value.missing_sources.join("، ")} — بانتظار الربط.
        </p>
      ) : null}
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-tab: الأنماط والاقتراحات (the rule list)
// ─────────────────────────────────────────────────────────────

function PatternsView({
  rules,
  loading,
  domain,
  onEdit,
  onDelete,
  onAdd,
}: {
  rules: IntelRule[];
  loading: boolean;
  domain: IntelDomain;
  onEdit: (r: IntelRule) => void;
  onDelete: (r: IntelRule) => void;
  onAdd: () => void;
}) {
  if (loading) {
    return <p className="py-6 text-center text-xs text-surface-500">جارٍ التحميل…</p>;
  }
  if (rules.length === 0) {
    return (
      <EmptyHero
        domain={domain}
        title="لا قواعد بعد"
        description="أضف قاعدتك الأولى — جملة شرطية بسيطة (إذا…فأعرض…مع الاقتراح)."
        onAdd={onAdd}
      />
    );
  }
  return (
    <div className="space-y-3">
      {rules.map((r) => (
        <RuleCard key={r.id} rule={r} onEdit={() => onEdit(r)} onDelete={() => onDelete(r)} />
      ))}
    </div>
  );
}

function RuleCard({
  rule,
  onEdit,
  onDelete,
}: {
  rule: IntelRule;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const alertPreview = previewTemplate(rule.alert_template);
  const suggestionPreview = rule.suggestion_template
    ? previewTemplate(rule.suggestion_template)
    : null;

  return (
    <article className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-5 py-4 shadow-soft-green">
      <span
        className={`absolute inset-x-0 top-0 h-[3px] ${
          rule.active ? "bg-brand-500" : "bg-surface-300"
        }`}
        aria-hidden
      />
      <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Role chip — shown above the conditional so it's clear at a glance
              which dashboard sees this rule's alerts. */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[10.5px] font-bold text-brand-700">
            صلاحية: {roleLabel(rule.target_role)}
          </span>
          <div className="flex flex-wrap items-baseline gap-1.5 text-[13.5px] text-surface-700">
            <span className="font-bold text-surface-900">إذا</span>
            <Chip>{rule.criterion}</Chip>
            <Chip>{rule.trend}</Chip>
            <Chip mono>
              {rule.threshold_value}
              {rule.threshold_unit ?? ""}
            </Chip>
            <span className="font-bold text-surface-900">خلال</span>
            <Chip mono>
              {rule.window_value} {rule.window_unit}
            </Chip>
            <span className="font-bold text-surface-900">على</span>
            <Chip>{rule.level}</Chip>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!rule.active ? (
            <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
              معطّلة
            </span>
          ) : null}
          <button
            type="button"
            onClick={onEdit}
            className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
            title="تعديل"
            aria-label="تعديل"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
            title="حذف"
            aria-label="حذف"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </header>
      <div className="space-y-1.5 rounded-lg border border-surface-200 bg-[#FAFCFB] p-3 text-[12.5px]">
        <p>
          <b className="font-bold text-surface-900">فأعرض:</b>{" "}
          <span className="font-display text-surface-700">{alertPreview}</span>
        </p>
        {suggestionPreview ? (
          <p>
            <b className="font-bold text-surface-900">مع الاقتراح:</b>{" "}
            <span className="font-display text-surface-700">{suggestionPreview}</span>
          </p>
        ) : null}
      </div>
    </article>
  );
}

function Chip({ children, mono = false }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border border-surface-300 bg-[#FAFCFB] px-2 py-0.5 text-[12.5px] font-semibold text-surface-700 ${
        mono ? "font-mono" : ""
      }`}
    >
      {children}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-tab: الحدود — quick read-only summary of each rule's threshold
// ─────────────────────────────────────────────────────────────

function ThresholdsView({ rules, loading }: { rules: IntelRule[]; loading: boolean }) {
  if (loading) return <p className="py-6 text-center text-xs text-surface-500">جارٍ التحميل…</p>;
  if (rules.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-10 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-500">
          <Target size={20} />
        </div>
        <h3 className="text-sm font-bold text-surface-900">لا حدود بعد</h3>
        <p className="mt-1 text-xs text-surface-500">
          الحدود تأتي تلقائياً من قواعد هذا المجال — أضف قاعدة من تبويب «الأنماط والاقتراحات».
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-surface-300 bg-white shadow-soft-green">
      <table className="w-full min-w-[640px] text-right text-[13px]">
        <thead className="border-b border-surface-200 bg-[#1B4332] text-white">
          <tr>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">الصلاحية</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">المعيار</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">الاتجاه</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">الحد</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">الفترة</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">المستوى</th>
            <th className="px-4 py-2.5 text-[11.5px] font-bold">الحالة</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-200">
          {rules.map((r, i) => (
            <tr key={r.id} className={i % 2 ? "bg-[#FAFCFB]" : "bg-white"}>
              <td className="px-4 py-2.5">
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand-700">
                  {roleLabel(r.target_role)}
                </span>
              </td>
              <td className="px-4 py-2.5 font-semibold text-surface-900">{r.criterion}</td>
              <td className="px-4 py-2.5 text-surface-700">{r.trend}</td>
              <td className="px-4 py-2.5 font-mono font-bold text-surface-900">
                {r.threshold_value}
                {r.threshold_unit ?? ""}
              </td>
              <td className="px-4 py-2.5 font-mono text-surface-700">
                {r.window_value} {r.window_unit}
              </td>
              <td className="px-4 py-2.5 text-surface-700">{r.level}</td>
              <td className="px-4 py-2.5">
                {r.active ? (
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10.5px] font-bold text-brand-700">
                    مُفعَّلة
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-100 px-2.5 py-0.5 text-[10.5px] font-bold text-surface-500">
                    معطّلة
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Active alerts banner — shown above all sub-tabs when the engine has
// fired alerts the user hasn't acted on yet.
// ─────────────────────────────────────────────────────────────

function ActiveAlertsBanner({
  alerts,
  onApply,
  onDismiss,
}: {
  alerts: IntelAlert[];
  onApply: (a: IntelAlert) => void;
  onDismiss: (a: IntelAlert) => void;
}) {
  return (
    <section className="relative overflow-hidden rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-soft-green">
      <span
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ background: "linear-gradient(90deg, #C77D2E, #e6a05b)" }}
        aria-hidden
      />
      <header className="mb-3 flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[rgba(199,125,46,0.20)] text-amber-500">
          <Bell size={16} />
        </span>
        <h3 className="text-[14px] font-bold text-surface-900">
          تنبيهات حالية
          <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">
            {alerts.length}
          </span>
        </h3>
      </header>
      <div className="space-y-2">
        {alerts.map((a) => (
          <article
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-100 bg-white px-3.5 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-surface-900">
                {a.alert_text}
              </p>
              {a.suggestion_text ? (
                <p className="mt-0.5 text-[12px] text-surface-700">
                  <b className="font-bold text-surface-900">الاقتراح:</b>{" "}
                  <span className="font-display">{a.suggestion_text}</span>
                </p>
              ) : null}
              {a.baseline_value != null && a.current_value != null ? (
                <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-surface-500">
                  <TrendingDown size={11} className="text-amber-500" />
                  من {a.baseline_value} → {a.current_value}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onApply(a)}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-500 bg-brand-500 px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-brand-700"
              >
                <CheckCircle2 size={12} /> تطبيق الاقتراح
              </button>
              <button
                type="button"
                onClick={() => onDismiss(a)}
                className="rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[12px] font-semibold text-surface-700 transition-colors hover:bg-surface-50"
              >
                تجاهل
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-tab: قياس الأثر — applied alerts with before/after comparison
// ─────────────────────────────────────────────────────────────

function ImpactView({ domain }: { domain: IntelDomain }) {
  const [items, setItems] = useState<IntelAlertImpact[]>([]);
  const [loading, setLoading] = useState(true);
  // `windowOverride === null` means "use each rule's own window" (default).
  const [windowOverride, setWindowOverride] = useState<{
    value: number;
    unit: IntelWindowUnit;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listAlertImpact({
      domain,
      window_value: windowOverride?.value,
      window_unit: windowOverride?.unit,
    })
      .then((r) => {
        if (!cancelled) setItems(r);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التحميل");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [domain, windowOverride]);

  const presetKey = windowOverride
    ? `${windowOverride.value}|${windowOverride.unit}`
    : "rule";

  function onPresetChange(v: string) {
    if (v === "rule") {
      setWindowOverride(null);
      return;
    }
    const [val, unit] = v.split("|");
    setWindowOverride({ value: Number(val), unit: unit as IntelWindowUnit });
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-300 bg-white px-4 py-3 shadow-soft-green">
        <p className="text-[12.5px] text-surface-700">
          <b className="font-bold text-surface-900">فترة المقارنة:</b>{" "}
          غيّر النافذة لرؤية أثر قصير/متوسط/مستدام لنفس الاقتراح.
        </p>
        <label className="inline-flex items-center gap-2">
          <span className="text-[11px] font-semibold text-surface-500">الفترة:</span>
          <select
            value={presetKey}
            onChange={(e) => onPresetChange(e.target.value)}
            className="rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
          >
            <option value="rule">فترة القاعدة (افتراضي)</option>
            {IMPACT_WINDOW_PRESETS.map((p) => (
              <option key={`${p.value}|${p.unit}`} value={`${p.value}|${p.unit}`}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      {loading ? (
        <p className="py-6 text-center text-xs text-surface-500">جارٍ التحميل…</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-10 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-500">
            <TrendingUp size={20} />
          </div>
          <h3 className="text-sm font-bold text-surface-900">لا يوجد اقتراحات مُطبَّقة</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
            عند تطبيق اقتراح من «تنبيهات حالية»، تظهر هنا مقارنة قبل/بعد لقياس الأثر.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <ImpactCard key={r.alert_id} report={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function ImpactCard({ report }: { report: IntelAlertImpact }) {
  const positive = report.delta_pct != null && report.delta_pct < 0; // for «انخفض» rules, going further down is bad — context matters
  const arrowGood = report.delta_pct != null && report.delta_pct >= 0;
  const tone = report.delta_pct == null
    ? "neutral"
    : arrowGood
      ? "good"
      : positive
        ? "bad"
        : "neutral";
  const toneCls =
    tone === "good"
      ? "border-brand-200 bg-brand-50 text-brand-700"
      : tone === "bad"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-surface-200 bg-surface-50 text-surface-700";
  return (
    <article className="rounded-xl border border-surface-300 bg-white p-4 shadow-soft-green">
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-[14px] font-bold text-surface-900">
          {report.alert_text}
        </p>
        <p className="font-mono text-[11px] text-surface-500">
          طُبِّق {formatDate(report.applied_at)} · فترة {report.window_value}{" "}
          {report.window_unit}
        </p>
      </header>
      {report.suggestion_text ? (
        <p className="mb-3 text-[12.5px] text-surface-700">
          <b className="font-bold text-surface-900">الاقتراح:</b>{" "}
          <span className="font-display">{report.suggestion_text}</span>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className="rounded-full border border-surface-300 bg-white px-3 py-1 font-mono tabular-nums text-surface-700">
          قبل: <b className="text-surface-900">{report.baseline_value ?? "—"}</b>
        </span>
        <span className="rounded-full border border-surface-300 bg-white px-3 py-1 font-mono tabular-nums text-surface-700">
          الآن: <b className="text-surface-900">{report.current_value_now ?? "—"}</b>
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-bold tabular-nums ring-1 ring-inset ${toneCls}`}
        >
          {report.delta_pct == null ? (
            "—"
          ) : report.delta_pct < 0 ? (
            <>
              <TrendingDown size={12} /> {Math.abs(report.delta_pct).toFixed(0)}٪
            </>
          ) : report.delta_pct > 0 ? (
            <>
              <TrendingUp size={12} /> +{report.delta_pct.toFixed(0)}٪
            </>
          ) : (
            "0٪"
          )}
        </span>
        {report.data_days_available != null ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">
            البيانات المتاحة: {report.data_days_available} يوم فقط
          </span>
        ) : null}
      </div>
    </article>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "2-digit" });
}

// ─────────────────────────────────────────────────────────────
// Empty hero (large CTA shown when no rules exist)
// ─────────────────────────────────────────────────────────────

function EmptyHero({
  domain,
  title,
  description,
  onAdd,
}: {
  domain: IntelDomain;
  title: string;
  description: string;
  onAdd: () => void;
}) {
  const cfg = domainConfig(domain);
  const Icon = cfg.icon;
  return (
    <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
      <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500">
        <Icon size={24} />
      </div>
      <h3 className="text-base font-bold text-surface-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">{description}</p>
      <button
        type="button"
        onClick={onAdd}
        className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-4 py-2 text-[13px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
      >
        <Plus size={14} /> إضافة قاعدتك الأولى
      </button>
    </div>
  );
}
