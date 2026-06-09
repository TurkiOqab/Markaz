import { AlertTriangle, Droplets, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  createConsumable,
  deleteConsumable,
  listCatalog,
  listConsumables,
  updateConsumable,
} from "../../api/inventory";
import type { ConsumableInput } from "../../api/inventory";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { ProgressBar } from "../../components/ProgressBar";
import { SelectField } from "../../components/SelectField";
import { StatCard } from "../../components/StatCard";
import { TextField } from "../../components/TextField";
import type { CatalogItem, Consumable } from "../../types/inventory";

function barPercent(c: Consumable): number {
  const ref = Math.max(c.min_threshold * 2, c.quantity, 1);
  return (c.quantity / ref) * 100;
}

export function ConsumablesPage() {
  const [rows, setRows] = useState<Consumable[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Consumable | null>(null);
  const [deleting, setDeleting] = useState<Consumable | null>(null);

  function reload() {
    return listConsumables()
      .then((r) => setRows(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      listConsumables().then((r) => setRows(r.items)),
      listCatalog({ category: "مادة استهلاكية", active_only: true }).then((r) => setCatalog(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const lowCount = useMemo(() => rows.filter((r) => r.quantity < r.min_threshold).length, [rows]);

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="المواد الاستهلاكية"
        subtitle="تُتتبّع بالكمية والحد الأدنى — تنبيه عند نقص المخزون"
        icon={Droplets}
        iconTone="brand"
        backLink={{ to: "/inventory", label: "المخزون" }}
        actions={<Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> إضافة مادة</Button>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="عدد المواد" value={rows.length} icon={Droplets} tone="brand" />
        <StatCard label="تحت الحد الأدنى" value={lowCount} icon={AlertTriangle} tone={lowCount > 0 ? "danger" : "neutral"} sublabel={lowCount > 0 ? "اطلب توريد" : "كل شيء على ما يرام"} />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="لا توجد مواد" description="أضف مواداً من القاعدة الموحّدة" icon={Droplets} action={<Button onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={16} /> إضافة مادة</Button>} />
      ) : (
        <div className="space-y-3">
          {rows.map((c) => {
            const low = c.quantity < c.min_threshold;
            return (
              <div key={c.id} className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
                <div className={`absolute inset-x-0 top-0 h-[3px] ${low ? "bg-red-500" : "bg-brand-500"}`} />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold text-surface-900">{c.item_name}</span>
                    {low ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold text-red-700 ring-1 ring-inset ring-red-200">
                        <AlertTriangle size={11} /> اطلب توريد
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="تعديل" onClick={() => { setEditing(c); setModalOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                    <button type="button" aria-label="حذف" onClick={() => setDeleting(c)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-4">
                  <div className="flex-1"><ProgressBar percent={barPercent(c)} tone={low ? "danger" : "success"} /></div>
                  <div className="shrink-0 text-sm font-bold tabular-nums text-surface-900">
                    باقي {c.quantity} {c.unit}
                    <span className="ms-2 text-xs font-medium text-surface-500">حد أدنى {c.min_threshold}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <ConsumableModal catalog={catalog} editing={editing} onClose={() => setModalOpen(false)} onSaved={() => { setModalOpen(false); reload(); }} />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف المادة"
        message={`هل تريد حذف "${deleting?.item_name}"؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteConsumable(deleting.id);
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

function ConsumableModal({
  catalog,
  editing,
  onClose,
  onSaved,
}: {
  catalog: CatalogItem[];
  editing: Consumable | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [catalogId, setCatalogId] = useState(editing ? String(editing.catalog_item_id) : "");
  const [quantity, setQuantity] = useState(editing ? String(editing.quantity) : "0");
  const [minThreshold, setMinThreshold] = useState(editing ? String(editing.min_threshold) : "0");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!editing && !catalogId) {
      toast.error("اختر المادة من القاعدة");
      return;
    }
    setSaving(true);
    const payload: Partial<ConsumableInput> = {
      quantity: Number(quantity) || 0,
      min_threshold: Number(minThreshold) || 0,
    };
    try {
      if (editing) await updateConsumable(editing.id, payload);
      else await createConsumable({ ...(payload as ConsumableInput), catalog_item_id: Number(catalogId) });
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
      title={editing ? "تعديل مادة" : "إضافة مادة استهلاكية"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        {editing ? (
          <div className="rounded-xl bg-surface-50 px-3 py-2 text-sm font-bold text-surface-900">{editing.item_name}</div>
        ) : (
          <SelectField
            label="المادة (من القاعدة الموحّدة)"
            value={catalogId}
            onChange={(e) => setCatalogId(e.target.value)}
            placeholder="اختر مادة..."
            options={catalog.map((c) => ({ value: c.id, label: `${c.name} (${c.unit})` }))}
          />
        )}
        <TextField label="الكمية الحالية" type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <TextField label="الحد الأدنى" type="number" min={0} value={minThreshold} onChange={(e) => setMinThreshold(e.target.value)} />
      </div>
    </Modal>
  );
}
