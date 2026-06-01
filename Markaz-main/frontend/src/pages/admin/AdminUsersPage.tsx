import { ArrowRight, Clock, LogOut, Pencil, Plus, Trash2, Users2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  createAppUser,
  deleteAppUser,
  listAppUsers,
  updateAppUser,
} from "../../api/adminUsers";
import { getWorkHours, updateWorkHours } from "../../api/workHours";
import { useAuth } from "../../auth/useAuth";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { SelectField } from "../../components/SelectField";
import { TextField } from "../../components/TextField";
import {
  ROLE_OPTIONS,
  callSign,
  isCenterRole,
  isNumberedRole,
  makeUsername,
  roleBadge,
} from "../../lib/userRoles";
import type { AppUser, CenterRef, UserRole, WorkHours } from "../../types/models";

type Tab = "list" | "tree";

// Display groups (كاشف is unified under إنجاز), in fixed order.
const GROUPS: { key: string; label: string; desc?: string; roles: UserRole[] }[] = [
  { key: "injaz", label: "إنجاز", desc: "مدراء المراكز", roles: ["injaz", "kashef"] },
  { key: "rabea", label: "ربيع", desc: "مدراء الشُعب", roles: ["rabea"] },
  { key: "sahr", label: "ساهر", desc: "مدراء الإدارات", roles: ["sahr"] },
  { key: "wajib", label: "واجب", roles: ["wajib"] },
  { key: "daal", label: "د/أ", roles: ["daal"] },
  { key: "enad", label: "عناد", roles: ["enad"] },
  { key: "ghazy", label: "غازي", roles: ["ghazy"] },
  { key: "tadrib", label: "تدريب", roles: ["tadrib"] },
];

function centerRefLabel(c: CenterRef): string {
  const call = c.call_sign || c.username;
  return c.center_name ? `${call} (${c.center_name})` : call;
}

export function AdminUsersPage() {
  const { loading, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [tab, setTab] = useState<Tab>("list");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  async function reload() {
    setLoadingUsers(true);
    try {
      const r = await listAppUsers();
      setUsers(r.items);
    } catch {
      toast.error("تعذّر تحميل المستخدمين");
    } finally {
      setLoadingUsers(false);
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

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(u: AppUser) {
    setEditing(u);
    setFormOpen(true);
  }

  async function handleDelete(u: AppUser) {
    if (!window.confirm(`حذف المستخدم ${u.username}؟`)) return;
    try {
      await deleteAppUser(u.id);
      toast.success("تم حذف المستخدم");
      void reload();
    } catch {
      toast.error("تعذّر حذف المستخدم");
    }
  }

  const byId = new Map(users.map((u) => [u.id, u]));
  const q = search.trim();
  const matches = (u: AppUser) =>
    !q ||
    u.username.includes(q) ||
    u.display_name.includes(q) ||
    callSign(u).includes(q) ||
    (u.center_name ?? "").includes(q) ||
    u.role_label.includes(q);

  return (
    <main className="min-h-screen w-full bg-surface-50 px-6 py-8 text-surface-900">
      <header className="mx-auto mb-6 flex max-w-5xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="إنجاز" className="h-11 w-11 rounded-xl object-contain" />
          <div className="text-sm leading-snug">
            <b className="block font-extrabold text-surface-900">مدير النظام</b>
            <span className="text-surface-500">إدارة المستخدمين والصلاحيات</span>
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

      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1">
            <TabButton active={tab === "list"} onClick={() => setTab("list")}>
              <Users2 size={15} /> المستخدمون
            </TabButton>
            <TabButton active={tab === "tree"} onClick={() => setTab("tree")}>
              شجرة التبعية
            </TabButton>
          </div>
          <div className="flex items-center gap-2">
            <WorkHoursWidget />
            <Button onClick={openCreate}>
              <Plus size={16} /> إضافة مستخدم
            </Button>
          </div>
        </div>

        {loadingUsers ? (
          <div className="py-16 text-center text-surface-500">جارٍ التحميل…</div>
        ) : tab === "list" ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-surface-300 bg-white p-3 shadow-soft-green">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو اسم المستخدم أو النداء أو اسم المركز…"
                className="min-w-[220px] flex-1 rounded-lg border border-surface-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="rounded-lg border border-surface-300 bg-white px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
              >
                <option value="all">كل الصلاحيات</option>
                {GROUPS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            {GROUPS.filter((g) => filter === "all" || filter === g.key).map((g) => {
              const rows = users.filter((u) => g.roles.includes(u.role) && matches(u));
              if (rows.length === 0) return null;
              return (
                <RoleSection
                  key={g.key}
                  group={g}
                  rows={rows}
                  byId={byId}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              );
            })}

            {users.filter(matches).length === 0 ? (
              <p className="rounded-2xl border border-surface-300 bg-white py-10 text-center text-sm text-surface-500 shadow-soft-green">
                لا يوجد مستخدمون مطابقون
              </p>
            ) : null}
          </section>
        ) : (
          <DependencyTree users={users} />
        )}
      </div>

      {formOpen ? (
        <UserFormModal
          editing={editing}
          users={users}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            void reload();
          }}
        />
      ) : null}
    </main>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
        active ? "bg-brand-700 text-white" : "text-surface-600 hover:bg-surface-100"
      }`}
    >
      {children}
    </button>
  );
}

// ---------- grouped role section ----------

function RoleSection({
  group,
  rows,
  byId,
  onEdit,
  onDelete,
}: {
  group: { key: string; label: string; desc?: string };
  rows: AppUser[];
  byId: Map<number, AppUser>;
  onEdit: (u: AppUser) => void;
  onDelete: (u: AppUser) => void;
}) {
  const isInjaz = group.key === "injaz";
  const isRabea = group.key === "rabea";
  // The ربيع a center belongs to, shown by its call sign ("ربيع 1").
  const rabeaCall = (u: AppUser) => {
    const r = u.rabea_user_id != null ? byId.get(u.rabea_user_id) : undefined;
    return r ? callSign(r) : "—";
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
      <div className="flex items-center gap-2 border-b border-surface-200 bg-surface-50 px-4 py-2.5">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${roleBadge(rows[0].role)}`}>
          {group.label}
        </span>
        {group.desc ? <span className="text-xs text-surface-500">{group.desc}</span> : null}
        <span className="ms-auto text-xs font-bold text-surface-400">{rows.length}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-surface-200 text-[11px] font-bold uppercase tracking-wider text-surface-500">
              <th className="px-3 py-2">المستخدم</th>
              <th className="px-3 py-2">النداء</th>
              {isInjaz ? <th className="px-3 py-2">اسم المركز</th> : null}
              <th className="px-3 py-2">{isRabea ? "المدير" : "الاسم"}</th>
              {isInjaz ? <th className="px-3 py-2">مدير الشعبة</th> : null}
              {isRabea ? <th className="px-3 py-2">المراكز تحته</th> : null}
              <th className="px-3 py-2 text-left">الإجراء</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-surface-100 last:border-0">
                <td className="px-3 py-2 font-mono font-bold text-surface-900" dir="ltr">
                  {u.username}
                </td>
                <td className="px-3 py-2 font-bold text-brand-700">{callSign(u)}</td>
                {isInjaz ? (
                  <td className="px-3 py-2 text-surface-700">{u.center_name || "—"}</td>
                ) : null}
                <td className="px-3 py-2 text-surface-800">{u.display_name}</td>
                {isInjaz ? (
                  <td className="px-3 py-2 text-surface-700">{rabeaCall(u)}</td>
                ) : null}
                {isRabea ? (
                  <td className="px-3 py-2 text-xs text-surface-600">
                    {u.centers.length > 0
                      ? u.centers.map(centerRefLabel).join("، ")
                      : "—"}
                  </td>
                ) : null}
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(u)}
                      className="flex items-center gap-1 rounded-md border border-surface-300 bg-white px-2 py-1 text-[11px] font-bold text-surface-700 transition-colors hover:bg-surface-50"
                    >
                      <Pencil size={12} /> تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(u)}
                      className="flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-bold text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 size={12} /> حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- add / edit form ----------

function UserFormModal({
  editing,
  users,
  onClose,
  onSaved,
}: {
  editing: AppUser | null;
  users: AppUser[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = editing !== null;
  const [role, setRole] = useState<UserRole>(editing?.role ?? "injaz");
  const [number, setNumber] = useState(editing?.number != null ? String(editing.number) : "");
  const [displayName, setDisplayName] = useState(editing?.display_name ?? "");
  const [callSignInput, setCallSignInput] = useState(editing?.call_sign ?? "");
  const [centerNameInput, setCenterNameInput] = useState(editing?.center_name ?? "");
  const [password, setPassword] = useState("");
  const [rabeaId, setRabeaId] = useState<number | "">(editing?.rabea_user_id ?? "");
  const [centerIds, setCenterIds] = useState<number[]>(editing?.center_ids ?? []);
  // د linkage (parallel to ربيع): centers ↔ their د.
  const [dId, setDId] = useState<number | "">(editing?.d_user_id ?? "");
  const [dCenterIds, setDCenterIds] = useState<number[]>(editing?.d_center_ids ?? []);
  const [saving, setSaving] = useState(false);

  const numbered = isNumberedRole(role);
  const center = isCenterRole(role);
  const rabeaOptions = users.filter((u) => u.role === "rabea");
  const dOptions = users.filter((u) => u.role === "daal");
  const centerOptions = users.filter((u) => isCenterRole(u.role));
  const usernamePreview = makeUsername(role, number ? Number(number) : null);

  function toggleCenter(id: number) {
    setCenterIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }
  function toggleDCenter(id: number) {
    setDCenterIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function handleSave() {
    if (!displayName.trim()) {
      toast.error("الاسم مطلوب");
      return;
    }
    if (numbered && !number) {
      toast.error("الرقم مطلوب لهذه الصلاحية");
      return;
    }
    if (!isEdit && password.length < 4) {
      toast.error("كلمة المرور 4 أحرف على الأقل");
      return;
    }
    setSaving(true);
    try {
      if (isEdit && editing) {
        await updateAppUser(editing.id, {
          display_name: displayName.trim(),
          number: numbered ? Number(number) : undefined,
          password: password ? password : undefined,
          call_sign: center ? callSignInput.trim() : undefined,
          center_name: center ? centerNameInput.trim() : undefined,
          rabea_user_id: center ? (rabeaId === "" ? null : Number(rabeaId)) : undefined,
          center_ids: role === "rabea" ? centerIds : undefined,
          d_user_id: center ? (dId === "" ? null : Number(dId)) : undefined,
          d_center_ids: role === "daal" ? dCenterIds : undefined,
        });
        toast.success("تم تحديث المستخدم");
      } else {
        await createAppUser({
          role,
          number: numbered ? Number(number) : undefined,
          display_name: displayName.trim(),
          password,
          call_sign: center ? callSignInput.trim() : undefined,
          center_name: center ? centerNameInput.trim() : undefined,
          rabea_user_id: center && rabeaId !== "" ? Number(rabeaId) : undefined,
          center_ids: role === "rabea" ? centerIds : undefined,
          d_user_id: center && dId !== "" ? Number(dId) : undefined,
          d_center_ids: role === "daal" ? dCenterIds : undefined,
        });
        toast.success("تم إنشاء المستخدم");
      }
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر حفظ المستخدم");
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? `تعديل المستخدم ${editing?.username}` : "إضافة مستخدم جديد"}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={handleSave} loading={saving}>
            {isEdit ? "حفظ التعديلات" : "إنشاء المستخدم"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectField
          label="الصلاحية"
          value={role}
          disabled={isEdit}
          onChange={(e) => {
            setRole(e.target.value as UserRole);
            setRabeaId("");
            setCenterIds([]);
            setDId("");
            setDCenterIds([]);
          }}
          options={ROLE_OPTIONS}
        />
        {isEdit ? (
          <p className="-mt-2 text-[11px] text-surface-400">لا يمكن تغيير الصلاحية بعد الإنشاء.</p>
        ) : null}

        {numbered ? (
          <TextField
            label={center ? "رقم المركز" : "الرقم"}
            type="number"
            inputMode="numeric"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="مثال: 9"
          />
        ) : null}

        {center ? (
          <>
            <TextField
              label="النداء"
              value={callSignInput}
              onChange={(e) => setCallSignInput(e.target.value)}
              placeholder={`إنجاز ${number || "—"}`}
            />
            <TextField
              label="اسم المركز"
              value={centerNameInput}
              onChange={(e) => setCenterNameInput(e.target.value)}
              placeholder="مثال: مركز الجبل"
            />
          </>
        ) : null}

        <TextField
          label={center ? "اسم مدير المركز" : "الاسم"}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="الاسم الكامل"
        />

        <TextField
          label={isEdit ? "كلمة المرور (اتركها فارغة للإبقاء)" : "كلمة المرور"}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isEdit ? "••••••" : "4 أحرف على الأقل"}
        />

        {center ? (
          <SelectField
            label="الربيع المسؤول (اختياري)"
            value={rabeaId === "" ? "" : String(rabeaId)}
            onChange={(e) => setRabeaId(e.target.value === "" ? "" : Number(e.target.value))}
            placeholder="بدون ربيع (يُربط لاحقاً)"
            options={rabeaOptions.map((r) => ({
              value: r.id,
              label: `${r.display_name} (${r.username})`,
            }))}
          />
        ) : null}

        {center ? (
          <SelectField
            label="د (مدير الإدارة، اختياري)"
            value={dId === "" ? "" : String(dId)}
            onChange={(e) => setDId(e.target.value === "" ? "" : Number(e.target.value))}
            placeholder="بدون د (يُربط لاحقاً)"
            options={dOptions.map((r) => ({
              value: r.id,
              label: `${r.display_name} (${r.username})`,
            }))}
          />
        ) : null}

        {role === "daal" ? (
          <div>
            <p className="mb-1.5 text-sm font-medium text-surface-900">المراكز التي تشرف عليها (اختياري)</p>
            {centerOptions.length === 0 ? (
              <p className="text-xs text-surface-400">لا توجد مراكز بعد — أنشئها ثم اربطها.</p>
            ) : (
              <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-surface-200 p-2">
                {centerOptions.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-surface-50"
                  >
                    <input
                      type="checkbox"
                      checked={dCenterIds.includes(c.id)}
                      onChange={() => toggleDCenter(c.id)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="truncate">
                      {callSign(c)}{" "}
                      <span className="font-mono text-[10px] text-surface-400" dir="ltr">
                        {c.username}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {role === "rabea" ? (
          <div>
            <p className="mb-1.5 text-sm font-medium text-surface-900">المراكز التابعة (اختياري)</p>
            {centerOptions.length === 0 ? (
              <p className="text-xs text-surface-400">لا توجد مراكز بعد — أنشئها ثم اربطها.</p>
            ) : (
              <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-surface-200 p-2">
                {centerOptions.map((c) => (
                  <label
                    key={c.id}
                    className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-surface-50"
                  >
                    <input
                      type="checkbox"
                      checked={centerIds.includes(c.id)}
                      onChange={() => toggleCenter(c.id)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="truncate">
                      {callSign(c)}{" "}
                      <span className="font-mono text-[10px] text-surface-400" dir="ltr">
                        {c.username}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        ) : null}

        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          اسم المستخدم:{" "}
          <span className="font-mono font-bold" dir="ltr">
            {usernamePreview}
          </span>
        </div>
      </div>
    </Modal>
  );
}

// ---------- dependency tree ----------

function DependencyTree({ users }: { users: AppUser[] }) {
  const { idaras, independents, unlinkedCenters } = useMemo(() => {
    const byNumber = new Map<number, AppUser[]>();
    const indep: AppUser[] = [];
    for (const u of users) {
      if (u.role === "enad" || u.role === "ghazy" || u.role === "tadrib") {
        indep.push(u);
      } else if (u.number != null && !isCenterRole(u.role)) {
        const arr = byNumber.get(u.number) ?? [];
        arr.push(u);
        byNumber.set(u.number, arr);
      }
    }
    const unlinked = users.filter((u) => isCenterRole(u.role) && u.rabea_user_id == null);
    const idaraList = [...byNumber.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([num, members]) => ({ num, members }));
    return { idaras: idaraList, independents: indep, unlinkedCenters: unlinked };
  }, [users]);

  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  return (
    <section className="space-y-4">
      {independents.length > 0 ? (
        <div className="rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green">
          <h3 className="mb-2 text-sm font-extrabold text-surface-900">مستقلون</h3>
          <div className="flex flex-wrap gap-2">
            {independents.map((u) => (
              <NodeChip key={u.id} user={u} />
            ))}
          </div>
        </div>
      ) : null}

      {idaras.map(({ num, members }) => {
        const sahr = members.find((m) => m.role === "sahr");
        const rabea = members.find((m) => m.role === "rabea");
        const wajib = members.find((m) => m.role === "wajib");
        const daal = members.find((m) => m.role === "daal");
        const centers = rabea
          ? rabea.center_ids.map((id) => byId.get(id)).filter((x): x is AppUser => !!x)
          : [];
        return (
          <div
            key={num}
            className="rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green"
          >
            <h3 className="mb-3 text-sm font-extrabold text-surface-900">الإدارة رقم {num}</h3>
            <div className="space-y-2 border-r-2 border-surface-200 pr-4">
              {sahr ? <NodeChip user={sahr} /> : <Missing label={`ساهر ${num}`} />}
              <div className="space-y-2 border-r-2 border-surface-200 pr-4">
                {rabea ? (
                  <div className="space-y-1.5">
                    <NodeChip user={rabea} />
                    {centers.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pr-4">
                        {centers.map((c) => (
                          <NodeChip key={c.id} user={c} small />
                        ))}
                      </div>
                    ) : (
                      <p className="pr-4 text-[11px] text-surface-400">لا مراكز مرتبطة</p>
                    )}
                  </div>
                ) : (
                  <Missing label={`ربيع ${num}`} />
                )}
                {wajib ? <NodeChip user={wajib} /> : <Missing label={`واجب ${num}`} />}
                {daal ? <NodeChip user={daal} /> : <Missing label={`د/أ ${num}`} />}
              </div>
            </div>
          </div>
        );
      })}

      {unlinkedCenters.length > 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="mb-2 text-sm font-extrabold text-amber-800">مراكز غير مرتبطة بربيع</h3>
          <div className="flex flex-wrap gap-2">
            {unlinkedCenters.map((u) => (
              <NodeChip key={u.id} user={u} />
            ))}
          </div>
        </div>
      ) : null}

      {idaras.length === 0 && independents.length === 0 && unlinkedCenters.length === 0 ? (
        <p className="py-10 text-center text-sm text-surface-500">لا يوجد مستخدمون بعد</p>
      ) : null}
    </section>
  );
}

function NodeChip({ user, small }: { user: AppUser; small?: boolean }) {
  // For centers show the call sign + center name; otherwise the call sign.
  const label = isCenterRole(user.role)
    ? `${callSign(user)}${user.center_name ? ` (${user.center_name})` : ""}`
    : callSign(user);
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full ring-1 ring-inset ${roleBadge(user.role)} ${
        small ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      } font-bold`}
    >
      <span>{label}</span>
      <span className="font-mono font-normal opacity-70" dir="ltr">
        {user.username}
      </span>
    </span>
  );
}

function Missing({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full bg-surface-100 px-3 py-1 text-xs font-medium text-surface-400">
      {label} — غير منشأ
    </span>
  );
}

// إعدادات الدوام الرسمي — مخزَّنة في قاعدة البيانات، تُحدِّد توجيه بلاغات د.
function WorkHoursWidget() {
  const [wh, setWh] = useState<WorkHours | null>(null);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("16:00");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getWorkHours()
      .then((w) => { setWh(w); setStart(w.start_time); setEnd(w.end_time); })
      .catch(() => undefined);
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await updateWorkHours({ start_time: start, end_time: end });
      setWh(updated);
      toast.success("تم تحديث ساعات الدوام — يُطبَّق فوراً على توجيه بلاغات د");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="ضبط ساعات الدوام (تُوجّه البلاغات داخلها لإنجاز وخارجها لواجب)"
        className="flex items-center gap-2 rounded-lg border border-surface-300 bg-white px-3 py-2 text-xs font-bold text-surface-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
      >
        <Clock size={14} className="text-brand-700" />
        الدوام:
        <b className="tabular-nums text-surface-900">{wh ? wh.start_time : "--:--"}</b>
        ←
        <b className="tabular-nums text-surface-900">{wh ? wh.end_time : "--:--"}</b>
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ساعات الدوام الرسمي"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>إلغاء</Button>
            <Button onClick={handleSave} loading={saving}>حفظ</Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-surface-500">
            تُوجَّه بلاغات د المُسجَّلة <b>داخل</b> هذه الساعات إلى <b>إنجاز</b> (مدير المركز)،
            و<b>خارجها</b> إلى <b>واجب</b>. القيم مخزَّنة وتسري مباشرة.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="بداية الدوام" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            <TextField label="نهاية الدوام" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
      </Modal>
    </>
  );
}
