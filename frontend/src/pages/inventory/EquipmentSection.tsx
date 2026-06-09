import { Pencil, Plus, Recycle, Trash2, Warehouse } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  createEquipment,
  deleteEquipment,
  listCatalog,
  listEquipment,
  updateEquipment,
} from "../../api/inventory";
import type { EquipmentInput } from "../../api/inventory";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { SelectField } from "../../components/SelectField";
import { StatCard } from "../../components/StatCard";
import { TextField } from "../../components/TextField";
import type { CatalogItem, InventoryEquipment, InventoryLocation } from "../../types/inventory";
import { INVENTORY_CONDITIONS, invConditionTone } from "./_shared";

interface Props {
  location: InventoryLocation;
}

export function EquipmentSection({ location }: Props) {
  const isScrap = location === "رجيع";
  const [rows, setRows] = useState<InventoryEquipment[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryEquipment | null>(null);
  const [deleting, setDeleting] = useState<InventoryEquipment | null>(null);

  function reload() {
    return listEquipment({ location })
      .then((r) => setRows(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      listEquipment({ location }).then((r) => setRows(r.items)),
      listCatalog({ category: "معدة", active_only: true }).then((r) => setCatalog(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const totalQty = useMemo(() => rows.reduce((s, r) => s + r.quantity, 0), [rows]);
  const needCheck = useMemo(() => rows.filter((r) => r.condition !== "جاهزة").length, [rows]);

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isScrap ? "الرجيع" : "المستودع"}
        subtitle={
          isScrap
            ? "معدات تالفة غير قابلة للاستخدام، بانتظار النقل خارج المركز"
            : "معدات المركز — الكمية والحالة"
        }
        icon={isScrap ? Recycle : Warehouse}
        iconTone={isScrap ? "amber" : "brand"}
        backLink={{ to: "/inventory", label: "المخزون" }}
        actions={
          <Button onClick={() => { setEditing(null); setModalOpen(true); }}>
            <Plus size={16} /> إضافة صنف
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="عدد الأصناف" value={rows.length} icon={isScrap ? Recycle : Warehouse} tone={isScrap ? "warning" : "brand"} />
        <StatCard label="إجمالي الكمية" value={totalQty} icon={Plus} tone="info" />
        <StatCard label={isScrap ? "تالفة" : "تحتاج فحص/معطّلة"} value={needCheck} icon={Trash2} tone={needCheck > 0 ? "danger" : "neutral"} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="لا توجد معدات"
          description="أضف أصنافاً من القاعدة الموحّدة"
          icon={isScrap ? Recycle : Warehouse}
          action={<Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> إضافة صنف</Button>}
        />
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
          <div className={`absolute inset-x-0 top-0 h-[3px] ${isScrap ? "bg-amber-500" : "bg-brand-600"}`} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-right text-sm">
              <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                <tr>
                  <th className="px-4 py-3 text-xs font-bold">الصنف</th>
                  <th className="px-4 py-3 text-xs font-bold">الكمية</th>
                  <th className="px-4 py-3 text-xs font-bold">الحالة</th>
                  <th className="px-4 py-3 text-xs font-bold">{isScrap ? "سبب التلف" : "ملاحظات"}</th>
                  <th className="px-4 py-3 text-xs font-bold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {rows.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-brand-50">
                    <td className="px-4 py-3 font-bold text-surface-900">
                      {r.item_name}
                      {r.unit ? <span className="ms-1 text-[11px] font-medium text-surface-500">/ {r.unit}</span> : null}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-surface-900">{r.quantity}</td>
                    <td className="px-4 py-3"><Badge tone={invConditionTone(r.condition)}>{r.condition}</Badge></td>
                    <td className="px-4 py-3 text-surface-500">{isScrap ? r.scrap_reason || "—" : r.notes || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" aria-label="تعديل" onClick={() => { setEditing(r); setModalOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                        <button type="button" aria-label="حذف" onClick={() => setDeleting(r)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen ? (
        <EquipmentModal
          location={location}
          catalog={catalog}
          editing={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => { setModalOpen(false); reload(); }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف الصنف"
        message={`هل تريد حذف "${deleting?.item_name}" من ${isScrap ? "الرجيع" : "المستودع"}؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteEquipment(deleting.id);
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

function EquipmentModal({
  location,
  catalog,
  editing,
  onClose,
  onSaved,
}: {
  location: InventoryLocation;
  catalog: CatalogItem[];
  editing: InventoryEquipment | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isScrap = location === "رجيع";
  const [catalogId, setCatalogId] = useState<string>(editing ? String(editing.catalog_item_id) : "");
  const [quantity, setQuantity] = useState<string>(editing ? String(editing.quantity) : "1");
  const [condition, setCondition] = useState<string>(editing?.condition ?? (isScrap ? "معطّلة" : "جاهزة"));
  const [scrapReason, setScrapReason] = useState<string>(editing?.scrap_reason ?? "");
  const [notes, setNotes] = useState<string>(editing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!editing && !catalogId) {
      toast.error("اختر الصنف من القاعدة");
      return;
    }
    setSaving(true);
    const payload: Partial<EquipmentInput> = {
      location,
      quantity: Number(quantity) || 0,
      condition: condition as EquipmentInput["condition"],
      scrap_reason: isScrap ? scrapReason || null : null,
      notes: notes || null,
    };
    try {
      if (editing) {
        await updateEquipment(editing.id, payload);
      } else {
        await createEquipment({ ...(payload as EquipmentInput), catalog_item_id: Number(catalogId) });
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
      title={editing ? "تعديل صنف" : `إضافة صنف إلى ${isScrap ? "الرجيع" : "المستودع"}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button onClick={save} loading={saving}>حفظ</Button>
        </>
      }
    >
      <div className="space-y-4">
        {editing ? (
          <div className="rounded-xl bg-surface-50 px-3 py-2 text-sm font-bold text-surface-900">
            {editing.item_name}
          </div>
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
        <SelectField
          label="الحالة"
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          options={INVENTORY_CONDITIONS.map((c) => ({ value: c, label: c }))}
        />
        {isScrap ? (
          <TextField label="سبب التلف (اختياري)" value={scrapReason} onChange={(e) => setScrapReason(e.target.value)} />
        ) : (
          <TextField label="ملاحظات (اختياري)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        )}
      </div>
    </Modal>
  );
}
