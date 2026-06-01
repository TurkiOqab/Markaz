import {
  BedDouble,
  Briefcase,
  Building2,
  ChefHat,
  Dumbbell,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import { createRoom, deleteRoom, listRooms, updateRoom } from "../../../api/building";
import type { RoomInput } from "../../../api/building";
import { Button } from "../../../components/Button";
import { Loader } from "../../../components/Loader";
import { Modal } from "../../../components/Modal";
import { SelectField } from "../../../components/SelectField";
import { TextField } from "../../../components/TextField";
import { ROOM_STATUSES, ROOM_TYPES } from "../../../constants/enums";
import type { Room, RoomStatus, RoomType } from "../../../types/models";

// ─────────────────────────────────────────────────────────────
// Type → CSS class group (matches the bld-room-* tokens in index.css)
// ─────────────────────────────────────────────────────────────

type GroupKey = "bedroom" | "office" | "hall" | "facility";

const TYPE_TO_GROUP: Record<RoomType, GroupKey> = {
  "غرفة نوم": "bedroom",
  "مكتب": "office",
  "قاعة تدريس": "hall",
  "مرفق": "facility",
};

const GROUP_META: Record<
  GroupKey,
  {
    title: string;
    type: RoomType;
    barClass: string;
    defaultIcon: ComponentType<{ size?: number }>;
  }
> = {
  bedroom: { title: "غرف النوم", type: "غرفة نوم", barClass: "bedrooms", defaultIcon: BedDouble },
  office: { title: "المكاتب", type: "مكتب", barClass: "offices", defaultIcon: Briefcase },
  hall: { title: "قاعات التدريس", type: "قاعة تدريس", barClass: "halls", defaultIcon: GraduationCap },
  facility: { title: "المرافق", type: "مرفق", barClass: "facilities", defaultIcon: Wrench },
};

// Name-based icon overrides — useful for distinctive facilities (gym / kitchen / guard).
function pickIcon(room: Room): ComponentType<{ size?: number }> {
  const n = room.name;
  if (/رياضي|الجيم|نادي|لياقة/.test(n)) return Dumbbell;
  if (/مطبخ|طبخ|مطعم|إعاش/.test(n)) return ChefHat;
  if (/حراس|بوابة|أمن/.test(n)) return Shield;
  return GROUP_META[TYPE_TO_GROUP[room.type] ?? "facility"].defaultIcon;
}

function statusClass(s: RoomStatus | string): "ready" | "use" | "maint" {
  if (s === "صيانة") return "maint";
  if (s === "قيد الاستخدام") return "use";
  return "ready";
}

const EMPTY: RoomInput = {
  type: "غرفة نوم",
  name: "",
  capacity: 1,
  status: "جاهزة",
  notes: null,
};

// ─────────────────────────────────────────────────────────────

export function RoomsTab() {
  const [items, setItems] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Room | null>(null);
  const [creating, setCreating] = useState(false);

  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  async function reload() {
    setLoading(true);
    try {
      const res = await listRooms();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل التحميل");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function handleDelete(id: number) {
    if (!window.confirm("هل تريد حذف هذه الغرفة؟")) return;
    try {
      await deleteRoom(id);
      toast.success("تم الحذف");
      void reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحذف");
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((r) => {
      if (typeFilter && r.type !== typeFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (needle && !r.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [items, q, typeFilter, statusFilter]);

  // Group filtered rooms by type — the 4-section display from the design.
  const groups = useMemo(() => {
    const byGroup: Record<GroupKey, Room[]> = {
      bedroom: [],
      office: [],
      hall: [],
      facility: [],
    };
    for (const r of filtered) {
      const g = TYPE_TO_GROUP[r.type] ?? "facility";
      byGroup[g].push(r);
    }
    return byGroup;
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={13} /> إضافة غرفة
        </button>
        <div className="flex h-10 min-w-[220px] max-w-sm flex-1 items-center gap-2 rounded-lg border border-surface-300 bg-white px-3">
          <Search size={14} className="text-surface-500" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث باسم الغرفة…"
            className="w-full border-0 bg-transparent text-sm text-surface-900 placeholder:text-surface-500/70 focus:outline-none"
          />
        </div>
        <FilterSelect
          label="النوع"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[{ value: "", label: "الكل" }, ...ROOM_TYPES.map((t) => ({ value: t, label: t }))]}
        />
        <FilterSelect
          label="الحالة"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "", label: "الكل" },
            ...ROOM_STATUSES.map((s) => ({ value: s, label: s })),
          ]}
        />
        <span className="ms-auto text-xs text-surface-500">
          عرض <b className="text-surface-900">{filtered.length}</b> من{" "}
          <b className="text-surface-900">{items.length}</b>
        </span>
      </div>

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500">
            <Building2 size={24} />
          </div>
          <h3 className="text-base font-bold text-surface-900">لا توجد غرف</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
            أضف غرفة للبدء.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {(Object.keys(GROUP_META) as GroupKey[]).map((g) => {
            const rooms = groups[g];
            if (rooms.length === 0) return null;
            const ready = rooms.filter((r) => r.status === "جاهزة").length;
            return (
              <section key={g} className="space-y-3">
                <header className="flex items-center justify-between px-0.5">
                  <h3 className="font-display flex items-center gap-2.5 text-[14px] font-bold text-surface-700">
                    <span className={`bld-group-bar ${GROUP_META[g].barClass}`} aria-hidden />
                    {GROUP_META[g].title}
                  </h3>
                  <span className="text-[11.5px] text-surface-500">
                    <b className="text-surface-700 font-bold">{rooms.length}</b>
                    {ready === rooms.length && rooms.length > 0 ? " · كلها جاهزة" : ""}
                  </span>
                </header>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {rooms.map((r) => (
                    <RoomCard
                      key={r.id}
                      room={r}
                      group={g}
                      onEdit={() => setEditing(r)}
                      onDelete={() => handleDelete(r.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {creating ? (
        <RoomFormModal
          title="إضافة غرفة"
          initial={EMPTY}
          onClose={() => setCreating(false)}
          onSubmit={async (payload) => {
            await createRoom(payload);
            toast.success("تمت الإضافة");
            setCreating(false);
            void reload();
          }}
        />
      ) : null}

      {editing ? (
        <RoomFormModal
          title="تعديل الغرفة"
          initial={{
            type: editing.type,
            name: editing.name,
            capacity: editing.capacity,
            status: editing.status,
            notes: editing.notes,
          }}
          onClose={() => setEditing(null)}
          onSubmit={async (payload) => {
            await updateRoom(editing.id, payload);
            toast.success("تم التحديث");
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex h-10 items-center gap-1.5 rounded-lg border border-surface-300 bg-white px-3">
      <span className="text-[11px] font-medium text-surface-500">{label}:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer border-0 bg-transparent text-sm font-medium text-surface-900 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Room card — colored top stripe + colored icon box + status pill
// ─────────────────────────────────────────────────────────────

function RoomCard({
  room,
  group,
  onEdit,
  onDelete,
}: {
  room: Room;
  group: GroupKey;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const Icon = pickIcon(room);
  const sc = statusClass(room.status);
  return (
    <article className="group relative flex flex-col gap-2.5 overflow-hidden rounded-xl border border-surface-300 bg-white p-3.5 shadow-soft-green transition-all hover:-translate-y-0.5 hover:border-surface-300 hover:shadow-lift-green">
      <span
        className={`bld-room-strip ${group} absolute inset-x-0 top-0 h-[3px]`}
        aria-hidden
      />
      <div className="flex items-center justify-between gap-2">
        <span className={`bld-room-icon ${group}`}>
          <Icon size={20} />
        </span>
        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={onEdit}
            title="تعديل"
            aria-label="تعديل"
            className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-brand-500 hover:text-brand-700"
          >
            <Pencil size={11} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="حذف"
            aria-label="حذف"
            className="grid h-6 w-6 place-items-center rounded-md border border-surface-300 bg-white text-surface-500 transition-colors hover:border-red-500 hover:text-red-500"
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>
      <div>
        <div className="font-display text-[14.5px] font-bold leading-tight text-surface-900">
          {room.name}
        </div>
        <div className="mt-0.5 text-[11.5px] text-surface-500">{room.type}</div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-dashed border-surface-300 pt-2.5">
        <span className={`bld-room-tag ${sc}`}>
          <span className="d" />
          {room.status}
        </span>
        {room.capacity > 0 ? (
          <span className="font-mono text-[11px] text-surface-500">
            سعة: {room.capacity}
          </span>
        ) : null}
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// Room form modal (reuses the shared Modal for now)
// ─────────────────────────────────────────────────────────────

function RoomFormModal({
  title,
  initial,
  onClose,
  onSubmit,
}: {
  title: string;
  initial: RoomInput;
  onClose: () => void;
  onSubmit: (payload: RoomInput) => Promise<void>;
}) {
  const [form, setForm] = useState<RoomInput>(initial);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="room-form" type="submit" loading={submitting}>
            حفظ
          </Button>
        </>
      }
    >
      <form id="room-form" onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="الاسم"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          required
        />
        <SelectField
          label="النوع"
          value={form.type}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as typeof f.type }))}
          options={ROOM_TYPES.map((t) => ({ value: t, label: t }))}
        />
        <TextField
          label="السعة"
          type="number"
          min={0}
          value={form.capacity}
          onChange={(e) => setForm((f) => ({ ...f, capacity: Number(e.target.value) || 0 }))}
        />
        <SelectField
          label="الحالة"
          value={form.status}
          onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as typeof f.status }))}
          options={ROOM_STATUSES.map((s) => ({ value: s, label: s }))}
        />
        <TextField
          label="ملاحظات"
          value={form.notes ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value || null }))}
        />
      </form>
    </Modal>
  );
}

