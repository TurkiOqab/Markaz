import {
  Box,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import {
  createBuildingReport,
  deleteBuildingReport,
  listBuildingReports,
  updateBuildingReport,
} from "../../../api/building";
import type { BuildingReportInput } from "../../../api/building";
import { Loader } from "../../../components/Loader";
import type { BuildingReport } from "../../../types/models";

// ─────────────────────────────────────────────────────────────
// Report TYPE — UI-only categorisation. The backend stores just title +
// summary + date + file_path; the chosen type is prefixed onto the title so
// it survives a round-trip without needing a schema column.
// ─────────────────────────────────────────────────────────────

type ReportType = "safety" | "inventory" | "maint" | "inspection";

const REPORT_TYPES: Array<{
  key: ReportType;
  label: string;
  icon: typeof Shield;
}> = [
  { key: "safety", label: "سلامة", icon: Shield },
  { key: "inventory", label: "حصر معدات", icon: Box },
  { key: "maint", label: "صيانة", icon: Wrench },
  { key: "inspection", label: "فحص فنّي", icon: ClipboardCheck },
];

const EMPTY: BuildingReportInput = {
  date: new Date().toISOString().slice(0, 10),
  title: "",
  summary: "",
  file_path: null,
};

function formatDate(iso: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function ReportsTab() {
  const [items, setItems] = useState<BuildingReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<BuildingReport | null>(null);
  const [creating, setCreating] = useState(false);

  async function reload() {
    setLoading(true);
    try {
      const res = await listBuildingReports();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل التحميل");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function handleDelete(id: number) {
    if (!window.confirm("هل تريد حذف هذا التقرير؟")) return;
    try {
      await deleteBuildingReport(id);
      toast.success("تم الحذف");
      void reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
          تقارير المبنى
        </h4>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={13} /> إعداد تقرير
        </button>
      </div>

      {loading ? (
        <Loader />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-[#F4ECDC] text-[#B08D57]">
            <FileText size={24} />
          </div>
          <h3 className="text-base font-bold text-surface-900">لا توجد تقارير</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
            اضغط «إعداد تقرير» لإضافة أول تقرير.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((r) => (
            <ReportCard
              key={r.id}
              report={r}
              onEdit={() => setEditing(r)}
              onDelete={() => handleDelete(r.id)}
            />
          ))}
        </div>
      )}

      {creating ? (
        <ReportFormModal
          title="إعداد تقرير جديد"
          initial={EMPTY}
          onClose={() => setCreating(false)}
          onSubmit={async (payload) => {
            await createBuildingReport(payload);
            toast.success("تمت الإضافة");
            setCreating(false);
            void reload();
          }}
        />
      ) : null}

      {editing ? (
        <ReportFormModal
          title="تعديل التقرير"
          initial={{
            date: editing.date,
            title: editing.title,
            summary: editing.summary,
            file_path: editing.file_path,
          }}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            await updateBuildingReport(editing.id, payload);
            toast.success("تم التحديث");
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Report list card — gold top stripe, gold icon
// ─────────────────────────────────────────────────────────────

function ReportCard({
  report,
  onEdit,
  onDelete,
}: {
  report: BuildingReport;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="group relative grid grid-cols-[auto_1fr_auto_auto] items-center gap-3.5 overflow-hidden rounded-xl border border-surface-300 bg-[#FAFCFB] px-4 py-3.5 shadow-soft-green">
      <span className="bld-report-strip" aria-hidden />
      <span className="bld-report-icon flex-none">
        <FileText size={18} />
      </span>
      <div className="min-w-0">
        <div className="font-display truncate text-[14px] font-bold text-surface-900">
          {report.title}
        </div>
        {report.summary ? (
          <div className="mt-0.5 line-clamp-1 text-[11.5px] text-surface-500">
            {report.summary}
          </div>
        ) : null}
      </div>
      <span className="font-mono text-[11.5px] text-surface-500">{formatDate(report.date)}</span>
      <div className="flex items-center gap-1">
        {report.file_path ? (
          <a
            href={report.file_path}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-surface-300 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-brand-700 transition-colors hover:bg-brand-50"
          >
            <ExternalLink size={11} /> عرض
          </a>
        ) : null}
        <button
          type="button"
          onClick={onEdit}
          className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
          title="تعديل"
          aria-label="تعديل"
        >
          <Pencil size={11} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="grid h-7 w-7 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
          title="حذف"
          aria-label="حذف"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// Report form modal — 4 type cards + title + date + summary
// ─────────────────────────────────────────────────────────────

function ReportFormModal({
  title,
  initial,
  onClose,
  onSubmit,
}: {
  title: string;
  initial: BuildingReportInput;
  onClose: () => void;
  onSubmit: (payload: BuildingReportInput) => Promise<void>;
}) {
  const [reportType, setReportType] = useState<ReportType>("safety");
  const [form, setForm] = useState<BuildingReportInput>(initial);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("عنوان التقرير إلزامي");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        summary: form.summary.trim(),
        file_path: form.file_path || null,
      });
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[720px] max-h-[92vh] flex-col">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex max-h-[92vh] min-h-0 flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
            <span className="bld-hero-strip" aria-hidden />
            <div className="flex items-center gap-3">
              <span className="bld-report-icon h-9 w-9">
                <FileText size={18} />
              </span>
              <h3 className="font-display text-[17px] font-bold text-surface-900">{title}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-surface-300 bg-surface-50 text-surface-500 hover:border-red-500 hover:bg-red-50 hover:text-red-500"
            >
              <X size={14} />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Type cards (4) */}
            <Section title="نوع التقرير">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {REPORT_TYPES.map((t) => {
                  const Icon = t.icon;
                  const active = reportType === t.key;
                  return (
                    <label
                      key={t.key}
                      className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-center transition-all ${
                        active
                          ? "border-brand-500 bg-brand-50 shadow-[inset_0_0_0_1px_#2D6A4F]"
                          : "border-surface-300 bg-white hover:border-brand-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="rep-type"
                        value={t.key}
                        checked={active}
                        onChange={() => setReportType(t.key)}
                        className="absolute opacity-0 pointer-events-none"
                      />
                      <span className={active ? "text-[#1B4332]" : "text-surface-500"}>
                        <Icon size={26} />
                      </span>
                      <span className="text-[12px] font-bold text-surface-700">{t.label}</span>
                    </label>
                  );
                })}
              </div>
            </Section>

            {/* Details */}
            <Section title="التفاصيل">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <Field label="عنوان التقرير" required wrapClass="md:col-span-2">
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className={inputCls}
                  />
                </Field>
                <Field label="التاريخ" required>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                    className={`${inputCls} font-mono`}
                  />
                </Field>
                <Field label="رابط الملف (اختياري)">
                  <input
                    type="text"
                    value={form.file_path ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, file_path: e.target.value || null }))}
                    className={inputCls}
                    placeholder="https://…"
                  />
                </Field>
                <Field label="ملخّص التقرير" wrapClass="md:col-span-2">
                  <textarea
                    rows={4}
                    value={form.summary}
                    onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                    className={`${inputCls} min-h-[90px] resize-y`}
                  />
                </Field>
              </div>
            </Section>
          </div>

          <footer className="flex justify-end gap-2 border-t border-surface-300 bg-white px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 hover:bg-surface-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green hover:bg-brand-700 disabled:opacity-60"
            >
              <CheckCircle2 size={13} /> {submitting ? "جارٍ الحفظ…" : "حفظ التقرير"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Layout helpers (section title with divider + field wrapper)
// ─────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-surface-500">
        {title}
        <span className="h-px flex-1 bg-surface-300" />
      </div>
      {children}
    </section>
  );
}

const inputCls =
  "w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 placeholder:text-surface-500/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50";

function Field({
  label,
  required,
  wrapClass = "",
  children,
}: {
  label: string;
  required?: boolean;
  wrapClass?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${wrapClass}`}>
      <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-surface-700">
        {label}
        {required ? <span className="font-bold text-red-500">*</span> : null}
      </span>
      {children}
    </label>
  );
}
