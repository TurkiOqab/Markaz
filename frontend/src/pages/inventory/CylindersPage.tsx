import { CalendarClock, Gauge, Pencil, Plus, Save, Trash2, Truck, Warehouse } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  createCylinder,
  deleteCylinder,
  listCylinders,
  updateCylinder,
  weeklyCheck,
} from "../../api/inventory";
import { listVehicles } from "../../api/vehicles";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { ProgressBar } from "../../components/ProgressBar";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import type { AirCylinder } from "../../types/inventory";
import type { VehicleSummary } from "../../types/models";
import { FULL_BAR, barToPercent, daysSince, pressureLabel, pressureTone } from "./_shared";

export function CylindersPage() {
  const [rows, setRows] = useState<AirCylinder[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [savingCheck, setSavingCheck] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AirCylinder | null>(null);
  const [deleting, setDeleting] = useState<AirCylinder | null>(null);

  function setRowsAndDraft(items: AirCylinder[]) {
    setRows(items);
    setDraft(Object.fromEntries(items.map((c) => [c.id, String(c.pressure_bar)])));
  }

  function reload() {
    return listCylinders()
      .then((r) => setRowsAndDraft(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      listCylinders().then((r) => setRowsAndDraft(r.items)),
      listVehicles({ page_size: 200 }).then((r) => setVehicles(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const vehiclePlate = useMemo(
    () => Object.fromEntries(vehicles.map((v) => [v.id, v.plate_number])) as Record<number, string>,
    [vehicles],
  );

  const lastCheck = useMemo(() => {
    const dates = rows.map((c) => c.last_checked_at).filter(Boolean) as string[];
    if (dates.length === 0) return null;
    const sorted = dates.sort();
    return sorted[sorted.length - 1] ?? null;
  }, [rows]);
  const sinceDays = daysSince(lastCheck);
  const checkDue = sinceDays === null || sinceDays >= 7;

  async function saveWeeklyCheck() {
    const readings = rows.map((c) => ({
      cylinder_id: c.id,
      pressure_bar: Math.max(0, Math.min(FULL_BAR, Number(draft[c.id]) || 0)),
    }));
    setSavingCheck(true);
    try {
      const res = await weeklyCheck(readings);
      setRowsAndDraft(res.items.length ? res.items : rows);
      toast.success("تم حفظ الفحص الأسبوعي");
      reload();
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحفظ");
    } finally {
      setSavingCheck(false);
    }
  }

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="أسطوانات الهواء"
        subtitle="تُتتبّع بالضغط — فحص أسبوعي بسيط"
        icon={Gauge}
        iconTone="brand"
        backLink={{ to: "/inventory", label: "المخزون" }}
        actions={<Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> أسطوانة</Button>}
      />

      {/* Weekly check panel */}
      {rows.length > 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-700" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><CalendarClock size={20} /></div>
              <div>
                <p className="text-base font-extrabold text-surface-900">الفحص الأسبوعي</p>
                <p className="text-xs text-surface-500">
                  {sinceDays === null ? "لم يُسجّل فحص بعد" : `آخر فحص: قبل ${sinceDays} يوم`}
                </p>
              </div>
            </div>
            {checkDue ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-700 ring-1 ring-inset ring-amber-200">
                <CalendarClock size={12} /> حان موعد الفحص
              </span>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            {rows.map((c) => (
              <label key={c.id} className="flex flex-col gap-1">
                <span className="text-xs font-bold text-surface-500">{c.identifier}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={FULL_BAR}
                    value={draft[c.id] ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                    className="w-24 rounded-md border border-surface-300 px-2 py-1.5 text-center text-base tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                  <span className="text-sm font-bold text-surface-500">بار</span>
                </div>
              </label>
            ))}
            <Button onClick={saveWeeklyCheck} loading={savingCheck} className="mb-0.5">
              <Save size={16} /> حفظ الفحص
            </Button>
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState title="لا توجد أسطوانات" description="أضف أسطوانات الهواء لمتابعة ضغطها أسبوعياً" icon={Gauge} action={<Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> أسطوانة</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((c) => {
            const tone = pressureTone(c.pressure_bar);
            const stripe = tone === "success" ? "bg-brand-500" : tone === "warning" ? "bg-amber-500" : "bg-red-500";
            return (
              <div key={c.id} className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
                <div className={`absolute inset-x-0 top-0 h-[3px] ${stripe}`} />
                <div className="flex items-center justify-between">
                  <span className="text-lg font-black text-surface-900">{c.identifier}</span>
                  <div className="flex items-center gap-1">
                    <Badge tone={tone}>{pressureLabel(c.pressure_bar)}</Badge>
                    <button type="button" aria-label="تعديل" onClick={() => { setEditing(c); setModalOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={14} /></button>
                    <button type="button" aria-label="حذف" onClick={() => setDeleting(c)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="mt-3 text-4xl font-black tabular-nums text-surface-900">
                  {c.pressure_bar}<span className="text-xl text-surface-500"> بار</span>
                </p>
                <p className="text-xs text-surface-500">{Math.round(barToPercent(c.pressure_bar))}% من 300 بار</p>
                <div className="mt-3"><ProgressBar percent={barToPercent(c.pressure_bar)} tone={tone} /></div>
                <p className="mt-2 flex items-center gap-1 text-xs font-bold text-surface-500">
                  {c.vehicle_id ? (
                    <><Truck size={12} className="text-blue-600" /> {vehiclePlate[c.vehicle_id] ?? "مركبة"}</>
                  ) : (
                    <><Warehouse size={12} className="text-brand-600" /> المستودع</>
                  )}
                </p>
                {c.notes ? <p className="mt-2 text-xs text-surface-500">{c.notes}</p> : null}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <CylinderModal editing={editing} vehicles={vehicles} onClose={() => setModalOpen(false)} onSaved={() => { setModalOpen(false); reload(); }} />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف الأسطوانة"
        message={`هل تريد حذف الأسطوانة "${deleting?.identifier}"؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteCylinder(deleting.id);
            toast.success("تم الحذف");
            setDeleting(null);
            reload();
          } catch (e) {
            toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحذف");
          }
        }}
      />
    </div>
  );
}

function CylinderModal({
  editing,
  vehicles,
  onClose,
  onSaved,
}: {
  editing: AirCylinder | null;
  vehicles: VehicleSummary[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [identifier, setIdentifier] = useState(editing?.identifier ?? "");
  const [pressure, setPressure] = useState(editing ? String(editing.pressure_bar) : String(FULL_BAR));
  const [location, setLocation] = useState<"warehouse" | "vehicle">(editing?.vehicle_id ? "vehicle" : "warehouse");
  const [vehicleId, setVehicleId] = useState(editing?.vehicle_id ? String(editing.vehicle_id) : "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!identifier.trim()) {
      toast.error("أدخل معرّف الأسطوانة");
      return;
    }
    if (location === "vehicle" && !vehicleId) {
      toast.error("اختر المركبة");
      return;
    }
    setSaving(true);
    const payload = {
      identifier: identifier.trim(),
      pressure_bar: Math.max(0, Math.min(FULL_BAR, Number(pressure) || 0)),
      vehicle_id: location === "vehicle" ? Number(vehicleId) : null,
      notes: notes || null,
    };
    try {
      if (editing) await updateCylinder(editing.id, payload);
      else await createCylinder(payload);
      toast.success("تم الحفظ");
      onSaved();
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "تعديل أسطوانة" : "إضافة أسطوانة"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        <TextField label="المعرّف (مثال: #1)" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        <TextField label="الضغط الحالي (بار) — الكامل 300" type="number" min={0} max={FULL_BAR} value={pressure} onChange={(e) => setPressure(e.target.value)} />
        <SelectField
          label="المكان"
          value={location}
          onChange={(e) => setLocation(e.target.value as "warehouse" | "vehicle")}
          options={[
            { value: "warehouse", label: "المستودع" },
            { value: "vehicle", label: "في مركبة" },
          ]}
        />
        {location === "vehicle" ? (
          <SelectField
            label="المركبة"
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            placeholder="اختر المركبة..."
            options={vehicles.map((v) => ({ value: v.id, label: `${v.plate_number} — ${v.type}` }))}
          />
        ) : null}
        <TextField label="ملاحظات (اختياري)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Modal>
  );
}
