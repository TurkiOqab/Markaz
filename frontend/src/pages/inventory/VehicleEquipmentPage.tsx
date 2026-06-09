import { Gauge, Pencil, Plus, Trash2, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  addVehicleGear,
  deleteVehicleGear,
  fetchVehicleEquipment,
  listCatalog,
  updateVehicleGear,
} from "../../api/inventory";
import { Badge, conditionTone, vehicleStatusTone } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import type { CatalogItem, VehicleEqGroup, VehicleEqItem } from "../../types/inventory";
import { pressureLabel, pressureTone } from "./_shared";

const CONDITIONS = ["ممتاز", "جيد", "متوسط", "تالف"];

export function VehicleEquipmentPage() {
  const [vehicles, setVehicles] = useState<VehicleEqGroup[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VehicleEqItem | null>(null);
  const [deleting, setDeleting] = useState<VehicleEqItem | null>(null);

  function reload() {
    return fetchVehicleEquipment()
      .then((r) => setVehicles(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      fetchVehicleEquipment().then((r) => {
        setVehicles(r.items);
        if (r.items.length) setSelectedId(r.items[0].id);
      }),
      listCatalog({ category: "معدة", active_only: true }).then((r) => setCatalog(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const selected = useMemo(
    () => vehicles.find((v) => v.id === selectedId) ?? null,
    [vehicles, selectedId],
  );

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="معدات المركبات"
        subtitle="اختر المركبة لعرض معداتها"
        icon={Truck}
        iconTone="blue"
        backLink={{ to: "/inventory", label: "المخزون" }}
      />

      {vehicles.length === 0 ? (
        <EmptyState title="لا توجد مركبات" description="أضف مركبات للمركز أولاً" icon={Truck} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {vehicles.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition-all ${
                  v.id === selectedId
                    ? "border-brand-300 bg-brand-50 text-brand-700 shadow-soft-green"
                    : "border-surface-300 bg-white text-surface-900 hover:bg-brand-50"
                }`}
              >
                <Truck size={16} />
                <span>{v.plate_number}</span>
                <span className="rounded-full bg-surface-100 px-1.5 py-0.5 text-[10px] font-bold text-surface-500">
                  {v.equipment.length}
                </span>
              </button>
            ))}
          </div>

          {selected ? (
            <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-blue-600" />
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-extrabold text-surface-900">{selected.plate_number}</span>
                  <span className="text-sm text-surface-500">{selected.type}</span>
                  <Badge tone={vehicleStatusTone(selected.status)}>{selected.status}</Badge>
                </div>
                <Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> إضافة معدة</Button>
              </div>

              {selected.equipment.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-surface-500">لا توجد معدات في هذه المركبة</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-right text-sm">
                    <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                      <tr>
                        <th className="px-5 py-3 text-xs font-bold">الصنف</th>
                        <th className="px-5 py-3 text-xs font-bold">الكمية</th>
                        <th className="px-5 py-3 text-xs font-bold">الحالة</th>
                        <th className="px-5 py-3 text-xs font-bold"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {selected.equipment.map((e) => (
                        <tr key={e.id} className="transition-colors hover:bg-brand-50">
                          <td className="px-5 py-3 font-bold text-surface-900">
                            {e.item_name}
                            {e.catalog_item_id === null ? (
                              <span className="ms-2 rounded-full bg-surface-100 px-1.5 py-0.5 text-[9px] font-bold text-surface-500">قديم</span>
                            ) : null}
                          </td>
                          <td className="px-5 py-3 tabular-nums text-surface-900">{e.quantity}</td>
                          <td className="px-5 py-3"><Badge tone={conditionTone(e.condition)}>{e.condition}</Badge></td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button type="button" aria-label="تعديل" onClick={() => { setEditing(e); setModalOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                              <button type="button" aria-label="حذف" onClick={() => setDeleting(e)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selected.cylinders.length > 0 ? (
                <div className="border-t border-surface-200 px-5 py-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-surface-900">
                      <Gauge size={15} className="text-brand-600" /> أسطوانات الهواء في المركبة
                    </h3>
                    <Link to="/inventory/cylinders" className="text-xs font-bold text-brand-700 hover:text-brand-800">
                      إدارة الأسطوانات
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selected.cylinders.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-surface-300 bg-surface-50 px-3 py-1.5 text-sm"
                      >
                        <b className="text-surface-900">{c.identifier}</b>
                        <span className="tabular-nums text-surface-500">{c.pressure_bar} بار</span>
                        <Badge tone={pressureTone(c.pressure_bar)}>{pressureLabel(c.pressure_bar)}</Badge>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {modalOpen && selected ? (
        <GearModal
          vehicleId={selected.id}
          catalog={catalog}
          editing={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); reload(); }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف المعدة"
        message={`هل تريد حذف "${deleting?.item_name}" من المركبة؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting || !selected) return;
          try {
            await deleteVehicleGear(selected.id, deleting.id);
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

function GearModal({
  vehicleId,
  catalog,
  editing,
  onClose,
  onSaved,
}: {
  vehicleId: number;
  catalog: CatalogItem[];
  editing: VehicleEqItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [catalogId, setCatalogId] = useState(editing?.catalog_item_id ? String(editing.catalog_item_id) : "");
  const [quantity, setQuantity] = useState(editing ? String(editing.quantity) : "1");
  const [condition, setCondition] = useState(editing?.condition ?? "ممتاز");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!editing && !catalogId) {
      toast.error("اختر الصنف من القاعدة");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateVehicleGear(vehicleId, editing.id, { quantity: Number(quantity) || 0, condition });
      } else {
        await addVehicleGear(vehicleId, {
          catalog_item_id: Number(catalogId),
          quantity: Number(quantity) || 0,
          condition,
        });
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
      title={editing ? "تعديل معدة" : "إضافة معدة للمركبة"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        {editing ? (
          <div className="rounded-xl bg-surface-50 px-3 py-2 text-sm font-bold text-surface-900">{editing.item_name}</div>
        ) : (
          <SelectField
            label="الصنف (من القاعدة الموحّدة)"
            value={catalogId}
            onChange={(e) => setCatalogId(e.target.value)}
            placeholder="اختر صنفاً..."
            options={catalog.map((c) => ({ value: c.id, label: `${c.name} (${c.unit})` }))}
          />
        )}
        <TextField label="الكمية" type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <SelectField label="الحالة" value={condition} onChange={(e) => setCondition(e.target.value)} options={CONDITIONS.map((c) => ({ value: c, label: c }))} />
      </div>
    </Modal>
  );
}
