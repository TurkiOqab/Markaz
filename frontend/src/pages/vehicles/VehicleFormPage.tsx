import { ArrowLeft, Check, Info, Trash2, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listEmployees } from "../../api/employees";
import {
  createVehicle,
  deleteVehicle,
  getVehicle,
  updateVehicle,
} from "../../api/vehicles";
import type { VehicleCreateInput } from "../../api/vehicles";
import { Loader } from "../../components/Loader";
import { VEHICLE_TYPES } from "../../constants/enums";
import type {
  EmployeeSummary,
  Vehicle,
  VehicleStatus,
  VehicleType,
} from "../../types/models";
import { VEHICLE_LINE_OPTIONS, VehicleIcon } from "./vehicleVisuals";

interface FormState {
  type: VehicleType;
  vehicle_number: string;
  line: "الأول" | "الثاني";
  manufacturer: string;
  model: string;
  year: string;
  vin: string;
  capacity: string;
  mileage: string;
  letters: [string, string, string];
  digits: string;
  status: VehicleStatus;
  driver_id: number | null;
}

const STATUS_RADIOS: Array<{
  value: VehicleStatus;
  label: string;
  tone: "ready" | "broken" | "maint";
}> = [
  { value: "في الخدمة", label: "جاهزة للعمل", tone: "ready" },
  { value: "خارج الخدمة", label: "عطلانة", tone: "broken" },
  { value: "صيانة", label: "في الصيانة", tone: "maint" },
];

const EMPTY: FormState = {
  type: "كوماندر(مزدوجة)",
  vehicle_number: "",
  line: "الأول",
  manufacturer: "",
  model: "",
  year: "",
  vin: "",
  capacity: "",
  mileage: "",
  letters: ["", "", ""],
  digits: "",
  status: "في الخدمة",
  driver_id: null,
};

function parsePlate(plate: string): { letters: [string, string, string]; digits: string } {
  const chars = Array.from(plate);
  const letters: string[] = [];
  const digits: string[] = [];
  for (const c of chars) {
    if (/\p{L}/u.test(c) && letters.length < 3) letters.push(c);
    else if (/\d/.test(c) && digits.length < 4) digits.push(c);
  }
  while (letters.length < 3) letters.push("");
  return {
    letters: [letters[0], letters[1], letters[2]],
    digits: digits.join(""),
  };
}

function combinedPlate(letters: [string, string, string], digits: string): string {
  const l = letters.map((c) => c.trim()).filter(Boolean).join("");
  const d = digits.trim();
  if (l && d) return `${l} ${d}`;
  return l || d;
}

function fromVehicle(v: Vehicle): FormState {
  const plate = parsePlate(v.plate_number);
  return {
    type: v.type,
    vehicle_number: v.vehicle_number ?? "",
    line: v.line,
    manufacturer: v.manufacturer ?? "",
    model: v.model ?? "",
    year: v.year != null ? String(v.year) : "",
    vin: v.vin ?? "",
    capacity: v.capacity ?? "",
    mileage: v.mileage != null ? String(v.mileage) : "",
    letters: plate.letters,
    digits: plate.digits,
    status: v.status,
    driver_id: v.driver_id,
  };
}

// ─────────────────────────────────────────────────────────────
// Page (handles both /vehicles/new and /vehicles/:id/edit)
// ─────────────────────────────────────────────────────────────

export function VehicleFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = id != null;
  const vehicleId = id ? Number(id) : null;

  const navigate = useNavigate();
  const [existing, setExisting] = useState<Vehicle | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadingVehicle, setLoadingVehicle] = useState(isEdit);
  const [drivers, setDrivers] = useState<EmployeeSummary[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(true);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [submitting, setSubmitting] = useState(false);

  // Load drivers always
  useEffect(() => {
    listEmployees({ page: 1, page_size: 200 })
      .then((res) => setDrivers(res.items))
      .catch(() => toast.error("تعذر تحميل الموظفين"))
      .finally(() => setLoadingDrivers(false));
  }, []);

  // Load existing vehicle when editing
  useEffect(() => {
    if (!isEdit || vehicleId == null || Number.isNaN(vehicleId)) {
      setLoadingVehicle(false);
      return;
    }
    setLoadingVehicle(true);
    getVehicle(vehicleId)
      .then((v) => {
        setExisting(v);
        setForm(fromVehicle(v));
      })
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 404) {
          setNotFound(true);
        } else {
          toast.error(err instanceof ApiRequestError ? err.message : "فشل تحميل المركبة");
        }
      })
      .finally(() => setLoadingVehicle(false));
  }, [isEdit, vehicleId]);

  function setLetter(idx: 0 | 1 | 2, v: string) {
    setForm((f) => {
      const next: [string, string, string] = [...f.letters];
      next[idx] = v.slice(-1);
      return { ...f, letters: next };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const plate = combinedPlate(form.letters, form.digits);
    if (!form.vehicle_number.trim()) {
      toast.error("رقم المركبة إلزامي");
      return;
    }
    if (!plate) {
      toast.error("اللوحة إلزامية");
      return;
    }
    setSubmitting(true);
    const payload: VehicleCreateInput = {
      type: form.type,
      plate_number: plate,
      status: form.status,
      line: form.line,
      driver_id: form.driver_id,
      vehicle_number: form.vehicle_number.trim() || null,
      manufacturer: form.manufacturer.trim() || null,
      model: form.model.trim() || null,
      year: form.year ? Number(form.year) : null,
      vin: form.vin.trim() || null,
      capacity: form.capacity.trim() || null,
      mileage: form.mileage ? Number(form.mileage) : null,
    };
    try {
      if (isEdit && vehicleId != null) {
        const updated = await updateVehicle(vehicleId, payload);
        toast.success("تم حفظ التعديلات");
        navigate(`/vehicles/${updated.id}`, { replace: true });
      } else {
        const created = await createVehicle(payload);
        toast.success("تم حفظ المركبة");
        navigate(`/vehicles/${created.id}`, { replace: true });
      }
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!existing) return;
    if (!window.confirm(`هل أنت متأكد من حذف المركبة ${existing.plate_number}؟`)) return;
    try {
      await deleteVehicle(existing.id);
      toast.success("تم الحذف");
      navigate("/vehicles", { replace: true });
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }

  if (notFound) return <Navigate to="/vehicles" replace />;
  if (loadingDrivers || loadingVehicle) return <Loader />;

  const backTo = isEdit && existing ? `/vehicles/${existing.id}` : "/vehicles";
  const backLabel = isEdit ? "الرجوع إلى صفحة المركبة" : "الرجوع إلى قائمة المركبات";
  const title = isEdit ? "تعديل بيانات المركبة" : "إضافة مركبة";
  const subtitle = isEdit
    ? "عدّل الحقول ثم اضغط «حفظ» لتحديث بيانات المركبة"
    : "عبّئ الحقول الأساسية وانقر «حفظ» لتسجيل المركبة";
  const submitLabel = isEdit ? "حفظ التعديلات" : "حفظ المركبة";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Back link */}
      <Link
        to={backTo}
        className="group inline-flex items-center gap-1.5 text-xs font-medium text-surface-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
        {backLabel}
      </Link>

      <form
        onSubmit={handleSubmit}
        className="relative overflow-hidden rounded-xl border border-surface-300 bg-white shadow-soft-green"
      >
        {/* Header with gradient strip */}
        <header className="relative flex items-center gap-3 border-b border-surface-300 bg-white px-6 py-4">
          <span className="veh-hero-strip absolute inset-x-0 top-0 h-[3px]" aria-hidden />
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
            <Truck size={18} />
          </span>
          <div>
            <h1 className="font-display text-[17px] font-bold text-surface-900">{title}</h1>
            <p className="text-[11.5px] text-surface-500">{subtitle}</p>
          </div>
        </header>

        {/* Body */}
        <div className="space-y-5 bg-[#F5F7F6] px-6 py-5">
          {/* Type dropdown (12 types) */}
          <section>
            <h5 className="vf-section-title">نوع المركبة</h5>
            <div className="flex items-end gap-3">
              <span className="veh-icon-box size-md ready flex-none" aria-hidden>
                <VehicleIcon type={form.type} size={32} />
              </span>
              <div className="flex-1">
                <Field label="اختر النوع" required>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, type: e.target.value as VehicleType }))
                    }
                    className={inputCls}
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
          </section>

          {/* Basic info — 8 fields */}
          <section>
            <h5 className="vf-section-title">المعلومات الأساسية</h5>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <Field label="رقم المركبة" required>
                <input
                  type="text"
                  placeholder="مثال: إطفاء ١٠١"
                  value={form.vehicle_number}
                  onChange={(e) => setForm((f) => ({ ...f, vehicle_number: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label="الخط" required>
                <select
                  value={form.line}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, line: e.target.value as typeof f.line }))
                  }
                  className={inputCls}
                >
                  {VEHICLE_LINE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="الشركة الصانعة">
                <input
                  type="text"
                  placeholder="مثال: Rosenbauer"
                  value={form.manufacturer}
                  onChange={(e) => setForm((f) => ({ ...f, manufacturer: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label="الموديل">
                <input
                  type="text"
                  placeholder="مثال: Panther 6×6"
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label="سنة الصنع">
                <input
                  type="number"
                  placeholder="٢٠٢٥"
                  min={1950}
                  max={2100}
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  className={`${inputCls} font-mono`}
                />
              </Field>
              <Field label="رقم الهيكل (VIN)" hint="١٧ خانة">
                <input
                  type="text"
                  placeholder="VIN-KSA-..."
                  maxLength={17}
                  value={form.vin}
                  onChange={(e) => setForm((f) => ({ ...f, vin: e.target.value }))}
                  className={`${inputCls} font-mono`}
                />
              </Field>
              <Field label="سعة الخزان">
                <input
                  type="text"
                  placeholder="٤٬٠٠٠ لتر رغوة"
                  value={form.capacity}
                  onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                  className={inputCls}
                />
              </Field>
              <Field label="القراءة الحالية" hint="كم">
                <input
                  type="number"
                  placeholder="٤٢٬١٨٠"
                  min={0}
                  value={form.mileage}
                  onChange={(e) => setForm((f) => ({ ...f, mileage: e.target.value }))}
                  className={`${inputCls} font-mono`}
                />
              </Field>
            </div>
          </section>

          {/* Plate composer */}
          <section>
            <h5 className="vf-section-title">لوحة المركبة</h5>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <Field label="الحروف (٣)">
                <div className="veh-plate-composer-row">
                  {[0, 1, 2].map((i) => (
                    <input
                      key={i}
                      type="text"
                      maxLength={1}
                      value={form.letters[i]}
                      onChange={(e) => setLetter(i as 0 | 1 | 2, e.target.value)}
                      className={`${inputCls} font-display`}
                    />
                  ))}
                </div>
              </Field>
              <Field label="الأرقام (٤)">
                <input
                  type="text"
                  maxLength={4}
                  value={form.digits}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, digits: e.target.value.replace(/\D/g, "").slice(0, 4) }))
                  }
                  className={`${inputCls} text-center font-mono text-base`}
                />
              </Field>
            </div>
          </section>

          {/* Status + driver */}
          <section className="space-y-3.5">
            <h5 className="vf-section-title">الحالة والإسناد</h5>

            <Field label="حالة المركبة">
              <div className="veh-status-radios">
                {STATUS_RADIOS.map((s) => (
                  <label
                    key={s.value}
                    className={`veh-status-radio tone-${s.tone} ${
                      form.status === s.value ? "on" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="veh-status"
                      value={s.value}
                      checked={form.status === s.value}
                      onChange={() => setForm((f) => ({ ...f, status: s.value }))}
                      className="absolute opacity-0 pointer-events-none"
                    />
                    <span className="d" />
                    {s.label}
                  </label>
                ))}
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <Field label="السائق المعتمَد">
                <select
                  value={form.driver_id ? String(form.driver_id) : ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      driver_id: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="">— اختر السائق —</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-300 bg-white px-6 py-3.5">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-surface-500">
            <Info size={13} className="text-surface-500" />
            الحقول المعلَّمة بـ <span className="font-bold text-red-500">*</span> إلزامية
          </span>
          <div className="flex items-center gap-2">
            {isEdit ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-red-500 transition-colors hover:bg-red-50"
              >
                <Trash2 size={13} /> حذف المركبة
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 transition-colors hover:bg-surface-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green transition-all hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Check size={13} strokeWidth={3} />
              {submitting ? "جارٍ الحفظ…" : submitLabel}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Shared Field shell + input class
// ─────────────────────────────────────────────────────────────

const inputCls =
  "w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 placeholder:text-surface-500/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50";

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-surface-700">
        {label}
        {required ? <span className="font-bold text-red-500">*</span> : null}
        {hint ? (
          <span className="ms-auto text-[10.5px] font-normal text-surface-500">{hint}</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}
