import { Info, Sparkles, UserCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import { createIntelRule, updateIntelRule } from "../../../api/intelligence";
import type {
  IntelRule,
  IntelRuleInput,
  IntelTargetRole,
  IntelWindowUnit,
} from "../../../types/models";
import { ROLE_OPTIONS, WINDOW_UNITS, domainConfig, previewTemplate, roleLabel } from "./domains";

interface FormState {
  criterion: string;
  trend: string;
  threshold_value: string;
  threshold_unit: string;
  level: string;
  alert_template: string;
  suggestion_template: string;
  active: boolean;
  window_value: string;
  window_unit: IntelWindowUnit;
  target_role: IntelTargetRole;
}

function fromRule(r: IntelRule | null, defaults: FormState): FormState {
  if (!r) return defaults;
  return {
    criterion: r.criterion,
    trend: r.trend,
    threshold_value: String(r.threshold_value),
    threshold_unit: r.threshold_unit ?? "",
    level: r.level,
    alert_template: r.alert_template,
    suggestion_template: r.suggestion_template,
    active: r.active,
    window_value: String(r.window_value),
    window_unit: r.window_unit,
    target_role: r.target_role,
  };
}

export function RuleBuilderModal({
  domain,
  editing,
  lockedRole,
  onClose,
  onSaved,
}: {
  domain: IntelRuleInput["domain"];
  editing: IntelRule | null;
  // When set (3-level navigation), the alert's target role is fixed to the
  // selected role — the picker is replaced by a read-only chip.
  lockedRole?: IntelTargetRole;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const cfg = domainConfig(domain);
  const defaults: FormState = {
    criterion: cfg.criteria[0] ?? "",
    trend: cfg.trends[0] ?? "",
    threshold_value: "",
    threshold_unit: cfg.units[0] ?? "",
    level: cfg.levels[0] ?? "",
    alert_template: "",
    suggestion_template: "",
    active: true,
    // Per-domain default window from domains.ts — user can override below.
    window_value: String(cfg.defaultWindowValue),
    window_unit: cfg.defaultWindowUnit,
    target_role: lockedRole ?? cfg.defaultRole,
  };
  const [form, setForm] = useState<FormState>(() => fromRule(editing, defaults));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function insertVar(target: "alert" | "suggestion", v: string) {
    setForm((f) => {
      if (target === "alert") return { ...f, alert_template: (f.alert_template + " " + v).trim() };
      return { ...f, suggestion_template: (f.suggestion_template + " " + v).trim() };
    });
  }

  async function handleSubmit(e?: FormEvent | React.MouseEvent) {
    if (e && "preventDefault" in e) e.preventDefault();
    if (!form.criterion || !form.trend || !form.level) {
      toast.error("اختر المعيار، الاتجاه، والمستوى");
      return;
    }
    // Accept both Western (10) and Arabic-Indic (١٠) digits the user may
    // have typed with an Arabic keyboard.
    const normalisedThreshold = form.threshold_value
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .trim();
    const thresholdNum = Number(normalisedThreshold);
    if (normalisedThreshold === "" || Number.isNaN(thresholdNum)) {
      toast.error("أدخل قيمة الحد");
      return;
    }
    if (!form.alert_template.trim()) {
      toast.error("قالب التنبيه إلزامي");
      return;
    }
    // Normalise window value the same way (accept Arabic-Indic digits too).
    const normalisedWindow = form.window_value
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .trim();
    const windowNum = Number(normalisedWindow);
    if (normalisedWindow === "" || Number.isNaN(windowNum) || windowNum < 1) {
      toast.error("أدخل قيمة الفترة (≥ 1)");
      return;
    }
    setSubmitting(true);
    try {
      const payload: IntelRuleInput = {
        domain,
        criterion: form.criterion,
        trend: form.trend,
        threshold_value: thresholdNum,
        threshold_unit: form.threshold_unit || null,
        level: form.level,
        alert_template: form.alert_template.trim(),
        suggestion_template: form.suggestion_template.trim(),
        active: form.active,
        window_value: windowNum,
        window_unit: form.window_unit,
        target_role: form.target_role,
      };
      if (editing) {
        await updateIntelRule(editing.id, payload);
        toast.success("تم تعديل القاعدة");
      } else {
        await createIntelRule(payload);
        toast.success("تمت إضافة القاعدة");
      }
      await onSaved();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  // Live preview of the conditional sentence + alert + suggestion.
  const conditional = `إذا ${form.criterion || "..."} ${form.trend || "..."} ${
    form.threshold_value || "—"
  }${form.threshold_unit || ""} خلال ${form.window_value || "—"} ${
    form.window_unit
  } على ${form.level || "..."}`;
  const alertPreview = form.alert_template ? previewTemplate(form.alert_template) : "—";
  const suggestionPreview = form.suggestion_template
    ? previewTemplate(form.suggestion_template)
    : "—";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "تعديل قاعدة" : "إضافة قاعدة"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[1000px] max-h-[94vh] flex-col">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex max-h-[94vh] min-h-0 flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header — close-X is INSIDE the header on the end side (left in
              RTL), matching the handoff modal. Sparkles icon sits next to
              the title on the start side so both reads as a single group. */}
          <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
            <span
              className="absolute inset-x-0 top-0 h-[3px]"
              style={{
                background:
                  "linear-gradient(90deg, #52B788, #2D6A4F, #B08D57)",
              }}
              aria-hidden
            />
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-brand-50 text-brand-500">
                <Sparkles size={18} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[17px] font-bold text-surface-900">
                  {editing ? "تعديل قاعدة ذكاء" : "إضافة قاعدة ذكاء"}
                </h3>
                <div className="mt-0.5 text-[11.5px] text-surface-500">
                  مجال: <b className="font-semibold text-surface-700">{cfg.label}</b>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-surface-300 bg-surface-50 text-surface-500 transition-colors hover:border-red-500 hover:bg-red-50 hover:text-red-500"
            >
              <X size={14} />
            </button>
          </header>

          {/* Body — `min-h-0` lets flex-1 actually shrink inside the bounded
              form, so overflow-y-auto kicks in and the footer (with the save
              button) stays visible even on short viewports. */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Target role — locked to the navigation context (a chip) when
                lockedRole is set, otherwise a picker (legacy/standalone use). */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-50 text-brand-500">
                  <UserCheck size={13} />
                </span>
                <p className="text-[12px] font-bold text-surface-900">الصلاحية التي تظهر عندها التنبيه</p>
                <span className="inline-flex items-center gap-1 text-[11px] text-surface-500">
                  <Info size={11} />
                  يظهر التنبيه في لوحة هذه الصلاحية فقط (الأدمن يرى الكل)
                </span>
              </div>
              {lockedRole ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[12.5px] font-bold text-brand-700">
                  {roleLabel(lockedRole)}
                </span>
              ) : (
                <select
                  value={form.target_role}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, target_role: e.target.value as IntelTargetRole }))
                  }
                  className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}
            </section>

            {/* The IF clause */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-surface-500">
                الجملة الشرطية
              </p>
              {/* One-line conditional sentence. `overflow-x-auto` lets the
                  whole clause scroll horizontally on narrow viewports so
                  nothing wraps to a second line. */}
              <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 text-[14px] text-surface-700">
                <span className="font-bold text-surface-900">إذا</span>
                <Select
                  value={form.criterion}
                  onChange={(v) => setForm((f) => ({ ...f, criterion: v }))}
                  options={cfg.criteria}
                  ariaLabel="المعيار"
                />
                <Select
                  value={form.trend}
                  onChange={(v) => setForm((f) => ({ ...f, trend: v }))}
                  options={cfg.trends}
                  ariaLabel="الاتجاه"
                />
                <input
                  type="number"
                  step="any"
                  value={form.threshold_value}
                  onChange={(e) => setForm((f) => ({ ...f, threshold_value: e.target.value }))}
                  placeholder="الحد"
                  aria-label="قيمة الحد"
                  className="w-[88px] flex-none rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-center font-mono text-[13.5px] font-bold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                />
                <Select
                  value={form.threshold_unit}
                  onChange={(v) => setForm((f) => ({ ...f, threshold_unit: v }))}
                  options={["", ...cfg.units]}
                  ariaLabel="الوحدة"
                  emptyLabel="—"
                  small
                />
                <span className="font-bold text-surface-900">خلال</span>
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={form.window_value}
                  onChange={(e) => setForm((f) => ({ ...f, window_value: e.target.value }))}
                  placeholder="٣٠"
                  aria-label="الفترة"
                  className="w-[72px] flex-none rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-center font-mono text-[13.5px] font-bold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                />
                <Select
                  value={form.window_unit}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, window_unit: v as IntelWindowUnit }))
                  }
                  options={WINDOW_UNITS}
                  ariaLabel="وحدة الفترة"
                  small
                />
                <span className="font-bold text-surface-900">على</span>
                <Select
                  value={form.level}
                  onChange={(v) => setForm((f) => ({ ...f, level: v }))}
                  options={cfg.levels}
                  ariaLabel="المستوى"
                />
              </div>
            </section>

            {/* Alert template */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <Header
                title="فأعرض التنبيه"
                hint="استخدم متغيرات بين أقواس مثل {اسم} و {x} — يملأها البرنامج تلقائياً"
              />
              <VarChips
                vars={cfg.templateVars}
                onPick={(v) => insertVar("alert", v)}
              />
              <textarea
                value={form.alert_template}
                onChange={(e) => setForm((f) => ({ ...f, alert_template: e.target.value }))}
                rows={2}
                placeholder="انخفاض لياقة {اسم} بنسبة {x}%"
                className="mt-2 w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 placeholder:text-surface-500/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
              />
            </section>

            {/* Suggestion template */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <Header
                title="مع الاقتراح"
                hint="جملة عمل مرافقة — تظهر تحت التنبيه (اختياري)"
              />
              <VarChips
                vars={cfg.templateVars}
                onPick={(v) => insertVar("suggestion", v)}
              />
              <textarea
                value={form.suggestion_template}
                onChange={(e) =>
                  setForm((f) => ({ ...f, suggestion_template: e.target.value }))
                }
                rows={2}
                placeholder="يُوصى بخطة لياقة مكثّفة"
                className="mt-2 w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 placeholder:text-surface-500/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
              />
            </section>

            {/* Live preview */}
            <section className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-brand-700">
                معاينة فورية
              </p>
              <div className="space-y-2 text-[13px]">
                <p className="text-surface-700">
                  <b className="font-bold text-surface-900">الصلاحية:</b>{" "}
                  <span className="font-display">{roleLabel(form.target_role)}</span>
                </p>
                <p className="text-surface-700">
                  <b className="font-bold text-surface-900">الجملة:</b> {conditional}
                </p>
                <p className="text-surface-700">
                  <b className="font-bold text-surface-900">التنبيه:</b>{" "}
                  <span className="font-display">{alertPreview}</span>
                </p>
                <p className="text-surface-700">
                  <b className="font-bold text-surface-900">الاقتراح:</b>{" "}
                  <span className="font-display">{suggestionPreview}</span>
                </p>
              </div>
            </section>
          </div>

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-300 bg-white px-6 py-3.5">
            <label className="inline-flex items-center gap-2 text-[12.5px] text-surface-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                className="h-4 w-4 accent-brand-500"
              />
              <span>القاعدة مُفعَّلة</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 transition-colors hover:bg-surface-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green transition-all hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "جارٍ الحفظ…" : editing ? "حفظ التعديل" : "حفظ القاعدة"}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Inline select styled to feel like part of the sentence.
// ─────────────────────────────────────────────────────────────

function Select({
  value,
  onChange,
  options,
  ariaLabel,
  emptyLabel,
  small = false,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  ariaLabel: string;
  emptyLabel?: string;
  small?: boolean;
}) {
  // `flex-none` keeps the select at its natural width inside the one-line
  // conditional sentence so the whole clause stays on a single row.
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={`flex-none rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50 ${
        small ? "min-w-[72px]" : "min-w-[112px]"
      }`}
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o === "" ? emptyLabel ?? "—" : o}
        </option>
      ))}
    </select>
  );
}

function Header({ title, hint }: { title: string; hint: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <p className="text-[12px] font-bold text-surface-900">{title}</p>
      <span className="inline-flex items-center gap-1 text-[11px] text-surface-500">
        <Info size={11} />
        {hint}
      </span>
    </div>
  );
}

function VarChips({
  vars,
  onPick,
}: {
  vars: readonly string[];
  onPick: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {vars.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(v)}
          className="rounded-full border border-surface-300 bg-white px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-surface-700 transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
          title={`إضافة ${v} إلى القالب`}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
