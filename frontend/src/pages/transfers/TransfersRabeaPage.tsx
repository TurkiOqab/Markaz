import { ArrowRightLeft, Search, Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  forwardTransfer,
  listTransfers,
  searchTransferOwners,
  selectTransferOwner,
} from "../../api/transfers";
import { useAuth } from "../../auth/useAuth";
import { Loader } from "../../components/Loader";
import type {
  Transfer,
  TransferSearchHit,
  TransferSearchResponse,
} from "../../types/transfers";
import { StatusChip, formatDate } from "./transferStatus";

type Tab = "to_search" | "to_forward";

export function TransfersRabeaPage() {
  const { user } = useAuth();
  const myId = user?.kind === "app" ? (user as { id?: number }).id ?? null : null;
  const [tab, setTab] = useState<Tab>("to_search");
  const [rows, setRows] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState<Transfer | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listTransfers({
        role_view: tab === "to_search" ? "requester_rabea" : "owner_rabea",
      });
      // Only show rows still actionable at this stage.
      const filtered = data.filter((t) =>
        tab === "to_search"
          ? t.status === "pending_rabea_search"
          : t.status === "pending_owner_rabea",
      );
      setRows(filtered);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التحميل");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-500">
              <ArrowRightLeft size={20} />
            </span>
            أوامر النقل — الربيع
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            بحث في المراكز ذات المخزون عند طلبات شعبتك · تمرير الطلبات الواردة لمراكزك
          </p>
        </div>
      </header>

      <nav className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
        <TabBtn
          active={tab === "to_search"}
          icon={<Search size={14} />}
          label="تحتاج بحث وإرسال"
          onClick={() => setTab("to_search")}
        />
        <TabBtn
          active={tab === "to_forward"}
          icon={<Send size={14} />}
          label="تحتاج تمرير"
          onClick={() => setTab("to_forward")}
        />
      </nav>

      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState tab={tab} />
      ) : (
        <div className="space-y-3">
          {rows.map((t) => (
            <RabeaRow
              key={t.id}
              t={t}
              view={tab}
              myId={myId}
              onSearch={() => setSearching(t)}
              onChanged={reload}
            />
          ))}
        </div>
      )}

      {searching ? (
        <SearchModal
          transfer={searching}
          onClose={() => setSearching(null)}
          onPicked={async () => {
            setSearching(null);
            await reload();
          }}
        />
      ) : null}
    </div>
  );
}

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

function EmptyState({ tab }: { tab: Tab }) {
  return (
    <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-12 text-center">
      <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-500">
        {tab === "to_search" ? <Search size={24} /> : <Send size={24} />}
      </div>
      <h3 className="text-base font-bold text-surface-900">
        {tab === "to_search"
          ? "لا توجد طلبات تحتاج بحثاً عن مالك"
          : "لا توجد طلبات تحتاج تمريراً"}
      </h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
        تظهر هنا الطلبات الجديدة من مراكزك حالما تُنشأ.
      </p>
    </div>
  );
}

function RabeaRow({
  t,
  view,
  myId,
  onSearch,
  onChanged,
}: {
  t: Transfer;
  view: Tab;
  myId: number | null;
  onSearch: () => void;
  onChanged: () => void | Promise<void>;
}) {
  async function handleForward() {
    try {
      await forwardTransfer(t.id);
      toast.success("تم التمرير لمدير المالك");
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر التمرير");
    }
  }

  // Hint when the forwarding action would target a center in another rabea's branch.
  const sameBranch = myId !== null && t.owner_rabea_id === myId;

  return (
    <article className="relative overflow-hidden rounded-xl border border-surface-300 bg-white shadow-soft-green">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-amber-500" aria-hidden />
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-200 px-5 py-3.5">
        <div className="min-w-0">
          <div className="font-display text-[15px] font-bold text-surface-900">
            {t.item_name}
            <span className="ms-1 rounded-md bg-surface-100 px-1.5 py-0.5 text-[11px] font-mono font-bold text-surface-700">
              ×{t.quantity}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-surface-500">
            <span>
              من <b className="font-semibold text-surface-700">{t.requester_center_label}</b>
            </span>
            {t.owner_center_label ? (
              <>
                <span aria-hidden>→</span>
                <span>
                  إلى{" "}
                  <b className="font-semibold text-surface-700">{t.owner_center_label}</b>
                </span>
                {sameBranch ? (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand-700">
                    شعبتي
                  </span>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
        <StatusChip status={t.status} />
      </header>

      <div className="grid grid-cols-1 gap-3 px-5 py-3 md:grid-cols-2">
        {t.reason ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-surface-500">
              السبب
            </span>
            <span className="text-[12.5px] text-surface-700">{t.reason}</span>
          </div>
        ) : null}
        <div className="flex flex-col gap-0.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-surface-500">
            تاريخ الطلب
          </span>
          <span className="font-mono text-[12.5px] text-surface-700">
            {formatDate(t.created_at)}
          </span>
        </div>
      </div>

      <footer className="flex justify-end gap-2 border-t border-surface-200 bg-[#FAFCFB] px-5 py-3">
        {view === "to_search" ? (
          <button
            type="button"
            onClick={onSearch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-brand-700"
          >
            <Search size={13} /> بحث عن المركز المالك
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleForward()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-brand-700"
          >
            <Send size={13} /> تمرير لمدير المالك
          </button>
        )}
      </footer>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────
// Search modal — list centers with available stock + pick owner
// ─────────────────────────────────────────────────────────────

function SearchModal({
  transfer,
  onClose,
  onPicked,
}: {
  transfer: Transfer;
  onClose: () => void;
  onPicked: () => void | Promise<void>;
}) {
  const [data, setData] = useState<TransferSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    searchTransferOwners({
      catalog_item_id: transfer.catalog_item_id,
      quantity_needed: transfer.quantity,
      exclude_center_id: transfer.requester_center_id,
    })
      .then(setData)
      .catch((err) => {
        toast.error(err instanceof ApiRequestError ? err.message : "تعذّر البحث");
      })
      .finally(() => setLoading(false));
  }, [transfer.catalog_item_id, transfer.quantity, transfer.requester_center_id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function pick(hit: TransferSearchHit) {
    setSubmitting(hit.center_id);
    try {
      await selectTransferOwner(transfer.id, hit.center_id);
      toast.success("تم اختيار المركز المالك");
      await onPicked();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الإرسال");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="بحث عن المركز المالك"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[720px] max-h-[92vh] flex-col">
        <div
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
                <Search size={18} />
              </span>
              <div>
                <h3 className="font-display text-[17px] font-bold text-surface-900">
                  بحث: {transfer.item_name}
                </h3>
                <p className="text-[11.5px] text-surface-500">
                  المطلوب: {transfer.quantity} {transfer.item_unit} — المراكز ذات المخزون مرتّبة من الأكثر توفّراً
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-surface-300 bg-surface-50 text-surface-500 hover:border-red-500 hover:bg-red-50 hover:text-red-500"
            >
              <X size={14} />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-6 py-5">
            {loading ? (
              <p className="py-6 text-center text-xs text-surface-500">جارٍ البحث…</p>
            ) : !data || data.hits.length === 0 ? (
              <div className="rounded-xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-10 text-center">
                <p className="text-sm font-bold text-surface-900">لا يوجد مركز مالك للصنف حالياً</p>
                <p className="mx-auto mt-1 max-w-md text-xs text-surface-500">
                  لا توجد مراكز تملك «{transfer.item_name}» في المستودع حالياً. أبلغ المدير الطالب.
                </p>
              </div>
            ) : (
              data.hits.map((hit) => (
                <article
                  key={hit.center_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-300 bg-white px-4 py-3 shadow-soft-green"
                >
                  <div className="min-w-0">
                    <div className="font-display text-[14px] font-bold text-surface-900">
                      {hit.center_label}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-surface-500">
                      {hit.center_call_sign ? <span>{hit.center_call_sign}</span> : null}
                      <span>
                        متوفّر:{" "}
                        <b className="font-bold text-surface-900 font-mono">
                          {hit.quantity_available}
                        </b>{" "}
                        {data.item_unit}
                      </span>
                      {hit.quantity_available < transfer.quantity ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          أقل من المطلوب
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void pick(hit)}
                    disabled={submitting !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-3.5 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
                  >
                    {submitting === hit.center_id ? "جارٍ…" : "اختر هذا المركز"}
                  </button>
                </article>
              ))
            )}
          </div>

          <footer className="flex justify-end border-t border-surface-300 bg-white px-6 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 hover:bg-surface-50"
            >
              إغلاق
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
