import { ArrowRight, Database, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { createCatalog, deleteCatalog, listCatalog, updateCatalog } from "../../api/inventory";
import type { CatalogInput } from "../../api/inventory";
import { useAuth } from "../../auth/useAuth";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import type { CatalogItem, ItemCategory } from "../../types/inventory";

const CATEGORIES: ItemCategory[] = ["معدة", "مادة استهلاكية", "معدة شخصية", "أسطوانة هواء"];

export function AdminInventoryPage() {
  const { loading, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<CatalogItem[]>([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [filter, setFilter] = useState<ItemCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);

  async function reload() {
    setLoadingRows(true);
    try {
      const r = await listCatalog();
      setRows(r.items);
    } catch {
      toast.error("تعذّر تحميل الأصناف");
    } finally {
      setLoadingRows(false);
    }
  }

  useEffect(() => {
    if (authenticated && user?.kind === "admin") void reload();
  }, [authenticated, user?.kind]);

  if (loading) return <Loader fullPage />;
  if (!authenticated) return <Navigate to="/login" replace />;
  if (user?.kind !== "admin") return <Navigate to="/welcome" replace />;

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of rows) m[r.category] = (m[r.category] ?? 0) + 1;
    return m;
  }, [rows]);

  const q = search.trim();
  const filtered = rows.filter(
    (r) => (filter === "all" || r.category === filter) && (!q || r.name.includes(q)),
  );

  return (
    <main className="min-h-screen w-full bg-surface-50 px-6 py-8 text-surface-900">
      <header className="mx-auto mb-6 flex max-w-5xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="إنجاز" className="h-11 w-11 rounded-xl object-contain" />
          <div className="text-sm leading-snug">
            <b className="block font-extrabold text-surface-900">مدير النظام</b>
            <span className="text-surface-500">إدارة المخزون — قاعدة الأصناف الموحّدة</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/select")}
            className="flex items-center gap-2 rounded-full border border-surface-300 bg-white px-4 py-2 text-sm text-surface-600 transition-colors hover:border-surface-400 hover:text-surface-900"
          >
            <ArrowRight size={16} /> رجوع
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-full border border-surface-300 bg-white px-4 py-2 text-sm text-surface-600 transition-colors hover:border-surface-400 hover:text-surface-900"
          >
            <LogOut size={16} /> خروج
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          <Database size={18} className="mt-0.5 shrink-0" />
          <p>
            القاعدة الموحّدة المعتمدة لكل المراكز. كل صنف في المخزون يُختار من هنا — لا كتابة حرة —
            لتوحيد المسميات عبر المراكز. الفئة تحدّد كيف يتعامل المخزون مع الصنف.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-surface-300 bg-white p-1">
            {(["all", ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setFilter(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === c
                    ? "bg-brand-700 text-white"
                    : "text-surface-500 hover:bg-brand-50"
                }`}
              >
                {c === "all" ? `الكل (${rows.length})` : `${c} (${counts[c] ?? 0})`}
              </button>
            ))}
          </div>
          <Button onClick={() => { setEditing(null); setModalOpen(true); }}>
            <Plus size={16} /> إضافة صنف
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-surface-300 bg-white p-3 shadow-soft-green">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الصنف…"
            className="min-w-[220px] flex-1 rounded-lg border border-surface-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>

        {loadingRows ? (
          <div className="py-16 text-center text-surface-500">جارٍ التحميل…</div>
        ) : filtered.length === 0 ? (
          <p className="rounded-2xl border border-surface-300 bg-white py-10 text-center text-sm text-surface-500 shadow-soft-green">
            لا توجد أصناف مطابقة
          </p>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-blue-600" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-right text-sm">
                <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold">الاسم الموحّد</th>
                    <th className="px-4 py-3 text-xs font-bold">الفئة</th>
                    <th className="px-4 py-3 text-xs font-bold">وحدة القياس</th>
                    <th className="px-4 py-3 text-xs font-bold">الحالة</th>
                    <th className="px-4 py-3 text-xs font-bold"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filtered.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-brand-50">
                      <td className="px-4 py-3 font-bold text-surface-900">{c.name}</td>
                      <td className="px-4 py-3"><Badge tone="info">{c.category}</Badge></td>
                      <td className="px-4 py-3 text-surface-500">{c.unit}</td>
                      <td className="px-4 py-3">
                        <Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "مفعّل" : "موقوف"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" aria-label="تعديل" onClick={() => { setEditing(c); setModalOpen(true); }} className="rounded-lg p-1.5 text-surface-500 hover:bg-brand-50 hover:text-brand-700"><Pencil size={15} /></button>
                          <button type="button" aria-label="حذف" onClick={() => setDeleting(c)} className="rounded-lg p-1.5 text-surface-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {modalOpen ? (
        <CatalogModal editing={editing} onClose={() => setModalOpen(false)} onSaved={() => { setModalOpen(false); void reload(); }} />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title="حذف الصنف"
        message={`هل تريد حذف "${deleting?.name}" من القاعدة؟ قد يؤثر على المخزون المرتبط به.`}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteCatalog(deleting.id);
            toast.success("تم الحذف");
            setDeleting(null);
            void reload();
          } catch (e) {
            toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحذف");
          }
        }}
      />
    </main>
  );
}

function CatalogModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: CatalogItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [category, setCategory] = useState<ItemCategory>(editing?.category ?? "معدة");
  const [unit, setUnit] = useState(editing?.unit ?? "قطعة");
  const [isActive, setIsActive] = useState(editing?.is_active ?? true);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim() || !unit.trim()) {
      toast.error("أدخل الاسم ووحدة القياس");
      return;
    }
    setSaving(true);
    const payload: CatalogInput = { name: name.trim(), category, unit: unit.trim(), is_active: isActive };
    try {
      if (editing) await updateCatalog(editing.id, payload);
      else await createCatalog(payload);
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
      title={editing ? "تعديل صنف" : "إضافة صنف للقاعدة"}
      footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button onClick={save} loading={saving}>حفظ</Button></>}
    >
      <div className="space-y-4">
        <TextField label="الاسم الموحّد" value={name} onChange={(e) => setName(e.target.value)} />
        <SelectField label="الفئة" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <TextField label="وحدة القياس" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <label className="flex items-center gap-2 text-sm font-medium text-surface-900">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-surface-300" />
          مفعّل (متاح للاختيار في المخزون)
        </label>
      </div>
    </Modal>
  );
}
