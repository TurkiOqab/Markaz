import { Calendar, Check, ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import {
  createDrill,
  deleteDrill,
  listDrills,
  notifyDrillsChanged,
  updateDrill,
} from "../api/drills";
import { todayIso as todayLocal } from "../lib/clock";
import type { Drill, DrillKind, PrepStage } from "../types/models";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

const DEFAULT_PREP_STAGES: PrepStage[] = [
  { label: "تجهيز الفرق", completed: false, completed_at: null },
  { label: "تجهيز التجهيزات والمعدات", completed: false, completed_at: null },
  { label: "تنسيق مع الجهات المعنية", completed: false, completed_at: null },
  { label: "التحقق النهائي من الجاهزية", completed: false, completed_at: null },
];

const KINDS: DrillKind[] = ["زيارة", "فرضية", "جولة ميدانية"];

// نوع المهمة → شارة ملوّنة (نظام تصميم إنجاز · .type-chip): أخضر/كهرماني/ذهبي.
const KIND_CHIP: Record<DrillKind, { box: string; dot: string }> = {
  "زيارة": { box: "border-brand-100 bg-brand-50 text-brand-700", dot: "bg-brand-500" },
  "فرضية": { box: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  "جولة ميدانية": { box: "border-[#e6d3a8] bg-[#f4ecdc] text-[#b08d57]", dot: "bg-[#b08d57]" },
};
const KIND_SHORT: Record<DrillKind, string> = {
  "زيارة": "زيارة",
  "فرضية": "فرضية",
  "جولة ميدانية": "جولة",
};
const KIND_NOUN: Record<DrillKind, string> = {
  "زيارة": "الزيارة",
  "فرضية": "الفرضية",
  "جولة ميدانية": "الجولة",
};

function toArabic(n: number): string {
  return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
}

// "الإثنين ٢٥ مايو" — weekday + day + month (parsed as local to avoid TZ shifts).
function formatDateAr(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ymd = iso.length >= 10 ? iso.slice(0, 10) : iso;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return String(iso);
  return new Date(y, m - 1, d).toLocaleDateString("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function statusOf(d: Drill): { label: string; cls: string; dot: string } {
  if (d.completed) {
    return { label: "تمّت", cls: "bg-brand-50 text-brand-700 ring-brand-200", dot: "bg-brand-500" };
  }
  const anyPrep = (d.prep_stages ?? []).some((s) => s.completed);
  if (anyPrep) {
    return { label: "قيد التحضير", cls: "bg-blue-50 text-blue-700 ring-blue-200", dot: "bg-blue-600" };
  }
  return { label: "قيد الاستعداد", cls: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" };
}

export function DrillsCard() {
  const [drills, setDrills] = useState<Drill[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editDrill, setEditDrill] = useState<Drill | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [prepDrill, setPrepDrill] = useState<Drill | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await listDrills();
      setDrills(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل الجدول");
    }
  }, []);

  useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [reload]);

  async function handleToggleComplete(d: Drill) {
    try {
      await updateDrill(d.id, { completed: !d.completed });
      await reload();
      notifyDrillsChanged();
      toast.success(d.completed ? "تم التراجع" : "تم تأكيد الإكمال");
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر التحديث");
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteDrill(id);
      await reload();
      notifyDrillsChanged();
      toast.success("تم الحذف");
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر الحذف");
    }
  }

  // تبديل حالة إجراء استعداد داخل الجدول (تحديث متفائل ثم حفظ).
  async function toggleStage(d: Drill, index: number) {
    const base = d.prep_stages && d.prep_stages.length > 0 ? d.prep_stages : DEFAULT_PREP_STAGES;
    const updated = base.map((s, i) =>
      i === index
        ? { ...s, completed: !s.completed, completed_at: !s.completed ? new Date().toISOString() : null }
        : { ...s },
    );
    setDrills((list) => list.map((x) => (x.id === d.id ? { ...x, prep_stages: updated } : x)));
    try {
      await updateDrill(d.id, { prep_stages: updated });
      notifyDrillsChanged();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر حفظ الإجراء");
      reload();
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-[#2D6A4F]">
            <Calendar size={18} />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-surface-900">جدول الزيارات والفرضيات</h2>
            <p className="text-[11.5px] text-surface-500">
              المهام المجدولة هذا الأسبوع · اضغط{" "}
              <b className="font-semibold text-surface-700">الاستعداد</b> لعرض الإجراءات المتّخذة
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditDrill(null);
            setModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2D6A4F] px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1B4332]"
        >
          <Plus size={14} /> إضافة زيارة
        </button>
      </header>

      <div className="overflow-x-auto border-t border-surface-300">
        <table className="w-full min-w-[760px] text-start text-[13px]">
          <thead className="bg-brand-700 text-white">
            <tr>
              <th className="px-4 py-2.5 text-start text-xs font-semibold" style={{ width: 150 }}>التاريخ</th>
              <th className="px-4 py-2.5 text-start text-xs font-semibold" style={{ width: 130 }}>النوع</th>
              <th className="px-4 py-2.5 text-start text-xs font-semibold">الموضوع · الجهة</th>
              <th className="px-4 py-2.5 text-start text-xs font-semibold" style={{ width: 170 }}>الاستعداد</th>
              <th className="px-4 py-2.5 text-start text-xs font-semibold" style={{ width: 140 }}>الحالة</th>
              <th className="px-4 py-2.5 text-start text-xs font-semibold" style={{ width: 130 }}>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-surface-500">جارِ التحميل…</td>
              </tr>
            ) : drills.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-surface-500">
                  لا توجد زيارات أو فرضيات مجدولة. اضغط «إضافة زيارة» للبدء.
                </td>
              </tr>
            ) : (
              drills.map((d) => {
                const st = statusOf(d);
                const chip = KIND_CHIP[d.kind];
                const stages = d.prep_stages && d.prep_stages.length > 0 ? d.prep_stages : DEFAULT_PREP_STAGES;
                const open = expandedId === d.id;
                return (
                  <Fragment key={d.id}>
                    <tr className={d.completed ? "bg-[#f6faf7] text-surface-500" : "text-surface-900"}>
                      <td className="border-b border-surface-200 px-4 py-2.5 tabular-nums">
                        {formatDateAr(d.scheduled_at)}
                      </td>
                      <td className="border-b border-surface-200 px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${chip.box}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${chip.dot}`} />
                          {KIND_SHORT[d.kind]}
                        </span>
                      </td>
                      <td
                        className={`border-b border-surface-200 px-4 py-2.5 font-semibold ${d.completed ? "text-surface-500 line-through decoration-surface-300" : "text-surface-900"}`}
                      >
                        {d.title}
                      </td>
                      <td className="border-b border-surface-200 px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setExpandedId(open ? null : d.id)}
                          aria-expanded={open}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[12px] font-medium text-surface-700 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                        >
                          عرض الإجراءات
                          <span className="rounded-full border border-brand-100 bg-brand-50 px-1.5 text-[10.5px] font-bold text-brand-700">
                            {toArabic(stages.length)}
                          </span>
                          <ChevronDown
                            size={13}
                            className={`text-surface-500 transition-transform ${open ? "rotate-180" : ""}`}
                          />
                        </button>
                      </td>
                      <td className="border-b border-surface-200 px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ${st.cls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="border-b border-surface-200 px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleComplete(d)}
                            title={d.completed ? "إعادة الفتح" : "تمّت"}
                            className="grid h-[30px] w-[30px] place-items-center rounded-md border border-brand-200 bg-brand-50 text-brand-600 transition-colors hover:bg-brand-100"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditDrill(d);
                              setModalOpen(true);
                            }}
                            title="تعديل"
                            className="grid h-[30px] w-[30px] place-items-center rounded-md border border-surface-300 bg-white text-surface-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(d.id)}
                            title="حذف"
                            className="grid h-[30px] w-[30px] place-items-center rounded-md border border-red-200 bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                          >
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </td>
                    </tr>

                    {/* صفّ الاستعداد المتوسّع داخل الجدول (.est-actions) */}
                    <tr className={open ? "" : "hidden"}>
                      <td colSpan={6} className="border-b border-surface-200 bg-[#edf1ee] px-6 py-3.5">
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <h5 className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                            الإجراءات المتّخذة حيال {KIND_NOUN[d.kind]}
                          </h5>
                          <button
                            type="button"
                            onClick={() => setPrepDrill(d)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D7E2DB] bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#3C4D45] transition-colors hover:border-brand-200 hover:bg-[#EAF3EE] hover:text-[#1B4332]"
                          >
                            <Pencil size={11} /> تعديل / إضافة إجراء
                          </button>
                        </div>
                        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {stages.map((s, i) => (
                            <li key={i}>
                              <button
                                type="button"
                                onClick={() => toggleStage(d, i)}
                                className="flex w-full items-start gap-2 rounded-md border border-surface-300 bg-white px-3 py-2 text-start text-[12.5px] transition-colors hover:border-brand-200"
                              >
                                <span
                                  className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors ${
                                    s.completed
                                      ? "border-brand-500 bg-brand-500 text-white"
                                      : "border-surface-300 text-transparent"
                                  }`}
                                >
                                  <Check size={11} />
                                </span>
                                <span
                                  className={s.completed ? "text-surface-500 line-through decoration-surface-300" : "text-surface-700"}
                                >
                                  {s.label}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <AddDrillModal
        open={modalOpen}
        editing={editDrill}
        onClose={() => {
          setModalOpen(false);
          setEditDrill(null);
        }}
        onSaved={reload}
      />

      <PrepStagesModal drill={prepDrill} onClose={() => setPrepDrill(null)} onSaved={reload} />
    </div>
  );
}

// إدارة إجراءات الاستعداد: تحقّق/تعديل/إضافة/حذف (نظام تصميم إنجاز · هيكس حرفي).
function PrepStagesModal({
  drill,
  onClose,
  onSaved,
}: {
  drill: Drill | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [stages, setStages] = useState<PrepStage[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!drill) return;
    const existing = drill.prep_stages ?? [];
    setStages(
      existing.length > 0
        ? existing.map((s) => ({ ...s }))
        : DEFAULT_PREP_STAGES.map((s) => ({ ...s })),
    );
  }, [drill]);

  if (!drill) return null;

  function toggle(i: number) {
    setStages((arr) =>
      arr.map((s, idx) =>
        idx === i
          ? { ...s, completed: !s.completed, completed_at: !s.completed ? new Date().toISOString() : null }
          : s,
      ),
    );
  }
  function setLabel(i: number, label: string) {
    setStages((arr) => arr.map((s, idx) => (idx === i ? { ...s, label } : s)));
  }
  function remove(i: number) {
    setStages((arr) => arr.filter((_, idx) => idx !== i));
  }
  function add() {
    setStages((arr) => [...arr, { label: "", completed: false, completed_at: null }]);
  }

  async function handleSave() {
    if (!drill) return;
    const cleaned = stages
      .map((s) => ({ ...s, label: s.label.trim() }))
      .filter((s) => s.label.length > 0);
    if (cleaned.some((s) => s.label.length > 200)) {
      toast.error("اسم الإجراء طويل جداً");
      return;
    }
    setSubmitting(true);
    try {
      await updateDrill(drill.id, { prep_stages: cleaned });
      toast.success("تم حفظ الإجراءات");
      onClose();
      await onSaved();
      notifyDrillsChanged();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  const done = stages.filter((s) => s.completed).length;
  const total = stages.length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <Modal
      open={drill !== null}
      onClose={onClose}
      title={`إجراءات الاستعداد — ${drill.title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            إلغاء
          </Button>
          <Button onClick={handleSave} loading={submitting}>
            حفظ
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[#D7E2DB] bg-[#FAFCFB] p-3">
          <div className="flex items-center justify-between text-xs font-bold text-[#3C4D45]">
            <span>التقدّم</span>
            <span className="tabular-nums">
              {done} / {total} ({pct}٪)
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EDF1EE]">
            <div className="h-full bg-[#2D6A4F] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <ul className="space-y-2">
          {stages.map((s, i) => (
            <li key={i} className="flex items-center gap-2 rounded-lg border border-[#D7E2DB] bg-white p-2">
              <button
                type="button"
                onClick={() => toggle(i)}
                aria-label={s.completed ? "إلغاء التحقّق" : "تحقّق من الإجراء"}
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-colors ${
                  s.completed
                    ? "border-[#2D6A4F] bg-[#2D6A4F] text-white"
                    : "border-[#D7E2DB] bg-white text-transparent hover:border-[#52B788]"
                }`}
              >
                <Check size={14} />
              </button>
              <input
                type="text"
                value={s.label}
                onChange={(e) => setLabel(i, e.target.value)}
                placeholder="اكتب الإجراء…"
                className={`flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm focus:border-[#D7E2DB] focus:bg-white focus:outline-none ${
                  s.completed ? "text-[#6A7A72] line-through" : "text-[#1C2B25]"
                }`}
              />
              <button
                type="button"
                onClick={() => remove(i)}
                title="حذف الإجراء"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#95A39B] transition-colors hover:bg-[#F7E3E4] hover:text-[#A4373A]"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={add}
          className="w-full rounded-lg border-2 border-dashed border-[#D7E2DB] px-3 py-2 text-xs font-bold text-[#6A7A72] transition-colors hover:border-[#52B788] hover:text-[#1B4332]"
        >
          <Plus size={12} className="inline align-middle" /> إضافة إجراء
        </button>
      </div>
    </Modal>
  );
}

function AddDrillModal({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: Drill | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const [kind, setKind] = useState<DrillKind>("زيارة");
  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState(todayLocal());
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setKind(editing.kind);
      setTitle(editing.title);
      setScheduledAt(editing.scheduled_at ? editing.scheduled_at.slice(0, 10) : todayLocal());
      setNotes(editing.notes ?? "");
    } else {
      setKind("زيارة");
      setTitle("");
      setScheduledAt(todayLocal());
      setNotes("");
    }
  }, [open, editing]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("الاسم مطلوب");
      return;
    }
    setSubmitting(true);
    try {
      const payload = { kind, title: title.trim(), scheduled_at: scheduledAt, notes: notes.trim() || null };
      if (editing) {
        await updateDrill(editing.id, payload);
        toast.success("تم التعديل");
      } else {
        await createDrill(payload);
        toast.success("تم الإضافة");
      }
      onClose();
      await onSaved();
      notifyDrillsChanged();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "تعديل زيارة أو فرضية" : "إضافة زيارة أو فرضية"}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            إلغاء
          </Button>
          <Button type="submit" form="drill-form" loading={submitting}>
            حفظ
          </Button>
        </>
      }
    >
      <form id="drill-form" onSubmit={handleSubmit} className="space-y-4">
        <SelectField
          label="النوع"
          value={kind}
          onChange={(e) => setKind(e.target.value as DrillKind)}
          options={KINDS.map((k) => ({ value: k, label: k }))}
        />
        <TextField
          label="الموضوع · الجهة"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="مثال: زيارة المدير العام / فرضية حريق مبنى"
        />
        <TextField
          label="الموعد"
          type="date"
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
          required
        />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-surface-900">ملاحظات (اختياري)</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="rounded-md border border-surface-300 bg-white px-3 py-2 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </label>
      </form>
    </Modal>
  );
}
