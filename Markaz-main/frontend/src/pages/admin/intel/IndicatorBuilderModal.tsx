import { Gauge, Info, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import {
  createIntelIndicator,
  previewIntelIndicator,
  updateIntelIndicator,
} from "../../../api/intelligence";
import type {
  IndicatorAggregation,
  IndicatorKind,
  IndicatorPlacement,
  IndicatorValue,
  IntelDomain,
  IntelIndicator,
  IntelIndicatorInput,
  IntelTargetRole,
} from "../../../types/models";
import {
  AGGREGATION_OPTIONS,
  INDICATOR_LEVELS,
  PLACEMENT_OPTIONS,
  ROLE_OPTIONS,
  domainConfig,
  roleLabel,
} from "./domains";

interface SourceRow {
  source: string;
  label: string;
  available: boolean;
  enabled: boolean;
  weight: string;
}

/** Accept Western (40) and Arabic-Indic (٤٠) digits. */
function toNum(raw: string): number {
  const n = raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();
  return Number(n);
}

function buildRows(domain: IntelDomain, editing: IntelIndicator | null): SourceRow[] {
  const cfg = domainConfig(domain);
  const fromEditing = new Map((editing?.sources ?? []).map((s) => [s.source, s.weight]));
  const rows: SourceRow[] = cfg.indicatorSources.map((o) => ({
    source: o.value,
    label: o.label,
    available: o.available,
    enabled: fromEditing.has(o.value),
    weight: String(fromEditing.get(o.value) ?? 0),
  }));
  // Keep any saved source no longer in the catalog so editing never drops it.
  for (const [source, weight] of fromEditing) {
    if (!rows.some((r) => r.source === source)) {
      rows.push({ source, label: source, available: false, enabled: true, weight: String(weight) });
    }
  }
  return rows;
}

export function IndicatorBuilderModal({
  domain,
  editing,
  lockedRole,
  onClose,
  onSaved,
}: {
  domain: IntelDomain;
  editing: IntelIndicator | null;
  // When set (3-level navigation), the indicator's role is fixed to the
  // selected role — the picker is replaced by a read-only chip.
  lockedRole?: IntelTargetRole;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const cfg = domainConfig(domain);
  const [name, setName] = useState(editing?.name ?? "");
  const [metricKey, setMetricKey] = useState(editing?.metric_key ?? "");
  const [aggregation, setAggregation] = useState<IndicatorAggregation>(
    editing?.aggregation ?? "avg",
  );
  const [kind, setKind] = useState<IndicatorKind>(editing?.kind ?? "composite");
  const [rows, setRows] = useState<SourceRow[]>(() => buildRows(domain, editing));
  const [unit, setUnit] = useState(editing?.unit ?? "%");
  const [higherIsBetter, setHigherIsBetter] = useState(editing?.higher_is_better ?? true);
  const [greenMin, setGreenMin] = useState(String(editing?.green_min ?? 85));
  const [amberMin, setAmberMin] = useState(String(editing?.amber_min ?? 70));
  const [level, setLevel] = useState(editing?.level ?? "شعبة");
  const [placement, setPlacement] = useState<IndicatorPlacement>(
    editing?.placement ?? "kpi",
  );
  const [targetRole, setTargetRole] = useState<IntelTargetRole>(
    lockedRole ?? editing?.target_role ?? "rabea",
  );
  const [active, setActive] = useState(editing?.active ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<IndicatorValue | null>(null);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const enabledRows = rows.filter((r) => r.enabled);
  const weightSum = useMemo(
    () => enabledRows.reduce((s, r) => s + (toNum(r.weight) || 0), 0),
    [enabledRows],
  );

  function toggleSource(source: string, on: boolean) {
    setRows((rs) =>
      rs.map((r) => {
        if (r.source !== source) {
          // simple = single source: turning one on turns the rest off
          return kind === "simple" && on ? { ...r, enabled: false } : r;
        }
        return { ...r, enabled: on, weight: on && r.weight === "0" ? "" : r.weight };
      }),
    );
  }
  function setWeight(source: string, weight: string) {
    setRows((rs) => rs.map((r) => (r.source === source ? { ...r, weight } : r)));
  }

  function buildPayload(): IntelIndicatorInput | null {
    if (!name.trim()) {
      toast.error("أدخل اسم المؤشر");
      return null;
    }
    const chosen = rows.filter((r) => r.enabled);
    if (chosen.length === 0) {
      toast.error("اختر مصدراً واحداً على الأقل");
      return null;
    }
    const gMin = toNum(greenMin);
    const aMin = toNum(amberMin);
    if (Number.isNaN(gMin) || Number.isNaN(aMin)) {
      toast.error("أدخل عتبات الألوان");
      return null;
    }
    let sources: { source: string; weight: number }[];
    if (kind === "simple") {
      if (chosen.length !== 1) {
        toast.error("المؤشر البسيط يعتمد على مصدر واحد");
        return null;
      }
      sources = [{ source: chosen[0].source, weight: 100 }];
    } else {
      const sum = chosen.reduce((s, r) => s + (toNum(r.weight) || 0), 0);
      if (sum !== 100) {
        toast.error(`مجموع الأوزان يجب أن يكون ١٠٠٪ (الحالي ${sum}٪)`);
        return null;
      }
      sources = chosen.map((r) => ({ source: r.source, weight: toNum(r.weight) || 0 }));
    }
    return {
      domain,
      name: name.trim(),
      metric_key: metricKey.trim() || name.trim(),
      aggregation,
      kind,
      sources,
      unit: unit || null,
      higher_is_better: higherIsBetter,
      green_min: gMin,
      amber_min: aMin,
      level,
      target_role: targetRole,
      placement,
      active,
    };
  }

  async function handlePreview() {
    const payload = buildPayload();
    if (!payload) return;
    setPreviewing(true);
    try {
      setPreview(await previewIntelIndicator(payload));
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّرت المعاينة");
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSubmit() {
    const payload = buildPayload();
    if (!payload) return;
    setSubmitting(true);
    try {
      if (editing) {
        await updateIntelIndicator(editing.id, payload);
        toast.success("تم تعديل المؤشر");
      } else {
        await createIntelIndicator(payload);
        toast.success("تمت إضافة المؤشر");
      }
      await onSaved();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "تعديل مؤشر" : "إضافة مؤشر"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[920px] max-h-[94vh] flex-col">
        <div
          className="flex max-h-[94vh] min-h-0 flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
            <span
              className="absolute inset-x-0 top-0 h-[3px]"
              style={{ background: "linear-gradient(90deg, #52B788, #2D6A4F, #B08D57)" }}
              aria-hidden
            />
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-[#F4ECDC] text-[#B08D57]">
                <Gauge size={18} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[17px] font-bold text-surface-900">
                  {editing ? "تعديل مؤشر" : "إضافة مؤشر"}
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

          {/* Body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Name + scope + role */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="اسم المؤشر">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="جاهزية الشعبة"
                  className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                />
              </Field>
              <Field label="الصلاحية التي يظهر عندها">
                {lockedRole ? (
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-50 px-3 py-2 text-[12.5px] font-bold text-brand-700">
                    {roleLabel(lockedRole)}
                  </span>
                ) : (
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as IntelTargetRole)}
                    className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="المستوى">
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                >
                  {INDICATOR_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="مكان العرض في اللوحة">
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as IndicatorPlacement)}
                  className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                >
                  {PLACEMENT_OPTIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label} — {p.hint}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="الوحدة">
                <input
                  type="text"
                  value={unit ?? ""}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="%"
                  className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                />
              </Field>
            </section>

            {/* Hierarchical aggregation — shared key + rollup method */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <p className="text-[12px] font-bold text-surface-900">التجميع الهرمي</p>
                <span className="inline-flex items-center gap-1 text-[11px] text-surface-500">
                  <Info size={11} />
                  نفس المعرّف يتجمّع صعوداً: إنجاز ← ربيع ← المنطقة
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="المعرّف الموحّد">
                  <input
                    type="text"
                    value={metricKey}
                    onChange={(e) => setMetricKey(e.target.value)}
                    placeholder={name || "الجاهزية"}
                    className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                  />
                </Field>
                <Field label="طريقة التجميع للأعلى">
                  <select
                    value={aggregation}
                    onChange={(e) => setAggregation(e.target.value as IndicatorAggregation)}
                    className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                  >
                    {AGGREGATION_OPTIONS.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label} — {a.hint}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <p className="mt-2 text-[11px] text-surface-500">
                المعرّف يربط المؤشر نفسه عبر الصلاحيات؛ الطريقة تحدّد كيف تتجمّع قيم المراكز
                في قيمة الصلاحية الأعلى (متوسط افتراضياً).
              </p>
            </section>

            {/* Kind toggle */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-surface-500">
                النوع
              </p>
              <div className="grid grid-cols-2 gap-2">
                <KindButton
                  active={kind === "simple"}
                  title="بسيط"
                  desc="مصدر واحد"
                  onClick={() => {
                    setKind("simple");
                    // keep at most one enabled
                    setRows((rs) => {
                      let kept = false;
                      return rs.map((r) => {
                        if (r.enabled && !kept) {
                          kept = true;
                          return r;
                        }
                        return { ...r, enabled: false };
                      });
                    });
                  }}
                />
                <KindButton
                  active={kind === "composite"}
                  title="مركّب"
                  desc="عدة مصادر بأوزان"
                  onClick={() => setKind("composite")}
                />
              </div>
            </section>

            {/* Sources + weights */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-surface-500">
                  المصادر {kind === "composite" ? "والأوزان" : ""}
                </p>
                {kind === "composite" ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      weightSum === 100
                        ? "bg-brand-50 text-brand-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    المجموع: {weightSum}٪
                  </span>
                ) : null}
              </div>
              <div className="space-y-2">
                {rows.map((r) => (
                  <div
                    key={r.source}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                      r.enabled ? "border-brand-200 bg-brand-50/40" : "border-surface-200 bg-[#FAFCFB]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={(e) => toggleSource(r.source, e.target.checked)}
                      className="h-4 w-4 accent-brand-500"
                      aria-label={r.label}
                    />
                    <span className="flex-1 text-[13px] font-semibold text-surface-900">
                      {r.label}
                      {!r.available ? (
                        <span className="ms-2 rounded-full bg-surface-100 px-2 py-0.5 text-[10px] font-bold text-surface-500">
                          بانتظار الربط
                        </span>
                      ) : null}
                    </span>
                    {kind === "composite" && r.enabled ? (
                      <span className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={r.weight}
                          onChange={(e) => setWeight(r.source, e.target.value)}
                          className="w-[68px] rounded-lg border border-surface-300 bg-white px-2.5 py-1.5 text-center font-mono text-[13px] font-bold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                        />
                        <span className="text-[12px] font-bold text-surface-500">٪</span>
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>

            {/* Thresholds */}
            <section className="rounded-xl border border-surface-300 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <p className="text-[12px] font-bold text-surface-900">العتبات اللونية</p>
                <span className="inline-flex items-center gap-1 text-[11px] text-surface-500">
                  <Info size={11} />
                  {higherIsBetter ? "الأعلى أفضل" : "الأقل أفضل"}
                </span>
              </div>
              <label className="mb-3 inline-flex items-center gap-2 text-[12.5px] text-surface-700">
                <input
                  type="checkbox"
                  checked={higherIsBetter}
                  onChange={(e) => setHigherIsBetter(e.target.checked)}
                  className="h-4 w-4 accent-brand-500"
                />
                القيمة الأعلى تعني جاهزية أفضل
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Field label={`أخضر: ${higherIsBetter ? "≥" : "≤"}`}>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#2D6A4F]" />
                    <input
                      type="number"
                      step="any"
                      value={greenMin}
                      onChange={(e) => setGreenMin(e.target.value)}
                      className="w-full rounded-lg border border-surface-300 bg-white px-3 py-2 text-center font-mono text-[13.5px] font-bold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                    />
                  </div>
                </Field>
                <Field label={`أصفر: ${higherIsBetter ? "≥" : "≤"}`}>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#C77D2E]" />
                    <input
                      type="number"
                      step="any"
                      value={amberMin}
                      onChange={(e) => setAmberMin(e.target.value)}
                      className="w-full rounded-lg border border-surface-300 bg-white px-3 py-2 text-center font-mono text-[13.5px] font-bold text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                    />
                  </div>
                </Field>
              </div>
              <p className="mt-2 text-[11px] text-surface-500">
                <span className="h-2.5 w-2.5 align-middle"></span>
                ما دون عتبة الأصفر يظهر باللون الأحمر.
              </p>
            </section>

            {/* Preview */}
            <section className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  معاينة فورية
                </p>
                <button
                  type="button"
                  onClick={() => void handlePreview()}
                  disabled={previewing}
                  className="rounded-lg border border-brand-500 bg-white px-3 py-1.5 text-[12px] font-bold text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-60"
                >
                  {previewing ? "جارٍ الحساب…" : "حساب المعاينة"}
                </button>
              </div>
              {preview ? (
                <PreviewBlock value={preview} unit={unit ?? ""} />
              ) : (
                <p className="text-[12px] text-surface-500">
                  اضغط «حساب المعاينة» لرؤية الرقم الناتج عبر مراكز النظام بالأوزان والعتبات الحالية.
                </p>
              )}
            </section>
          </div>

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-300 bg-white px-6 py-3.5">
            <label className="inline-flex items-center gap-2 text-[12.5px] text-surface-700">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 accent-brand-500"
              />
              <span>المؤشر مُفعَّل</span>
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
                {submitting ? "جارٍ الحفظ…" : editing ? "حفظ التعديل" : "حفظ المؤشر"}
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

const COLOR_HEX: Record<string, string> = {
  green: "#2D6A4F",
  amber: "#C77D2E",
  red: "#A4373A",
};

function PreviewBlock({ value, unit }: { value: IndicatorValue; unit: string }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span
          className="font-display text-[30px] font-extrabold leading-none tabular-nums"
          style={{ color: value.color ? COLOR_HEX[value.color] : "#5B6660" }}
        >
          {value.value != null ? `${value.value}${unit}` : "—"}
        </span>
        <span className="text-[12px] text-surface-500">على مستوى {value.level}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {value.sources.map((s) => (
          <span
            key={s.source}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              s.available
                ? "border-surface-300 bg-white text-surface-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
          >
            {s.source} · {s.weight}٪
            <b className="font-mono text-surface-900">{s.value != null ? s.value : "—"}</b>
          </span>
        ))}
      </div>
      {value.missing_sources.length > 0 ? (
        <p className="text-[11px] text-amber-700">
          مصادر بلا بيانات: {value.missing_sources.join("، ")} — لم تُحتسب.
        </p>
      ) : null}
      {value.subjects.length > 0 ? (
        <div className="space-y-1">
          {value.subjects.map((sub) => (
            <div key={`${sub.subject_id}-${sub.subject_label}`} className="flex items-center gap-2 text-[12px]">
              <span
                className="h-2.5 w-2.5 flex-none rounded-full"
                style={{ background: sub.color ? COLOR_HEX[sub.color] : "#C9D2CE" }}
              />
              <span className="flex-1 truncate text-surface-700">{sub.subject_label}</span>
              <span className="font-mono font-bold text-surface-900">
                {sub.value != null ? `${sub.value}${unit}` : "—"}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11.5px] font-semibold text-surface-700">{label}</span>
      {children}
    </label>
  );
}

function KindButton({
  active,
  title,
  desc,
  onClick,
}: {
  active: boolean;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-3 text-start transition-all ${
        active
          ? "border-brand-500 bg-brand-50 shadow-soft-green"
          : "border-surface-300 bg-white hover:border-brand-300"
      }`}
    >
      <span className={`block text-[13.5px] font-bold ${active ? "text-brand-700" : "text-surface-900"}`}>
        {title}
      </span>
      <span className="block text-[11px] text-surface-500">{desc}</span>
    </button>
  );
}
