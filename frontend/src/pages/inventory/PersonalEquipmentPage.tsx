import { HardHat, Pencil, Plus, Trash2, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listEmployees } from "../../api/employees";
import {
  addPersonalGear,
  deletePersonalGear,
  fetchPersonal,
  listCatalog,
  updatePersonalGear,
} from "../../api/inventory";
import { Badge, conditionTone } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import type { EmployeeSummary } from "../../types/models";
import type { CatalogItem, PersonalGroup, PersonalHolder } from "../../types/inventory";

const CONDITIONS = ["ممتاز", "جيد", "متوسط", "تالف"];
const today = () => new Date().toISOString().slice(0, 10);

export function PersonalEquipmentPage() {
  const [groups, setGroups] = useState<PersonalGroup[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<PersonalHolder | null>(null);
  const [deleting, setDeleting] = useState<PersonalHolder | null>(null);

  function reload() {
    return fetchPersonal()
      .then((r) => setGroups(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر التحميل"));
  }

  useEffect(() => {
    Promise.all([
      fetchPersonal().then((r) => {
        setGroups(r.items);
        if (r.items.length) setSelectedKey(r.items[0].key);
      }),
      listCatalog({ category: "معدة شخصية", active_only: true }).then((r) => setCatalog(r.items)),
      listEmployees({ page_size: 200 }).then((r) => setEmployees(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const selected = useMemo(
    () => groups.find((g) => g.key === selectedKey) ?? null,
    [groups, selectedKey],
  );

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="المعدات الشخصية"
        subtitle="حسب النوع — والكمية الموزّعة على الأفراد"
        icon={HardHat}
        iconTone="slate"
        backLink={{ to: "/inventory", label: "المخزون" }}
        actions={<Button onClick={() => { setEditing(null); setAddOpen(true); }}><Plus size={16} /> صرف معدة لفرد</Button>}
      />

      {groups.length === 0 ? (
        <EmptyState
          title="لا توجد معدات شخصية"
          description="اصرف معدات من القاعدة الموحّدة للأفراد"
          icon={HardHat}
          action={<Button onClick={() => { setEditing(null); setAddOpen(true); }}><Plus size={16} /> صرف معدة لفرد</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Types list */}
          <div className="space-y-2 lg:col-span-1">
            {groups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setSelectedKey(g.key)}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-right transition-all ${
                  g.key === selectedKey
                    ? "border-brand-300 bg-brand-50 shadow-soft-green"
                    : "border-surface-300 bg-white hover:bg-brand-50"
                }`}
              >
                <span className="flex items-center gap-2 font-bold text-surface-900">
                  <HardHat size={16} className="text-surface-500" /> {g.item_name}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-sm font-black tabular-nums text-brand-700 ring-1 ring-inset ring-brand-200">
                  {g.total_quantity}
                </span>
              </button>
            ))}
          </div>

          {/* Holders of the selected type */}
          <div className="lg:col-span-2">
            {selected ? (
              <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
                <div className="absolute inset-x-0 top-0 h-[3px] bg-surface-400" />
                <div className="flex items-center justify-between border-b border-surface-200 px-5 py-4">
                  <span className="text-lg font-extrabold text-surface-900">{selected.item_name}</span>
                  <span className="text-sm text-surface-500">الكمية الكلية: <b className="text-surface-900">{selected.total_quantity}</b></span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-right text-sm">
                    <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                      <tr>
                        <th className="px-5 py-3 text-xs font-bold">الفرد</th>
                        <th className="px-5 py-3 text-xs font-bold">الحالة</th>
                        <th className="px-5 py-3 text-xs font-bold">المقاس</th>
                        <th className="px-5 py-3 text-xs font-bold"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {selected.holders.map((h) => (
                        <tr key={h.equipment_id} className="transition-colors hover:bg-brand-50">
                          <td className="px-5 py-3 font-bold text-surface-900">
                            <span className="flex items-center gap-2"><User size={14} className="text-surface-400" /> {h.employee_name}</span>
                          </td>
                          <td className="px-5 py-3"><Badge tone={conditionTone(h.condition)}>{h.condition}</Badge></td>
                          <td className="px-5 py-3 text-surface-500">{h.size || "—"}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button type="button" aria-label="تعديل" onClick={() => { setEditing(h); setAddOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                              <button type="button" aria-label="حذف" onClick={() => setDeleting(h)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {addOpen ? (
        <PersonalModal
          catalog={catalog}
          employees={employees}
          editing={editing}
          onClose={() => setAddOpen(false)}
          onSaved={() => { setAddOpen(false); reload(); }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف المعدة الشخصية"
        message={`هل تريد سحب "${selected?.item_name}" من ${deleting?.employee_name}؟`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deletePersonalGear(deleting.employee_id, deleting.equipment_id);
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

function PersonalModal({
  catalog,
  employees,
  editing,
  onClose,
  onSaved,
}: {
  catalog: CatalogItem[];
  employees: EmployeeSummary[];
  editing: PersonalHolder | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [employeeId, setEmployeeId] = useState(editing ? String(editing.employee_id) : "");
  const [catalogId, setCatalogId] = useState("");
  const [size, setSize] = useState(editing?.size ?? "");
  const [condition, setCondition] = useState(editing?.condition ?? "ممتاز");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!editing && (!employeeId || !catalogId)) {
      toast.error("اختر الفرد والصنف");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updatePersonalGear(editing.employee_id, editing.equipment_id, {
          size: size || null,
          condition,
        });
      } else {
        await addPersonalGear(Number(employeeId), {
          catalog_item_id: Number(catalogId),
          size: size || null,
          condition,
          assigned_date: today(),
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
      title={editing ? "تعديل معدة شخصية" : "صرف معدة لفرد"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        {editing ? (
          <div className="rounded-xl bg-surface-50 px-3 py-2 text-sm font-bold text-surface-900">{editing.employee_name}</div>
        ) : (
          <>
            <SelectField
              label="الفرد"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="اختر الفرد..."
              options={employees.map((e) => ({ value: e.id, label: `${e.name} — ${e.rank}` }))}
            />
            <SelectField
              label="نوع المعدة (من القاعدة الموحّدة)"
              value={catalogId}
              onChange={(e) => setCatalogId(e.target.value)}
              placeholder="اختر النوع..."
              options={catalog.map((c) => ({ value: c.id, label: c.name }))}
            />
          </>
        )}
        <SelectField label="الحالة" value={condition} onChange={(e) => setCondition(e.target.value)} options={CONDITIONS.map((c) => ({ value: c, label: c }))} />
        <TextField label="المقاس (اختياري)" value={size} onChange={(e) => setSize(e.target.value)} />
      </div>
    </Modal>
  );
}
