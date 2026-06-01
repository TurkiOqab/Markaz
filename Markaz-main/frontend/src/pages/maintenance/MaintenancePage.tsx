import {
  Building2,
  CheckCircle2,
  Clock,
  Package,
  Pencil,
  Plus,
  Send,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listEquipment } from "../../api/inventory";
import {
  createMaintenance,
  deleteMaintenance,
  fetchMaintenanceSummary,
  listMaintenance,
  updateMaintenance,
} from "../../api/maintenance";
import type { MaintenanceCreateInput } from "../../api/maintenance";
import { listVehicles } from "../../api/vehicles";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import type { InventoryEquipment } from "../../types/inventory";
import type {
  BreakdownState,
  MaintenanceRecord,
  MaintenanceSummary,
  MaintenanceTarget,
  RepairLocation,
} from "../../types/maintenance";
import type { VehicleSummary } from "../../types/models";

const TABS: { key: MaintenanceTarget; label: string; icon: ComponentType<{ size?: number }> }[] = [
  { key: "vehicle", label: "الآليات", icon: Truck },
  { key: "equipment", label: "المعدات", icon: Package },
  { key: "building", label: "المبنى", icon: Building2 },
];

const STATES: BreakdownState[] = ["عطلانة بالمقر", "في الصيانة"];
const LOCATIONS: RepairLocation[] = ["داخلي", "خارجي"];
const today = () => new Date().toISOString().slice(0, 10);

function stateTone(s: BreakdownState): "warning" | "danger" | "success" {
  if (s === "عطلانة بالمقر") return "warning";
  if (s === "في الصيانة") return "danger";
  return "success";
}
const locationLabel = (l: RepairLocation) => (l === "داخلي" ? "داخل المركز" : "ورشة خارجية");

export function MaintenancePage() {
  const [tab, setTab] = useState<MaintenanceTarget>("vehicle");
  const [summary, setSummary] = useState<MaintenanceSummary | null>(null);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [equipment, setEquipment] = useState<InventoryEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [deleting, setDeleting] = useState<MaintenanceRecord | null>(null);

  function refreshSummary() {
    return fetchMaintenanceSummary().then(setSummary).catch(() => undefined);
  }
  function loadTab(t: MaintenanceTarget) {
    return listMaintenance({ target_type: t })
      .then((r) => setRecords(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      refreshSummary(),
      loadTab(tab),
      listVehicles({ page_size: 200 }).then((r) => setVehicles(r.items)),
      listEquipment().then((r) => setEquipment(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) void loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function reloadAll() {
    void refreshSummary();
    void loadTab(tab);
  }

  async function quickStatus(rec: MaintenanceRecord, status: BreakdownState) {
    try {
      await updateMaintenance(rec.id, { status });
      toast.success("تم تحديث الحالة");
      reloadAll();
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحديث");
    }
  }

  const tabCount = (t: MaintenanceTarget) => summary?.by_type[t]?.total ?? 0;

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الصيانة"
        subtitle="الصيانة الطارئة للآليات والمعدات والمبنى"
        icon={Wrench}
        iconTone="brand"
        actions={
          <Button onClick={() => { setEditing(null); setRegisterOpen(true); }}>
            <Plus size={16} /> تسجيل صيانة
          </Button>
        }
      />

      {/* Summary bar */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700">
          <Wrench size={16} /> في الصيانة: <span className="tabular-nums">{summary?.in_repair ?? 0}</span>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700">
          <Clock size={16} /> عطلانة بالمقر: <span className="tabular-nums">{summary?.broken_hq ?? 0}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-surface-300 bg-white p-1 shadow-soft-green">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
              tab === t.key
                ? "bg-brand-700 text-white"
                : "text-surface-500 hover:bg-brand-50"
            }`}
          >
            <t.icon size={16} /> {t.label}
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                tab === t.key ? "bg-white/20 text-white" : "bg-surface-100 text-surface-500"
              }`}
            >
              {tabCount(t.key)}
            </span>
          </button>
        ))}
      </div>

      {/* Records */}
      {records.length === 0 ? (
        <EmptyState
          title="لا توجد صيانة نشطة"
          description="لا توجد أعطال مسجّلة في هذا القسم"
          icon={Wrench}
          action={<Button onClick={() => { setEditing(null); setRegisterOpen(true); }}><Plus size={16} /> تسجيل صيانة</Button>}
        />
      ) : (
        <div className="space-y-3">
          {records.map((r) => {
            // The building is excluded from the عطلانة بالمقر / في الصيانة states → neutral "قيد الإصلاح".
            const isBuilding = r.target_type === "building";
            const tone = isBuilding ? "info" : stateTone(r.status);
            const label = isBuilding ? "قيد الإصلاح" : r.status;
            const dotColor = tone === "danger" ? "bg-red-500" : tone === "warning" ? "bg-amber-500" : "bg-blue-500";
            return (
              <div key={r.id} className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
                <div className={`absolute inset-x-0 top-0 h-[3px] ${dotColor}`} />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                      <span className="text-base font-extrabold text-surface-900">{r.item_label}</span>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                    <p className="mt-1.5 text-sm text-surface-600">
                      العطل: <b className="text-surface-900">{r.fault_type}</b>
                      {/* المكان يظهر فقط لحالة "عطلانة بالمقر" — يُلغى عند "في الصيانة". */}
                      {r.status === "عطلانة بالمقر" ? (
                        <>
                          <span className="mx-2 text-surface-300">|</span>
                          المكان: <b className="text-surface-900">{locationLabel(r.location)}</b>
                        </>
                      ) : null}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-bold text-surface-500">
                      <Clock size={12} /> منذ {r.days_since} {r.days_since === 1 ? "يوم" : "أيام"}
                      <span className="mx-1 text-surface-300">·</span>
                      دخول: {r.entered_at}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {r.status === "عطلانة بالمقر" ? (
                      <Button variant="secondary" onClick={() => quickStatus(r, "في الصيانة")}>
                        <Send size={15} /> إرسال للصيانة
                      </Button>
                    ) : (
                      <Button variant="secondary" onClick={() => quickStatus(r, "جاهزة")}>
                        <CheckCircle2 size={15} /> جاهزة
                      </Button>
                    )}
                    <button type="button" aria-label="تحديث" onClick={() => { setEditing(r); setRegisterOpen(true); }} className="rounded-lg p-2 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                    <button type="button" aria-label="حذف" onClick={() => setDeleting(r)} className="rounded-lg p-2 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {registerOpen ? (
        <MaintenanceModal
          editing={editing}
          defaultTarget={tab}
          vehicles={vehicles}
          equipment={equipment}
          onClose={() => setRegisterOpen(false)}
          onSaved={() => { setRegisterOpen(false); reloadAll(); }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف سجل الصيانة"
        message={`هل تريد حذف سجل صيانة "${deleting?.item_label}"؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteMaintenance(deleting.id);
            toast.success("تم الحذف");
            setDeleting(null);
            reloadAll();
          } catch (e) {
            toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحذف");
          }
        }}
      />
    </div>
  );
}

function MaintenanceModal({
  editing,
  defaultTarget,
  vehicles,
  equipment,
  onClose,
  onSaved,
}: {
  editing: MaintenanceRecord | null;
  defaultTarget: MaintenanceTarget;
  vehicles: VehicleSummary[];
  equipment: InventoryEquipment[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [target, setTarget] = useState<MaintenanceTarget>(editing?.target_type ?? defaultTarget);
  const [vehicleId, setVehicleId] = useState(editing?.vehicle_id ? String(editing.vehicle_id) : "");
  const [equipmentId, setEquipmentId] = useState(editing?.equipment_id ? String(editing.equipment_id) : "");
  const [itemLabel, setItemLabel] = useState(editing?.target_type === "building" ? editing.item_label : "");
  const [faultType, setFaultType] = useState(editing?.fault_type ?? "");
  const [statusVal, setStatusVal] = useState<BreakdownState>(editing?.status ?? "عطلانة بالمقر");
  const [location, setLocation] = useState<RepairLocation>(editing?.location ?? "داخلي");
  const [enteredAt, setEnteredAt] = useState(editing?.entered_at ?? today());
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const isEdit = editing !== null;
  // On create, only the broken states; on edit, also allow "جاهزة" to resolve.
  const statusOptions: BreakdownState[] = isEdit ? [...STATES, "جاهزة"] : STATES;

  async function save() {
    if (!faultType.trim()) {
      toast.error("أدخل نوع العطل");
      return;
    }
    if (!isEdit) {
      if (target === "vehicle" && !vehicleId) return toast.error("اختر الآلية");
      if (target === "equipment" && !equipmentId) return toast.error("اختر المعدة");
      if (target === "building" && !itemLabel.trim()) return toast.error("أدخل اسم العنصر");
    }
    // Building is excluded from the عطلانة بالمقر / في الصيانة choice → always في الصيانة.
    const effectiveStatus: BreakdownState = target === "building" ? "في الصيانة" : statusVal;
    setSaving(true);
    try {
      if (isEdit) {
        await updateMaintenance(editing.id, {
          fault_type: faultType.trim(),
          status: effectiveStatus,
          location,
          entered_at: enteredAt,
          item_label: target === "building" ? itemLabel.trim() : undefined,
          notes: notes || null,
        });
      } else {
        const input: MaintenanceCreateInput = {
          target_type: target,
          fault_type: faultType.trim(),
          status: effectiveStatus,
          location,
          entered_at: enteredAt,
          notes: notes || null,
        };
        if (target === "vehicle") input.vehicle_id = Number(vehicleId);
        else if (target === "equipment") input.equipment_id = Number(equipmentId);
        else input.item_label = itemLabel.trim();
        await createMaintenance(input);
      }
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
      title={isEdit ? "تحديث الصيانة" : "تسجيل صيانة جديدة"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        {isEdit ? (
          <div className="rounded-xl bg-surface-50 px-3 py-2 text-sm font-bold text-surface-900">{editing.item_label}</div>
        ) : (
          <>
            <SelectField
              label="النوع"
              value={target}
              onChange={(e) => setTarget(e.target.value as MaintenanceTarget)}
              options={[
                { value: "vehicle", label: "آلية" },
                { value: "equipment", label: "معدة" },
                { value: "building", label: "مبنى" },
              ]}
            />
            {target === "vehicle" ? (
              <SelectField
                label="الآلية"
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                placeholder="اختر الآلية..."
                options={vehicles.map((v) => ({ value: v.id, label: `${v.plate_number} — ${v.type}` }))}
              />
            ) : target === "equipment" ? (
              <SelectField
                label="المعدة"
                value={equipmentId}
                onChange={(e) => setEquipmentId(e.target.value)}
                placeholder="اختر المعدة..."
                options={equipment.map((e) => ({ value: e.id, label: `${e.item_name} (${e.location})` }))}
              />
            ) : (
              <TextField label="اسم العنصر" value={itemLabel} onChange={(e) => setItemLabel(e.target.value)} placeholder="مثال: تكييف القاعة" />
            )}
          </>
        )}
        <TextField label="نوع العطل" value={faultType} onChange={(e) => setFaultType(e.target.value)} />
        {/* الحالة للآليات والمعدات فقط (المبنى مستثنى). المكان يظهر فقط لحالة "عطلانة بالمقر". */}
        {target !== "building" ? (
          statusVal === "عطلانة بالمقر" ? (
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="الحالة" value={statusVal} onChange={(e) => setStatusVal(e.target.value as BreakdownState)} options={statusOptions.map((s) => ({ value: s, label: s }))} />
              <SelectField label="المكان" value={location} onChange={(e) => setLocation(e.target.value as RepairLocation)} options={LOCATIONS.map((l) => ({ value: l, label: l === "داخلي" ? "داخل المركز" : "ورشة خارجية" }))} />
            </div>
          ) : (
            <SelectField label="الحالة" value={statusVal} onChange={(e) => setStatusVal(e.target.value as BreakdownState)} options={statusOptions.map((s) => ({ value: s, label: s }))} />
          )
        ) : null}
        <TextField label="تاريخ الدخول (للعدّاد)" type="date" value={enteredAt} onChange={(e) => setEnteredAt(e.target.value)} />
        <TextField label="ملاحظات (اختياري)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Modal>
  );
}
