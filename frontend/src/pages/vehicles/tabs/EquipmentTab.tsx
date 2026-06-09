import { Box, Info, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import { listCatalog } from "../../../api/inventory";
import {
  createVehicleEquipment,
  deleteVehicleEquipment,
  listVehicleEquipment,
  updateVehicleEquipment,
} from "../../../api/vehicles";
import type { VehicleEquipmentInput } from "../../../api/vehicles";
import { Loader } from "../../../components/Loader";
import { EQUIPMENT_CONDITIONS } from "../../../constants/enums";
import type { CatalogItem } from "../../../types/inventory";
import type { EquipmentCondition, VehicleOnboardEquipment } from "../../../types/models";
import { VehField, VehicleModalShell, vehInputCls } from "../_modal";

// Condition radio tone (visual only — actual value comes from EQUIPMENT_CONDITIONS).
const CONDITION_RADIOS: Array<{
  value: EquipmentCondition;
  tone: "ready" | "broken" | "maint";
}> = [
  { value: "ممتاز", tone: "ready" },
  { value: "جيد", tone: "ready" },
  { value: "متوسط", tone: "broken" },
  { value: "تالف", tone: "maint" },
];

function conditionTone(c: string): { text: string; dot: string } {
  if (c === "ممتاز" || c === "جيد") return { text: "text-brand-700", dot: "bg-brand-400" };
  if (c === "متوسط") return { text: "text-amber-500", dot: "bg-amber-500" };
  return { text: "text-red-500", dot: "bg-red-500" };
}

export function EquipmentTab({ vehicleId }: { vehicleId: number }) {
  const [items, setItems] = useState<VehicleOnboardEquipment[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<VehicleOnboardEquipment | null>(null);
  const [creating, setCreating] = useState(false);

  async function reload() {
    setLoading(true);
    try {
      const [eqRes, catRes] = await Promise.all([
        listVehicleEquipment(vehicleId),
        // Only "معدة" items belong on vehicles.
        listCatalog({ category: "معدة", active_only: true }),
      ]);
      setItems(eqRes.items);
      setCatalog(catRes.items);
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

  async function handleDelete(id: number) {
    if (!window.confirm("هل تريد حذف هذا التجهيز؟")) return;
    try {
      await deleteVehicleEquipment(vehicleId, id);
      toast.success("تم الحذف");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }

  if (loading) return <Loader />;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
          المعدات والعهدة على المركبة
        </h4>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={13} /> إضافة تجهيز
        </button>
      </div>

      {/* Cards grid */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-10 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-500">
            <Box size={20} />
          </div>
          <h3 className="text-sm font-bold text-surface-900">لا توجد تجهيزات على المركبة</h3>
          <p className="mt-1 text-xs text-surface-500">
            اضغط «إضافة تجهيز» لاختيار معدّة من المخزون.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((eq) => {
            const tone = conditionTone(eq.condition);
            return (
              <article
                key={eq.id}
                className="flex items-center gap-3 rounded-xl border border-surface-300 bg-[#FAFCFB] px-3.5 py-3"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-brand-50 text-brand-500">
                  <Box size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold text-surface-900">
                    {eq.item_name}
                  </div>
                  <div className={`mt-0.5 inline-flex items-center gap-1.5 text-[11px] ${tone.text}`}>
                    <span className={`h-[6px] w-[6px] rounded-full ${tone.dot}`} />
                    {eq.condition}
                    {eq.catalog_item_id ? (
                      <span className="ms-1 rounded-full bg-brand-50 px-1.5 py-px text-[9.5px] font-bold text-brand-700">
                        كتالوج
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="font-display font-bold tabular-nums text-[15px] text-surface-700">
                  {eq.quantity}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing(eq)}
                    className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
                    title="تعديل"
                    aria-label="تعديل"
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(eq.id)}
                    className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
                    title="حذف"
                    aria-label="حذف"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {creating ? (
        <EquipmentFormModal
          title="إضافة تجهيز"
          catalog={catalog}
          mode="create"
          onClose={() => setCreating(false)}
          onSubmit={async (payload) => {
            await createVehicleEquipment(vehicleId, payload);
            toast.success("تمت الإضافة");
            setCreating(false);
            reload();
          }}
        />
      ) : null}

      {editing ? (
        <EquipmentFormModal
          title="تعديل التجهيز"
          catalog={catalog}
          mode="edit"
          initial={{
            catalog_item_id: editing.catalog_item_id,
            item_name: editing.item_name,
            quantity: editing.quantity,
            condition: editing.condition,
          }}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            await updateVehicleEquipment(vehicleId, editing.id, payload);
            toast.success("تم التحديث");
            setEditing(null);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Add / Edit modal — picks the item from the catalog dropdown
// ─────────────────────────────────────────────────────────────

interface EqFormState {
  catalog_item_id: number | null;
  item_name: string;
  quantity: number;
  condition: EquipmentCondition;
}

function EquipmentFormModal({
  title,
  catalog,
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  title: string;
  catalog: CatalogItem[];
  mode: "create" | "edit";
  initial?: EqFormState;
  onClose: () => void;
  onSubmit: (payload: VehicleEquipmentInput) => Promise<void>;
}) {
  const [form, setForm] = useState<EqFormState>(
    initial ?? { catalog_item_id: null, item_name: "", quantity: 1, condition: "جيد" },
  );
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Filter catalog by search query (Arabic-friendly substring).
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return catalog;
    return catalog.filter((c) => c.name.toLowerCase().includes(needle));
  }, [catalog, search]);

  const chosen = catalog.find((c) => c.id === form.catalog_item_id);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.catalog_item_id) {
      toast.error("اختر التجهيز من قاعدة المعدات");
      return;
    }
    if (!form.quantity || form.quantity < 1) {
      toast.error("الكمية يجب أن تكون أكبر من صفر");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        catalog_item_id: form.catalog_item_id,
        quantity: form.quantity,
        condition: form.condition,
      });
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
      subtitle={<>اختر معدّة من قاعدة المعدات في المخزون</>}
      iconTone="brand"
      icon={<Box size={18} />}
      footer={
        <form
          id="veq-form"
          onSubmit={handleSubmit}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-surface-500">
            <Info size={13} className="text-surface-500" />
            تظهر المعدات المصنّفة «معدة» في الكتالوج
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
              {submitting ? "جارٍ الحفظ…" : "حفظ"}
            </button>
          </div>
        </form>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Catalog selector */}
        <section>
          <h5 className="vf-section-title">المعدّة</h5>
          {mode === "edit" && chosen == null && initial ? (
            <p className="mb-2 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-700">
              هذا السجل غير مرتبط بالكتالوج (سجل قديم). اختر معدّة من الكتالوج لتحديثه أو احفظ
              الكمية/الحالة فقط.
            </p>
          ) : null}

          <VehField label="اختر التجهيز من الكتالوج" required>
            <div className="flex flex-col gap-2">
              {/* Search box above the dropdown */}
              <div className="flex h-10 items-center gap-2 rounded-lg border border-surface-300 bg-white px-3">
                <Search size={14} className="text-surface-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم المعدّة…"
                  className="w-full border-0 bg-transparent text-sm text-surface-900 placeholder:text-surface-500/70 focus:outline-none"
                />
                {catalog.length > 0 ? (
                  <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[10.5px] font-semibold text-surface-700">
                    {filtered.length}/{catalog.length}
                  </span>
                ) : null}
              </div>

              {/* Native select for accessibility + fallback (size>1 = listbox) */}
              <select
                value={form.catalog_item_id ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    catalog_item_id: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                size={Math.min(8, Math.max(4, filtered.length))}
                className={`${vehInputCls} py-1.5 text-[13px]`}
              >
                {filtered.length === 0 ? (
                  <option value="" disabled>
                    لا توجد نتائج — أضِف معدّة في صفحة المخزون أولاً
                  </option>
                ) : (
                  filtered.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.unit}
                    </option>
                  ))
                )}
              </select>

              {chosen ? (
                <div className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-[12px] text-brand-700">
                  المختار: <b className="font-bold">{chosen.name}</b> · الوحدة:{" "}
                  <span className="font-mono">{chosen.unit}</span>
                </div>
              ) : null}
            </div>
          </VehField>
        </section>

        {/* Quantity + Condition */}
        <section>
          <h5 className="vf-section-title">الكمية والحالة</h5>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <VehField label="الكمية" required>
              <input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) =>
                  setForm((f) => ({ ...f, quantity: Math.max(1, Number(e.target.value) || 1) }))
                }
                className={`${vehInputCls} font-mono`}
              />
            </VehField>
            <VehField label="الحالة">
              <div className="veh-status-radios">
                {CONDITION_RADIOS.map((r) => (
                  <label
                    key={r.value}
                    className={`veh-status-radio tone-${r.tone} ${
                      form.condition === r.value ? "on" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="eq-condition"
                      value={r.value}
                      checked={form.condition === r.value}
                      onChange={() => setForm((f) => ({ ...f, condition: r.value }))}
                      className="absolute opacity-0 pointer-events-none"
                    />
                    <span className="d" />
                    {r.value}
                  </label>
                ))}
              </div>
            </VehField>
          </div>
          {/* All four conditions don't fit nicely in 3 visual radios — show all 4 in EQUIPMENT_CONDITIONS order  */}
          {EQUIPMENT_CONDITIONS.length !== CONDITION_RADIOS.length ? null : null}
        </section>
      </form>
    </VehicleModalShell>
  );
}
