import { CheckCircle2, ClipboardCheck, Info, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import { VehField, VehicleModalShell, vehInputCls } from "../_modal";
import {
  createInspection,
  createMaintenance,
  deleteInspection,
  deleteMaintenance,
  listInspections,
  listMaintenance,
  updateInspection,
  updateMaintenance,
  updateVehicle,
} from "../../../api/vehicles";
import type { InspectionInput, MaintenanceInput } from "../../../api/vehicles";
import { Loader } from "../../../components/Loader";
import type {
  InspectionResult,
  Vehicle,
  VehicleInspection,
  VehicleMaintenance,
  VehicleStatus,
} from "../../../types/models";

const MAINTENANCE_TYPES = [
  "صيانة دوريّة",
  "إصلاح عطل",
  "استبدال قطعة",
  "فحص قبل التشغيل",
];

const EMPTY_MAINT: MaintenanceInput = {
  date: new Date().toISOString().slice(0, 10),
  description: "",
  cost: 0,
  contractor: "",
  status: "مكتمل",
  title: null,
  maintenance_type: null,
};
const EMPTY_INSP: InspectionInput = {
  inspection_date: new Date().toISOString().slice(0, 10),
  inspector_name: "",
  result: "ناجح",
  notes: null,
  title: null,
  items_total: null,
  items_passed: null,
};

function formatDate(iso: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function inspectionTone(r: InspectionResult): {
  text: string;
  dot: string;
  label: string;
} {
  if (r === "ناجح") return { text: "text-brand-700", dot: "bg-brand-400", label: "اجتاز" };
  if (r === "يحتاج صيانة")
    return { text: "text-amber-500", dot: "bg-amber-500", label: "اجتاز · مع تحذير" };
  return { text: "text-red-500", dot: "bg-red-500", label: "لم يجتز" };
}

export function MaintenanceAndChecksTab({
  vehicle,
  onVehicleChanged,
}: {
  vehicle: Vehicle;
  onVehicleChanged?: (v: Vehicle) => void;
}) {
  const vehicleId = vehicle.id;
  const [maint, setMaint] = useState<VehicleMaintenance[]>([]);
  const [insp, setInsp] = useState<VehicleInspection[]>([]);
  const [loading, setLoading] = useState(true);

  const [creatingMaint, setCreatingMaint] = useState(false);
  const [editingMaint, setEditingMaint] = useState<VehicleMaintenance | null>(null);
  const [creatingInsp, setCreatingInsp] = useState(false);
  const [editingInsp, setEditingInsp] = useState<VehicleInspection | null>(null);

  async function reload() {
    setLoading(true);
    try {
      const [m, i] = await Promise.all([listMaintenance(vehicleId), listInspections(vehicleId)]);
      setMaint(m.items);
      setInsp(i.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل التحميل");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId]);

  async function handleDeleteMaint(id: number) {
    if (!window.confirm("هل تريد حذف سجل الصيانة هذا؟")) return;
    try {
      await deleteMaintenance(vehicleId, id);
      toast.success("تم الحذف");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }
  async function handleDeleteInsp(id: number) {
    if (!window.confirm("هل تريد حذف هذا الفحص؟")) return;
    try {
      await deleteInspection(vehicleId, id);
      toast.success("تم الحذف");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }

  if (loading) return <Loader />;

  const maintSorted = [...maint].sort((a, b) => b.date.localeCompare(a.date));
  const inspSorted = [...insp].sort((a, b) =>
    b.inspection_date.localeCompare(a.inspection_date),
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setCreatingMaint(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={13} /> تسجيل صيانة
        </button>
        <button
          type="button"
          onClick={() => setCreatingInsp(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-surface-300 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-surface-900 transition-colors hover:bg-surface-50"
        >
          <CheckCircle2 size={13} /> تسجيل فحص فنّي
        </button>
      </div>

      {/* Maintenance section */}
      <section>
        <h4 className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
          الصيانة الأخيرة
        </h4>
        {maintSorted.length === 0 ? (
          <EmptyCard
            icon={Wrench}
            title="لا توجد سجلات صيانة"
            description="اضغط «تسجيل صيانة» لإضافة أول سجل."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {maintSorted.slice(0, 6).map((m) => (
              <MaintCard
                key={m.id}
                m={m}
                onEdit={() => setEditingMaint(m)}
                onDelete={() => handleDeleteMaint(m.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Inspections section */}
      <section>
        <h4 className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
          آخر الفحوص الفنّية
        </h4>
        {inspSorted.length === 0 ? (
          <EmptyCard
            icon={ClipboardCheck}
            title="لا توجد فحوص"
            description="اضغط «تسجيل فحص فنّي» لإضافة أول فحص."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {inspSorted.slice(0, 6).map((i) => (
              <CheckCard
                key={i.id}
                i={i}
                onEdit={() => setEditingInsp(i)}
                onDelete={() => handleDeleteInsp(i.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      {creatingMaint ? (
        <MaintenanceFormModal
          title="تسجيل صيانة جديدة"
          vehicleLabel={vehicle.vehicle_number || vehicle.type}
          initial={EMPTY_MAINT}
          initialPostStatus={vehicle.status}
          onClose={() => setCreatingMaint(false)}
          onSubmit={async (payload, postStatus) => {
            await createMaintenance(vehicleId, payload);
            if (postStatus !== vehicle.status) {
              const updated = await updateVehicle(vehicleId, { status: postStatus });
              onVehicleChanged?.(updated);
            }
            toast.success("تم تسجيل الصيانة");
            setCreatingMaint(false);
            reload();
          }}
        />
      ) : null}
      {editingMaint ? (
        <MaintenanceFormModal
          title="تعديل الصيانة"
          vehicleLabel={vehicle.vehicle_number || vehicle.type}
          initial={{
            date: editingMaint.date,
            description: editingMaint.description,
            cost: editingMaint.cost,
            contractor: editingMaint.contractor,
            status: editingMaint.status,
            title: editingMaint.title,
            maintenance_type: editingMaint.maintenance_type,
          }}
          initialPostStatus={vehicle.status}
          onClose={() => setEditingMaint(null)}
          onSubmit={async (payload, postStatus) => {
            await updateMaintenance(vehicleId, editingMaint.id, payload);
            if (postStatus !== vehicle.status) {
              const updated = await updateVehicle(vehicleId, { status: postStatus });
              onVehicleChanged?.(updated);
            }
            toast.success("تم التحديث");
            setEditingMaint(null);
            reload();
          }}
        />
      ) : null}
      {creatingInsp ? (
        <InspectionFormModal
          title="تسجيل فحص فنّي"
          vehicleLabel={vehicle.vehicle_number || vehicle.type}
          initial={EMPTY_INSP}
          onClose={() => setCreatingInsp(false)}
          onSubmit={async (payload) => {
            await createInspection(vehicleId, payload);
            toast.success("تم تسجيل الفحص");
            setCreatingInsp(false);
            reload();
          }}
        />
      ) : null}
      {editingInsp ? (
        <InspectionFormModal
          title="تعديل الفحص"
          vehicleLabel={vehicle.vehicle_number || vehicle.type}
          initial={{
            inspection_date: editingInsp.inspection_date,
            inspector_name: editingInsp.inspector_name,
            result: editingInsp.result,
            notes: editingInsp.notes,
            title: editingInsp.title,
            items_total: editingInsp.items_total,
            items_passed: editingInsp.items_passed,
          }}
          onClose={() => setEditingInsp(null)}
          onSubmit={async (payload) => {
            await updateInspection(vehicleId, editingInsp.id, payload);
            toast.success("تم التحديث");
            setEditingInsp(null);
          }}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Summary cards
// ─────────────────────────────────────────────────────────────

function MaintCard({
  m,
  onEdit,
  onDelete,
}: {
  m: VehicleMaintenance;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="group relative overflow-hidden rounded-xl border border-surface-300 bg-[#FAFCFB] px-4 py-3.5">
      <span className="absolute inset-x-0 top-0 h-[2px] bg-amber-500" aria-hidden />
      <header className="mb-2.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-amber-50 text-amber-500">
          <Wrench size={14} />
        </span>
        <h5 className="text-[13.5px] font-bold text-surface-900">
          {m.title || m.description || "صيانة"}
        </h5>
        <span className="ms-auto font-mono text-[11.5px] text-surface-500">
          {formatDate(m.date)}
        </span>
      </header>
      {m.description ? (
        <div className="mb-2 text-[12.5px] leading-[1.6] text-surface-700">{m.description}</div>
      ) : null}
      <footer className="flex flex-wrap items-center gap-3 border-t border-dashed border-surface-300 pt-2 text-[11.5px] text-surface-500">
        <span>
          الفنيّ: <b className="font-semibold text-surface-700">{m.contractor}</b>
        </span>
        {m.maintenance_type ? (
          <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[10px] font-bold text-surface-700">
            {m.maintenance_type}
          </span>
        ) : null}
        <span className="font-display ms-auto font-bold text-amber-500">
          {m.cost.toLocaleString("ar-EG")} ر.س
        </span>
        <CardActions onEdit={onEdit} onDelete={onDelete} />
      </footer>
    </article>
  );
}

function CheckCard({
  i,
  onEdit,
  onDelete,
}: {
  i: VehicleInspection;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const tone = inspectionTone(i.result);
  return (
    <article className="group relative overflow-hidden rounded-xl border border-surface-300 bg-[#FAFCFB] px-4 py-3.5">
      <span className="absolute inset-x-0 top-0 h-[2px] bg-brand-500" aria-hidden />
      <header className="mb-2.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-50 text-brand-500">
          <CheckCircle2 size={14} />
        </span>
        <h5 className="text-[13.5px] font-bold text-surface-900">{i.title || "فحص فنّي"}</h5>
        <span className="ms-auto font-mono text-[11.5px] text-surface-500">
          {formatDate(i.inspection_date)}
        </span>
      </header>
      {i.notes ? (
        <div className="mb-2 text-[12.5px] leading-[1.6] text-surface-700">{i.notes}</div>
      ) : null}
      <footer className="flex flex-wrap items-center gap-3 border-t border-dashed border-surface-300 pt-2 text-[11.5px] text-surface-500">
        <span>
          الفاحص: <b className="font-semibold text-surface-700">{i.inspector_name}</b>
        </span>
        {i.items_total != null && i.items_passed != null ? (
          <span className="font-mono text-[11px] text-surface-500">
            ({i.items_passed}/{i.items_total})
          </span>
        ) : null}
        <span className={`ms-auto inline-flex items-center gap-1.5 font-semibold ${tone.text}`}>
          <span className={`h-[7px] w-[7px] rounded-full ${tone.dot}`} />
          {tone.label}
        </span>
        <CardActions onEdit={onEdit} onDelete={onDelete} />
      </footer>
    </article>
  );
}

function CardActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        onClick={onEdit}
        className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
        title="تعديل"
        aria-label="تعديل"
      >
        <Pencil size={11} />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
        title="حذف"
        aria-label="حذف"
      >
        <Trash2 size={11} />
      </button>
    </span>
  );
}

function EmptyCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Wrench;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-10 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-500">
        <Icon size={20} />
      </div>
      <h3 className="text-sm font-bold text-surface-900">{title}</h3>
      <p className="mt-1 text-xs text-surface-500">{description}</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Maintenance form modal
// ─────────────────────────────────────────────────────────────

function MaintenanceFormModal({
  title,
  vehicleLabel,
  initial,
  initialPostStatus,
  onClose,
  onSubmit,
}: {
  title: string;
  vehicleLabel: string;
  initial: MaintenanceInput;
  initialPostStatus: VehicleStatus;
  onClose: () => void;
  onSubmit: (payload: MaintenanceInput, postStatus: VehicleStatus) => Promise<void>;
}) {
  const [form, setForm] = useState<MaintenanceInput>(initial);
  const [postStatus, setPostStatus] = useState<VehicleStatus>(initialPostStatus);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title?.trim() && !form.description?.trim()) {
      toast.error("عنوان الصيانة إلزامي");
      return;
    }
    if (!form.date) {
      toast.error("التاريخ إلزامي");
      return;
    }
    setSubmitting(true);
    try {
      // Backend still requires description+contractor — fall back to title if blank.
      const payload: MaintenanceInput = {
        ...form,
        description: form.description?.trim() || form.title?.trim() || "",
        contractor: form.contractor?.trim() || "—",
        cost: Number(form.cost) || 0,
        title: form.title?.trim() || null,
        maintenance_type: form.maintenance_type || null,
      };
      await onSubmit(payload, postStatus);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <VehicleModalShell
      open
      onClose={onClose}
      title={title}
      subtitle={
        <>
          للمركبة: <b className="font-semibold text-surface-700">{vehicleLabel}</b>
        </>
      }
      iconTone="amber"
      icon={<Wrench size={18} />}
      footer={
        <form id="maint-form" onSubmit={handleSubmit} className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-surface-500">
            <Info size={13} className="text-surface-500" />
            ستُضاف الصيانة لسجلّ المركبة فوراً
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 transition-colors hover:bg-surface-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green transition-all hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "جارٍ الحفظ…" : "تسجيل الصيانة"}
            </button>
          </div>
        </form>
      }
    >
      <form
        // The actual submit handler lives on the footer form — but binding here
        // lets pressing Enter inside the body still submit.
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        <section>
          <h5 className="vf-section-title">تفاصيل الصيانة</h5>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <VehField label="عنوان الصيانة" required wrapClass="md:col-span-2">
              <input
                type="text"
                placeholder="مثال: صيانة دوريّة شاملة"
                value={form.title ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className={vehInputCls}
              />
            </VehField>
            <VehField label="النوع" required>
              <select
                value={form.maintenance_type ?? ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, maintenance_type: e.target.value || null }))
                }
                className={vehInputCls}
              >
                <option value="">— اختر النوع —</option>
                {MAINTENANCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </VehField>
            <VehField label="التاريخ" required>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
            <VehField label="الوصف" wrapClass="md:col-span-2">
              <textarea
                placeholder="اكتب وصفاً مختصراً للأعمال المُنجَزة..."
                rows={3}
                value={form.description ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className={`${vehInputCls} min-h-[80px] resize-y`}
              />
            </VehField>
            <VehField label="الفنيّ المسؤول">
              <input
                type="text"
                placeholder="اسم الفنيّ"
                value={form.contractor}
                onChange={(e) => setForm((f) => ({ ...f, contractor: e.target.value }))}
                className={vehInputCls}
              />
            </VehField>
            <VehField label="التكلفة (ر.س)">
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="٢,٤٥٠"
                value={form.cost || ""}
                onChange={(e) => setForm((f) => ({ ...f, cost: Number(e.target.value) || 0 }))}
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
          </div>
        </section>

        <section className="space-y-2.5">
          <h5 className="vf-section-title">الحالة بعد الصيانة</h5>
          <div className="veh-status-radios">
            {[
              { value: "في الخدمة" as VehicleStatus, label: "جاهزة", tone: "ready" as const },
              { value: "خارج الخدمة" as VehicleStatus, label: "تحتاج متابعة", tone: "broken" as const },
              { value: "صيانة" as VehicleStatus, label: "تبقى في الصيانة", tone: "maint" as const },
            ].map((r) => (
              <label
                key={r.value}
                className={`veh-status-radio tone-${r.tone} ${
                  postStatus === r.value ? "on" : ""
                }`}
              >
                <input
                  type="radio"
                  name="post-status"
                  value={r.value}
                  checked={postStatus === r.value}
                  onChange={() => setPostStatus(r.value)}
                  className="absolute opacity-0 pointer-events-none"
                />
                <span className="d" />
                {r.label}
              </label>
            ))}
          </div>
        </section>
      </form>
    </VehicleModalShell>
  );
}

// ─────────────────────────────────────────────────────────────
// Inspection form modal
// ─────────────────────────────────────────────────────────────

function InspectionFormModal({
  title,
  vehicleLabel,
  initial,
  onClose,
  onSubmit,
}: {
  title: string;
  vehicleLabel: string;
  initial: InspectionInput;
  onClose: () => void;
  onSubmit: (payload: InspectionInput) => Promise<void>;
}) {
  const [form, setForm] = useState<InspectionInput>(initial);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title?.trim()) {
      toast.error("عنوان الفحص إلزامي");
      return;
    }
    if (!form.inspection_date) {
      toast.error("التاريخ إلزامي");
      return;
    }
    if (!form.inspector_name?.trim()) {
      toast.error("الفاحص إلزامي");
      return;
    }
    setSubmitting(true);
    try {
      const payload: InspectionInput = {
        ...form,
        title: form.title.trim(),
        inspector_name: form.inspector_name.trim(),
        notes: form.notes?.trim() || null,
        items_total: form.items_total ?? null,
        items_passed: form.items_passed ?? null,
      };
      await onSubmit(payload);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <VehicleModalShell
      open
      onClose={onClose}
      title={title}
      subtitle={
        <>
          للمركبة: <b className="font-semibold text-surface-700">{vehicleLabel}</b>
        </>
      }
      iconTone="brand"
      icon={<CheckCircle2 size={18} />}
      footer={
        <form id="insp-form" onSubmit={handleSubmit} className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 transition-colors hover:bg-surface-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green transition-all hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "جارٍ الحفظ…" : "تسجيل الفحص"}
          </button>
        </form>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <section>
          <h5 className="vf-section-title">تفاصيل الفحص</h5>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <VehField label="عنوان الفحص" required wrapClass="md:col-span-2">
              <input
                type="text"
                placeholder="مثال: فحص فنّي شامل"
                value={form.title ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className={vehInputCls}
              />
            </VehField>
            <VehField label="التاريخ" required>
              <input
                type="date"
                value={form.inspection_date}
                onChange={(e) => setForm((f) => ({ ...f, inspection_date: e.target.value }))}
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
            <VehField label="الفاحص" required>
              <input
                type="text"
                placeholder="اسم الفاحص"
                value={form.inspector_name}
                onChange={(e) => setForm((f) => ({ ...f, inspector_name: e.target.value }))}
                className={vehInputCls}
              />
            </VehField>
            <VehField label="عدد البنود المفحوصة">
              <input
                type="number"
                min={0}
                placeholder="٢٢"
                value={form.items_total ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    items_total: e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
            <VehField label="البنود الناجحة">
              <input
                type="number"
                min={0}
                placeholder="٢٢"
                value={form.items_passed ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    items_passed: e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
            <VehField label="ملاحظات" wrapClass="md:col-span-2">
              <textarea
                placeholder="ملاحظات الفاحص أو البنود التي تحتاج متابعة..."
                rows={3}
                value={form.notes ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className={`${vehInputCls} min-h-[80px] resize-y`}
              />
            </VehField>
          </div>
        </section>

        <section className="space-y-2.5">
          <h5 className="vf-section-title">نتيجة الفحص</h5>
          <div className="veh-status-radios">
            {[
              { value: "ناجح" as InspectionResult, label: "اجتاز كل البنود", tone: "ready" as const },
              { value: "يحتاج صيانة" as InspectionResult, label: "اجتاز · مع تحذير", tone: "broken" as const },
              { value: "غير صالح" as InspectionResult, label: "لم يجتز", tone: "maint" as const },
            ].map((r) => (
              <label
                key={r.value}
                className={`veh-status-radio tone-${r.tone} ${
                  form.result === r.value ? "on" : ""
                }`}
              >
                <input
                  type="radio"
                  name="check-result"
                  value={r.value}
                  checked={form.result === r.value}
                  onChange={() => setForm((f) => ({ ...f, result: r.value }))}
                  className="absolute opacity-0 pointer-events-none"
                />
                <span className="d" />
                {r.label}
              </label>
            ))}
          </div>
        </section>
      </form>
    </VehicleModalShell>
  );
}

