import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Inbox,
  Plus,
  Send,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listCatalog } from "../../api/inventory";
import {
  approveTransfer,
  cancelTransfer,
  closeTransfer,
  createTransfer,
  deliverTransfer,
  listTransfers,
  prepareTransfer,
  receiveTransfer,
  rejectTransfer,
} from "../../api/transfers";
import { Loader } from "../../components/Loader";
import type { CatalogItem } from "../../types/inventory";
import type { Transfer, TransferStatus } from "../../types/transfers";
import { StatusChip, formatDate, statusLabel } from "./transferStatus";

type Tab = "mine" | "on_me";

export function TransfersManagerPage() {
  const [tab, setTab] = useState<Tab>("mine");
  const [rows, setRows] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<TransferStatus | "">("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listTransfers({
        role_view: tab === "mine" ? "requester" : "owner",
        status: statusFilter || undefined,
      });
      setRows(data);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التحميل");
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
              <ArrowRightLeft size={20} />
            </span>
            أوامر النقل
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            طلبات نقل المعدات والمواد بين المراكز — يبدأ بطلب من المركز الطالب ويمر بسلسلة موافقات
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={13} /> طلب نقل جديد
        </button>
      </header>

      {/* Tabs */}
      <nav className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
        <TabBtn
          active={tab === "mine"}
          icon={<Inbox size={14} />}
          label="طلباتي"
          onClick={() => setTab("mine")}
        />
        <TabBtn
          active={tab === "on_me"}
          icon={<Truck size={14} />}
          label="طلبات واردة"
          onClick={() => setTab("on_me")}
        />
      </nav>

      {/* Status filter pills */}
      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
        <span className="text-surface-500">الحالة:</span>
        <StatusFilter value={statusFilter} onChange={setStatusFilter} tab={tab} />
      </div>

      {/* Body */}
      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState tab={tab} onAdd={() => setCreating(true)} />
      ) : (
        <div className="space-y-3">
          {rows.map((t) => (
            <TransferCard key={t.id} t={t} view={tab} onChanged={reload} />
          ))}
        </div>
      )}

      {creating ? (
        <CreateTransferModal
          onClose={() => setCreating(false)}
          onCreated={async () => {
            setCreating(false);
            await reload();
          }}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Pieces
// ─────────────────────────────────────────────────────────────

function TabBtn({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-all ${
        active ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900"
      }`}
    >
      <span className={active ? "text-[#B08D57]" : ""}>{icon}</span>
      {label}
    </button>
  );
}

const STATUS_PRESETS_MINE: TransferStatus[] = [
  "pending_rabea_search",
  "pending_owner_rabea",
  "pending_owner_manager",
  "approved",
  "preparing",
  "in_transit",
  "received",
  "completed",
  "rejected",
  "cancelled",
];

const STATUS_PRESETS_ON_ME: TransferStatus[] = [
  "pending_owner_manager",
  "approved",
  "preparing",
  "in_transit",
  "received",
  "completed",
  "rejected",
];

function StatusFilter({
  value,
  onChange,
  tab,
}: {
  value: TransferStatus | "";
  onChange: (v: TransferStatus | "") => void;
  tab: Tab;
}) {
  const options = tab === "mine" ? STATUS_PRESETS_MINE : STATUS_PRESETS_ON_ME;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <FilterPill active={value === ""} onClick={() => onChange("")} label="الكل" />
      {options.map((s) => (
        <FilterPill
          key={s}
          active={value === s}
          onClick={() => onChange(s)}
          label={statusLabel(s)}
        />
      ))}
    </div>
  );
}

function FilterPill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
        active
          ? "border-brand-500 bg-brand-500 text-white"
          : "border-surface-300 bg-white text-surface-700 hover:border-brand-300"
      }`}
    >
      {label}
    </button>
  );
}

function EmptyState({ tab, onAdd }: { tab: Tab; onAdd: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
      <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500">
        {tab === "mine" ? <Inbox size={24} /> : <Truck size={24} />}
      </div>
      <h3 className="text-base font-bold text-surface-900">
        {tab === "mine" ? "لا توجد طلبات" : "لا توجد طلبات واردة"}
      </h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
        {tab === "mine"
          ? "ابدأ طلب نقل جديد لاستلام صنف من مركز آخر."
          : "عند وصول طلب نقل من مركز آخر، يظهر هنا للموافقة أو الرفض."}
      </p>
      {tab === "mine" ? (
        <button
          type="button"
          onClick={onAdd}
          className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-4 py-2 text-[13px] font-bold text-white shadow-soft-green transition-colors hover:bg-brand-700"
        >
          <Plus size={14} /> طلب نقل جديد
        </button>
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Transfer card
// ─────────────────────────────────────────────────────────────

function TransferCard({
  t,
  view,
  onChanged,
}: {
  t: Transfer;
  view: Tab;
  onChanged: () => void | Promise<void>;
}) {
  // Per-row simple action handlers — each shows a toast and reloads.
  async function run<T>(label: string, p: Promise<T>) {
    try {
      await p;
      toast.success(label);
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الإجراء");
    }
  }

  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [closing, setClosing] = useState(false);

  return (
    <article className="relative overflow-hidden rounded-xl border border-surface-300 bg-white shadow-soft-green">
      <span
        className={`absolute inset-x-0 top-0 h-[3px] ${
          t.status === "rejected" || t.status === "cancelled"
            ? "bg-red-500"
            : t.status === "completed"
              ? "bg-brand-500"
              : "bg-amber-500"
        }`}
        aria-hidden
      />
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-200 px-5 py-3.5">
        <div className="min-w-0">
          <div className="font-display text-[15px] font-bold text-surface-900">
            {t.item_name}{" "}
            <span className="ms-1 rounded-md bg-surface-100 px-1.5 py-0.5 text-[11px] font-mono font-bold text-surface-700">
              ×{t.quantity}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-surface-500">
            <span>
              من <b className="font-semibold text-surface-700">{t.requester_center_label}</b>
            </span>
            <span aria-hidden>→</span>
            <span>
              {t.owner_center_label ? (
                <>
                  إلى{" "}
                  <b className="font-semibold text-surface-700">{t.owner_center_label}</b>
                </>
              ) : (
                <span className="text-amber-600">لم يُحدَّد المالك بعد</span>
              )}
            </span>
          </div>
        </div>
        <StatusChip status={t.status} />
      </header>

      <div className="grid grid-cols-1 gap-3 px-5 py-3.5 md:grid-cols-2">
        <Field label="السبب">
          {t.reason ? (
            <span className="text-surface-700">{t.reason}</span>
          ) : (
            <span className="text-surface-500">—</span>
          )}
        </Field>
        <Field label="آخر تحديث">
          <span className="font-mono text-surface-700">{formatDate(t.updated_at)}</span>
        </Field>
        {t.rejection_reason ? (
          <Field label="سبب الرفض" wrap="md:col-span-2">
            <span className="text-red-700">{t.rejection_reason}</span>
          </Field>
        ) : null}
        {t.delivery_photo ? (
          <Field label="صورة التسليم">
            <a
              className="text-brand-700 underline"
              href={t.delivery_photo}
              target="_blank"
              rel="noreferrer"
            >
              عرض
            </a>
          </Field>
        ) : null}
        {t.receive_photo ? (
          <Field label="صورة الاستلام">
            <a
              className="text-brand-700 underline"
              href={t.receive_photo}
              target="_blank"
              rel="noreferrer"
            >
              عرض
            </a>
          </Field>
        ) : null}
      </div>

      {/* Actions per view + status */}
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-surface-200 bg-[#FAFCFB] px-5 py-3">
        {/* REQUESTER ACTIONS */}
        {view === "mine" ? (
          <>
            {t.status === "in_transit" ? (
              <Btn
                onClick={() => {
                  const url = window.prompt("أدخل رابط صورة الاستلام (اختياري)");
                  void run("تم تأكيد الاستلام", receiveTransfer(t.id, url ?? null));
                }}
                tone="primary"
              >
                <CheckCircle2 size={13} /> تأكيد الاستلام
              </Btn>
            ) : null}
            {t.status === "received" || (t.status === "completed" && closing) ? (
              <Btn onClick={() => setClosing(true)} tone="primary">
                <Check size={13} /> إغلاق وتقييم
              </Btn>
            ) : null}
            {["pending_rabea_search", "pending_owner_rabea", "pending_owner_manager"].includes(
              t.status,
            ) ? (
              <Btn
                onClick={() => {
                  if (window.confirm("إلغاء الطلب؟"))
                    void run("تم الإلغاء", cancelTransfer(t.id));
                }}
                tone="ghost-danger"
              >
                <X size={13} /> إلغاء الطلب
              </Btn>
            ) : null}
          </>
        ) : null}

        {/* OWNER ACTIONS */}
        {view === "on_me" ? (
          <>
            {t.status === "pending_owner_manager" ? (
              <>
                <Btn onClick={() => setRejecting(true)} tone="ghost-danger">
                  <X size={13} /> رفض
                </Btn>
                <Btn onClick={() => void run("تمت الموافقة", approveTransfer(t.id))} tone="primary">
                  <Check size={13} /> موافقة
                </Btn>
              </>
            ) : null}
            {t.status === "approved" ? (
              <Btn onClick={() => void run("بدأ التجهيز", prepareTransfer(t.id))} tone="primary">
                <Send size={13} /> بدء التجهيز
              </Btn>
            ) : null}
            {t.status === "preparing" ? (
              <Btn
                onClick={() => {
                  const url = window.prompt("أدخل رابط صورة التسليم (اختياري)");
                  void run("تم التسليم", deliverTransfer(t.id, url ?? null));
                }}
                tone="primary"
              >
                <Truck size={13} /> تسليم
              </Btn>
            ) : null}
            {t.status === "received" ? (
              <Btn onClick={() => setClosing(true)} tone="primary">
                <Check size={13} /> إغلاق وتقييم
              </Btn>
            ) : null}
          </>
        ) : null}
      </footer>

      {/* Inline reject form (owner) */}
      {rejecting ? (
        <div className="border-t border-red-100 bg-red-50/50 px-5 py-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-surface-900">سبب الرفض *</span>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-surface-300 bg-white px-3 py-2 text-[13px] text-surface-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <Btn onClick={() => setRejecting(false)} tone="ghost">
              إلغاء
            </Btn>
            <Btn
              onClick={() => {
                if (!rejectReason.trim()) {
                  toast.error("سبب الرفض إلزامي");
                  return;
                }
                void run("تم الرفض", rejectTransfer(t.id, rejectReason.trim()));
                setRejecting(false);
              }}
              tone="danger"
            >
              تأكيد الرفض
            </Btn>
          </div>
        </div>
      ) : null}

      {/* Inline close+rate form */}
      {closing ? (
        <CloseRateBlock
          view={view}
          t={t}
          onClose={() => setClosing(false)}
          onDone={async () => {
            setClosing(false);
            await onChanged();
          }}
        />
      ) : null}
    </article>
  );
}

function Field({
  label,
  children,
  wrap = "",
}: {
  label: string;
  children: React.ReactNode;
  wrap?: string;
}) {
  return (
    <div className={`flex flex-col gap-0.5 ${wrap}`}>
      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-surface-500">
        {label}
      </span>
      <div className="text-[12.5px]">{children}</div>
    </div>
  );
}

function Btn({
  children,
  onClick,
  tone,
}: {
  children: React.ReactNode;
  onClick: () => void;
  tone: "primary" | "ghost" | "danger" | "ghost-danger";
}) {
  const cls =
    tone === "primary"
      ? "border-brand-500 bg-brand-500 text-white hover:bg-brand-700"
      : tone === "danger"
        ? "border-red-500 bg-red-500 text-white hover:bg-red-700"
        : tone === "ghost-danger"
          ? "border-red-200 bg-white text-red-700 hover:bg-red-50"
          : "border-surface-300 bg-white text-surface-700 hover:bg-surface-50";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[12px] font-bold transition-colors ${cls}`}
    >
      {children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Close + rate inline block
// ─────────────────────────────────────────────────────────────

function CloseRateBlock({
  view,
  t,
  onClose,
  onDone,
}: {
  view: Tab;
  t: Transfer;
  onClose: () => void;
  onDone: () => void | Promise<void>;
}) {
  // Requester rates owner; owner rates requester. Each view shows the
  // single rating + notes field that side is responsible for.
  const [rating, setRating] = useState<number>(5);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setSubmitting(true);
    try {
      await closeTransfer(
        t.id,
        view === "mine"
          ? { rating_of_owner: rating, rating_notes_requester: notes || null }
          : { rating_of_requester: rating, rating_notes_owner: notes || null },
      );
      toast.success("تم الإغلاق");
      await onDone();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الإغلاق");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="border-t border-brand-100 bg-brand-50/30 px-5 py-3.5">
      <p className="mb-2 text-[12px] font-bold text-surface-900">
        تقييم {view === "mine" ? "المركز المالك" : "المركز الطالب"}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[11.5px] text-surface-500">التقييم:</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`h-7 w-7 rounded-md border font-bold text-[12px] ${
                rating >= n
                  ? "border-brand-500 bg-brand-500 text-white"
                  : "border-surface-300 bg-white text-surface-700"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="ملاحظات (اختياري)"
          className="flex-1 min-w-[200px] rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[12.5px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
        />
        <Btn onClick={onClose} tone="ghost">
          إلغاء
        </Btn>
        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting ? "جارٍ…" : "حفظ الإغلاق"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Create modal
// ─────────────────────────────────────────────────────────────

function CreateTransferModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void | Promise<void>;
}) {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  // Two-step picker: choose category first, then the item dropdown is
  // filtered to that category. Keeps the list short and the intent explicit.
  const [category, setCategory] = useState<"معدة" | "مادة استهلاكية" | null>(null);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<string>("1");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Only items that move between centers — assets («معدة») and consumables
    // («مادة استهلاكية»). Personal gear and air cylinders have their own
    // workflows and aren't transferred this way.
    Promise.all([
      listCatalog({ category: "معدة", active_only: true }),
      listCatalog({ category: "مادة استهلاكية", active_only: true }),
    ])
      .then(([assets, cons]) => setCatalog([...assets.items, ...cons.items]))
      .catch(() => toast.error("تعذّر تحميل قاعدة الأصناف"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Items filtered to the chosen category — drives the dropdown options.
  const itemsForCategory = useMemo(
    () => (category ? catalog.filter((c) => c.category === category) : []),
    [catalog, category],
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pickedId) {
      toast.error("اختر الصنف من القائمة الموحّدة");
      return;
    }
    const qty = Number(quantity.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
    if (!qty || qty < 1) {
      toast.error("الكمية يجب أن تكون أكبر من صفر");
      return;
    }
    setSubmitting(true);
    try {
      await createTransfer({
        catalog_item_id: pickedId,
        quantity: qty,
        reason: reason.trim(),
      });
      toast.success("تم إرسال الطلب للربيع");
      await onCreated();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الحفظ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="طلب نقل جديد"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[640px] max-h-[92vh] flex-col">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex max-h-[92vh] min-h-0 flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
            <span
              className="absolute inset-x-0 top-0 h-[3px]"
              style={{ background: "linear-gradient(90deg, #52B788, #2D6A4F, #B08D57)" }}
              aria-hidden
            />
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
                <ArrowRightLeft size={18} />
              </span>
              <div>
                <h3 className="font-display text-[17px] font-bold text-surface-900">
                  طلب نقل جديد
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-surface-300 bg-surface-50 text-surface-500 transition-colors hover:border-red-500 hover:bg-red-50 hover:text-red-500"
            >
              <X size={14} />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="flex flex-col gap-2">
              {/* Step 1 — pick the category. Two big pills. */}
              <span className="text-[11.5px] font-semibold text-surface-700">
                نوع الصنف <span className="text-red-500">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                <CategoryPill
                  active={category === "معدة"}
                  label="الأصول"
                  hint="معدّات"
                  onClick={() => {
                    setCategory("معدة");
                    setPickedId(null);
                  }}
                />
                <CategoryPill
                  active={category === "مادة استهلاكية"}
                  label="مواد استهلاكية"
                  hint="استهلاك"
                  onClick={() => {
                    setCategory("مادة استهلاكية");
                    setPickedId(null);
                  }}
                />
              </div>

              {/* Step 2 — item dropdown + quantity side by side. */}
              <div className="mt-1 flex flex-wrap items-end gap-3">
                <label className="flex min-w-[200px] flex-1 flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold text-surface-700">
                    الصنف المطلوب <span className="text-red-500">*</span>
                  </span>
                  {loading ? (
                    <div className="text-xs text-surface-500">جارٍ تحميل الأصناف…</div>
                  ) : (
                    <select
                      value={pickedId ?? ""}
                      onChange={(e) =>
                        setPickedId(e.target.value ? Number(e.target.value) : null)
                      }
                      disabled={category === null}
                      className="rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50 disabled:cursor-not-allowed disabled:bg-surface-50 disabled:text-surface-500"
                    >
                      {category === null ? (
                        <option value="">اختر النوع أولاً</option>
                      ) : itemsForCategory.length === 0 ? (
                        <option value="">لا توجد أصناف في هذه الفئة</option>
                      ) : (
                        <>
                          <option value="">— اختر الصنف —</option>
                          {itemsForCategory.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} · {c.unit}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  )}
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold text-surface-700">
                    الكمية <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-24 rounded-lg border border-surface-300 bg-white px-3 py-2.5 text-center font-mono font-bold text-[14px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
                  />
                </label>
              </div>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-semibold text-surface-700">السبب / الحاجة</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder=""
                className="w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
              />
            </label>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-surface-300 bg-white px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 hover:bg-surface-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green hover:bg-brand-700 disabled:opacity-60"
            >
              <Send size={13} /> {submitting ? "جارٍ الإرسال…" : "إرسال للربيع"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Two-step category picker pill (used in create modal)
// ─────────────────────────────────────────────────────────────

function CategoryPill({
  active,
  label,
  hint,
  onClick,
}: {
  active: boolean;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border px-3 py-3 text-center transition-all ${
        active
          ? "border-brand-500 bg-brand-50 shadow-soft-green"
          : "border-surface-300 bg-white hover:border-brand-300 hover:bg-brand-50/40"
      }`}
    >
      <span
        className={`text-[14px] font-bold ${active ? "text-brand-700" : "text-surface-900"}`}
      >
        {label}
      </span>
      <span className="text-[10.5px] text-surface-500">{hint}</span>
    </button>
  );
}
