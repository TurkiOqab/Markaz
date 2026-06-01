import {
  Award,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Plus,
  Siren,
  Target,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ComponentType, FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import { listDrills } from "../api/drills";
import { listMaintenance } from "../api/maintenance";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { TextField } from "../components/TextField";
import type { Drill, DrillKind } from "../types/models";
import type { MaintenanceRecord, MaintenanceTarget } from "../types/maintenance";

/**
 * "إعداد التقرير" — design-only page (no backend persistence). The visits
 * section is linked to the real drills feed (same source as the dashboard
 * card) filtered to the current report week; photo uploads are mock/visual
 * (in-memory object URLs, never saved).
 */

let _uid = 0;
const uid = () => `r${++_uid}`;

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function todayISO(): string {
  return isoDate(new Date());
}

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getWeekRange(base = new Date()): { start: Date; end: Date } {
  const start = new Date(base);
  start.setDate(base.getDate() - base.getDay()); // Sunday
  const end = new Date(start);
  end.setDate(start.getDate() + 6); // Saturday
  return { start, end };
}

function weekLabel(): string {
  const { start, end } = getWeekRange();
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} - ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()} ${MONTHS[start.getMonth()]} - ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
}

// ---------- types ----------

interface MockImage {
  id: string;
  url: string | null; // null => seeded gray placeholder
}

interface MediaItem {
  id: string;
  title: string;
  date: string;
  note: string;
  images: MockImage[];
}

type SectionKey = "incidents" | "training" | "inspection" | "maintenance";

// Maintenance items in the report are pulled from the real maintenance page.
const TARGET_LABEL: Record<MaintenanceTarget, string> = {
  vehicle: "آلية",
  equipment: "معدة",
  building: "مبنى",
};
// Building is excluded from the عطلانة/صيانة states → shown as "قيد الإصلاح".
function maintStatusLabel(r: MaintenanceRecord): string {
  return r.target_type === "building" ? "قيد الإصلاح" : r.status;
}
function maintStatusCls(r: MaintenanceRecord): string {
  if (r.target_type === "building") return "bg-blue-50 text-blue-700 ring-blue-200";
  if (r.status === "عطلانة بالمقر") return "bg-amber-50 text-amber-700 ring-amber-200";
  if (r.status === "في الصيانة") return "bg-red-50 text-red-700 ring-red-200";
  return "bg-brand-50 text-brand-700 ring-brand-200";
}

// ---------- styling maps (all sections green per spec) ----------

const GREEN = { stripe: "bg-brand-600", iconBg: "bg-brand-50 text-brand-700" };

const KIND_BADGE: Record<DrillKind, string> = {
  "زيارة": "bg-blue-50 text-blue-700 ring-blue-200",
  "فرضية": "bg-amber-50 text-amber-700 ring-amber-200",
  "جولة ميدانية": "bg-brand-50 text-brand-700 ring-brand-200",
};

// Sub-sections inside the shift-handover section (each a photo bucket).
type HandoverPart = "check" | "lineup" | "appearance";
const HANDOVER_PARTS: { key: HandoverPart; label: string }[] = [
  { key: "check", label: "التشيك" },
  { key: "lineup", label: "الصفة" },
  { key: "appearance", label: "القيافة" },
];

// ---------- page ----------

export function ReportPreparationPage() {
  const [drills, setDrills] = useState<Drill[]>([]);
  const [drillImages, setDrillImages] = useState<Record<number, MockImage[]>>({});
  const [handoverImages, setHandoverImages] = useState<Record<HandoverPart, MockImage[]>>({
    check: [],
    lineup: [],
    appearance: [],
  });
  const [incidents, setIncidents] = useState<MediaItem[]>([]);
  const [training, setTraining] = useState<MediaItem[]>([]);
  const [inspection, setInspection] = useState<MediaItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [openModal, setOpenModal] = useState<SectionKey | null>(null);

  useEffect(() => {
    listDrills()
      .then((res) => setDrills(res.items))
      .catch((err) => {
        toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل الزيارات والفرضيات");
      });
  }, []);

  // Drills whose scheduled date falls inside the current report week.
  const { start, end } = getWeekRange();
  const startISO = isoDate(start);
  const endISO = isoDate(end);
  const weekDrills = drills.filter((d) => {
    const day = d.scheduled_at.slice(0, 10);
    return day >= startISO && day <= endISO;
  });

  const handoverCount =
    handoverImages.check.length + handoverImages.lineup.length + handoverImages.appearance.length;
  const totalImages =
    weekDrills.reduce((s, d) => s + (drillImages[d.id]?.length ?? 0), 0) +
    handoverCount +
    [incidents, training, inspection].reduce(
      (sum, list) => sum + list.reduce((s, it) => s + it.images.length, 0),
      0,
    );

  function setDrillImgs(id: number, images: MockImage[]) {
    setDrillImages((m) => ({ ...m, [id]: images }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="إعداد التقرير الأسبوعي"
        subtitle="ارفع صور الأحداث خلال الأسبوع لتجهيز التقرير"
        icon={FileText}
        iconTone="brand"
      />

      {/* info bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
        <span className="inline-flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-bold text-brand-800">
          <Calendar size={16} />
          أسبوع التقرير: {weekLabel()}
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl bg-surface-100 px-3 py-2 text-sm font-bold text-surface-700">
          <FileText size={16} />
          إجمالي الصور المرفوعة هذا الأسبوع: <span className="tabular-nums">{totalImages}</span>
        </span>
      </div>

      {/* 1. visits / drills / tours — linked to the dashboard drills feed */}
      <SectionCard
        icon={Target}
        title="الزيارات والفرضيات والجولات"
        subtitle="مرتبطة ببطاقة الزيارات في الصفحة الرئيسية — تظهر عناصر هذا الأسبوع فقط"
      >
        {weekDrills.length === 0 ? (
          <div className="py-8 text-center text-sm text-surface-500">
            لا توجد فرضية أو زيارة أو جولة خلال هذا الأسبوع
          </div>
        ) : (
          <div className="space-y-3">
            {weekDrills.map((d) => (
              <div key={d.id} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${KIND_BADGE[d.kind]}`}
                      >
                        {d.kind}
                      </span>
                      <h3 className="font-bold text-surface-900">{d.title}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-surface-500">{formatDate(d.scheduled_at)}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <ImageStrip
                    images={drillImages[d.id] ?? []}
                    onChange={(imgs) => setDrillImgs(d.id, imgs)}
                  />
                </div>
                {d.notes ? (
                  <p className="mt-3 text-sm text-surface-700">
                    <span className="text-surface-500">ملاحظة: </span>
                    {d.notes}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 2. handover (shift takeover) — three photo sub-sections */}
      <SectionCard icon={ClipboardList} title="دور الاستلام والتسليم">
        <div className="space-y-4">
          {HANDOVER_PARTS.map((part) => (
            <div key={part.key} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
              <h3 className="mb-3 text-sm font-bold text-surface-900">{part.label}</h3>
              <ImageStrip
                images={handoverImages[part.key]}
                onChange={(imgs) => setHandoverImages((s) => ({ ...s, [part.key]: imgs }))}
              />
            </div>
          ))}
        </div>
      </SectionCard>

      {/* 3. top incidents */}
      <MediaSection
        icon={Siren}
        title="أهم الحوادث"
        subtitle="أبرز الحوادث المختارة للتوثيق البصري"
        items={incidents}
        onAdd={() => setOpenModal("incidents")}
        onImages={(id, images) => setIncidents((a) => a.map((x) => (x.id === id ? { ...x, images } : x)))}
        onDelete={(id) => setIncidents((a) => a.filter((x) => x.id !== id))}
        heading={(it) => it.title}
        showDate
      />

      {/* 4. training photos */}
      <MediaSection
        icon={Award}
        title="صور التدريب"
        items={training}
        onAdd={() => setOpenModal("training")}
        onImages={(id, images) => setTraining((a) => a.map((x) => (x.id === id ? { ...x, images } : x)))}
        onDelete={(id) => setTraining((a) => a.filter((x) => x.id !== id))}
        heading={(it) => it.title}
        showDate
      />

      {/* 5. administrative inspection */}
      <MediaSection
        icon={ClipboardCheck}
        title="التفتيش الإداري"
        items={inspection}
        onAdd={() => setOpenModal("inspection")}
        onImages={(id, images) => setInspection((a) => a.map((x) => (x.id === id ? { ...x, images } : x)))}
        onDelete={(id) => setInspection((a) => a.filter((x) => x.id !== id))}
        heading={(it) => it.title}
        showDate
      />

      {/* 6. maintenance (data only) */}
      <MaintenanceSection
        items={maintenance}
        onAdd={() => setOpenModal("maintenance")}
        onDelete={(id) => setMaintenance((a) => a.filter((x) => x.id !== id))}
      />

      {/* generate report (wired to PDF later) */}
      <div className="flex justify-end pt-2">
        <Button onClick={() => toast("سيتم ربط إصدار التقرير (PDF) لاحقاً")}>
          <FileText size={16} /> إصدار تقرير
        </Button>
      </div>

      {/* modals */}
      {openModal === "incidents" ? (
        <MediaItemModal
          title="إضافة حادث"
          titleLabel="عنوان الحادث والموقع"
          titlePlaceholder="مثال: حريق منزلي - حي الفيصلية"
          onClose={() => setOpenModal(null)}
          onSubmit={(item) => {
            setIncidents((a) => [item, ...a]);
            setOpenModal(null);
          }}
        />
      ) : null}
      {openModal === "training" ? (
        <MediaItemModal
          title="إضافة تدريب"
          titleLabel="عنوان التدريب"
          titlePlaceholder="مثال: تدريب على الإنقاذ من المرتفعات"
          onClose={() => setOpenModal(null)}
          onSubmit={(item) => {
            setTraining((a) => [item, ...a]);
            setOpenModal(null);
          }}
        />
      ) : null}
      {openModal === "inspection" ? (
        <MediaItemModal
          title="إضافة تفتيش إداري"
          titleLabel="موضوع التفتيش"
          titlePlaceholder="مثال: تفتيش على السجلات والدوام"
          onClose={() => setOpenModal(null)}
          onSubmit={(item) => {
            setInspection((a) => [item, ...a]);
            setOpenModal(null);
          }}
        />
      ) : null}
      {openModal === "maintenance" ? (
        <MaintenancePickerModal
          existingIds={new Set(maintenance.map((m) => m.id))}
          onClose={() => setOpenModal(null)}
          onAdd={(records) => {
            setMaintenance((a) => {
              const have = new Set(a.map((x) => x.id));
              return [...records.filter((r) => !have.has(r.id)), ...a];
            });
            setOpenModal(null);
          }}
        />
      ) : null}
    </div>
  );
}

// ---------- section shell ----------

function SectionCard({
  icon: Icon,
  title,
  subtitle,
  onAdd,
  children,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  subtitle?: string;
  onAdd?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${GREEN.stripe}`} />
      <header className="flex items-center justify-between gap-3 border-b border-surface-200 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${GREEN.iconBg}`}>
            <Icon size={20} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-surface-900">{title}</h2>
            {subtitle ? <p className="text-xs text-surface-500">{subtitle}</p> : null}
          </div>
        </div>
        {onAdd ? (
          <Button onClick={onAdd}>
            <Plus size={16} /> إضافة
          </Button>
        ) : null}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function EmptyHint() {
  return (
    <div className="py-8 text-center text-sm text-surface-500">
      لا توجد عناصر بعد — اضغط «إضافة» لإضافة أول عنصر
    </div>
  );
}

// ---------- media section (photo sections) ----------

function MediaSection({
  icon,
  title,
  subtitle,
  items,
  onAdd,
  onImages,
  onDelete,
  heading,
  showDate = false,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  subtitle?: string;
  items: MediaItem[];
  onAdd: () => void;
  onImages: (id: string, images: MockImage[]) => void;
  onDelete: (id: string) => void;
  heading: (item: MediaItem) => string;
  showDate?: boolean;
}) {
  return (
    <SectionCard icon={icon} title={title} subtitle={subtitle} onAdd={onAdd}>
      {items.length === 0 ? (
        <EmptyHint />
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-surface-900">{heading(it)}</h3>
                  {showDate ? (
                    <p className="mt-0.5 text-xs text-surface-500">{formatDate(it.date)}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(it.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 size={14} /> حذف
                </button>
              </div>
              <div className="mt-3">
                <ImageStrip images={it.images} onChange={(imgs) => onImages(it.id, imgs)} />
              </div>
              {it.note ? (
                <p className="mt-3 text-sm text-surface-700">
                  <span className="text-surface-500">ملاحظة: </span>
                  {it.note}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ---------- maintenance section (data only) ----------

function MaintenanceSection({
  items,
  onAdd,
  onDelete,
}: {
  items: MaintenanceRecord[];
  onAdd: () => void;
  onDelete: (id: number) => void;
}) {
  return (
    <SectionCard
      icon={Wrench}
      title="الصيانة"
      subtitle="أعمال الصيانة المختارة من صفحة الصيانة"
      onAdd={onAdd}
    >
      {items.length === 0 ? (
        <EmptyHint />
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-surface-900">{it.item_label}</h3>
                    <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[11px] font-bold text-surface-700">
                      {TARGET_LABEL[it.target_type]}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${maintStatusCls(it)}`}
                    >
                      {maintStatusLabel(it)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-surface-500">
                    العطل: {it.fault_type}
                    <span className="mx-1.5 text-surface-300">·</span>
                    منذ {it.days_since} {it.days_since === 1 ? "يوم" : "أيام"}
                    {it.status === "عطلانة بالمقر" ? (
                      <>
                        <span className="mx-1.5 text-surface-300">·</span>
                        {it.location === "داخلي" ? "داخل المركز" : "ورشة خارجية"}
                      </>
                    ) : null}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(it.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 size={14} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

// ---------- image strip (mock upload) ----------

function ImageStrip({
  images,
  onChange,
}: {
  images: MockImage[];
  onChange: (images: MockImage[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((f) => ({ id: uid(), url: URL.createObjectURL(f) }));
    if (next.length) onChange([...images, ...next]);
  }

  function remove(id: string) {
    const img = images.find((i) => i.id === id);
    if (img?.url) URL.revokeObjectURL(img.url);
    onChange(images.filter((i) => i.id !== id));
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        addFiles(e.dataTransfer.files);
      }}
      className={`flex flex-wrap items-center gap-2 rounded-xl ${drag ? "ring-2 ring-brand-400" : ""}`}
    >
      {images.map((img) => (
        <div
          key={img.id}
          className="group relative h-[70px] w-[70px] overflow-hidden rounded-lg border border-surface-200 bg-surface-100"
        >
          {img.url ? (
            <img src={img.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-surface-200 to-surface-300" />
          )}
          <button
            type="button"
            onClick={() => remove(img.id)}
            aria-label="حذف الصورة"
            className="absolute end-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/55 text-white opacity-0 transition-opacity hover:bg-black/75 group-hover:opacity-100"
          >
            <X size={12} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex h-[70px] w-[70px] flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-surface-300 text-surface-500 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
      >
        <Plus size={18} />
        <span className="text-[10px] font-bold">صورة</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

// ---------- modals ----------

function NoteField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-surface-900">ملاحظة (اختياري)</span>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-surface-300 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-surface-500"
      />
    </label>
  );
}

function MediaItemModal({
  title,
  titleLabel,
  titlePlaceholder,
  onClose,
  onSubmit,
}: {
  title: string;
  titleLabel?: string; // when omitted, no title field (handover)
  titlePlaceholder?: string;
  onClose: () => void;
  onSubmit: (item: MediaItem) => void;
}) {
  const [titleText, setTitleText] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [images, setImages] = useState<MockImage[]>([]);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      id: uid(),
      title: titleLabel ? titleText.trim() : "",
      date,
      note: note.trim(),
      images,
    });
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
          <Button form="report-item-form" type="submit">
            حفظ
          </Button>
        </>
      }
    >
      <form id="report-item-form" onSubmit={submit} className="space-y-4">
        {titleLabel ? (
          <TextField
            label={titleLabel}
            value={titleText}
            placeholder={titlePlaceholder}
            onChange={(e) => setTitleText(e.target.value)}
            required
          />
        ) : null}
        <TextField
          label="التاريخ"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <div>
          <span className="mb-1 block text-sm font-medium text-surface-900">الصور</span>
          <p className="mb-2 text-xs text-surface-500">اسحب الصور هنا أو اضغط للاختيار</p>
          <ImageStrip images={images} onChange={setImages} />
        </div>
        <NoteField value={note} onChange={setNote} />
      </form>
    </Modal>
  );
}

function MaintenancePickerModal({
  existingIds,
  onClose,
  onAdd,
}: {
  existingIds: Set<number>;
  onClose: () => void;
  onAdd: (records: MaintenanceRecord[]) => void;
}) {
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  useEffect(() => {
    // The data shown in the maintenance page (active records).
    listMaintenance({ active_only: true })
      .then((r) => setRecords(r.items))
      .catch((e) => toast.error(e instanceof ApiRequestError ? e.message : "تعذر تحميل سجلات الصيانة"))
      .finally(() => setLoading(false));
  }, []);

  function toggle(id: number) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function confirm() {
    const picked = records.filter((r) => selected.has(r.id));
    if (picked.length === 0) {
      toast.error("اختر سجلاً واحداً على الأقل");
      return;
    }
    onAdd(picked);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="إضافة من سجلات الصيانة"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={confirm}>إضافة المحدد</Button>
        </>
      }
    >
      {loading ? (
        <p className="py-8 text-center text-sm text-surface-500">جارٍ التحميل...</p>
      ) : records.length === 0 ? (
        <p className="py-8 text-center text-sm text-surface-500">لا توجد سجلات صيانة نشطة</p>
      ) : (
        <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
          {records.map((r) => {
            const already = existingIds.has(r.id);
            const checked = already || selected.has(r.id);
            return (
              <li key={r.id}>
                <label
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                    already
                      ? "cursor-not-allowed border-surface-200 bg-surface-50 opacity-50"
                      : "cursor-pointer border-surface-200 hover:border-brand-300 hover:bg-brand-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={already}
                    onChange={() => toggle(r.id)}
                    className="h-4 w-4 shrink-0 accent-brand-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-surface-900">{r.item_label}</span>
                      <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[10px] font-bold text-surface-700">
                        {TARGET_LABEL[r.target_type]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${maintStatusCls(r)}`}
                      >
                        {maintStatusLabel(r)}
                      </span>
                      {already ? <span className="text-[10px] font-bold text-brand-700">مُضاف</span> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-surface-500">
                      العطل: {r.fault_type} · منذ {r.days_since} {r.days_since === 1 ? "يوم" : "أيام"}
                    </p>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
