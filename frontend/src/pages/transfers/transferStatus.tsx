import type { TransferStatus } from "../../types/transfers";

/** Arabic label per backend status. Single source of truth for the UI. */
const LABELS: Record<TransferStatus, string> = {
  pending_rabea_search: "تم رفع الطلب",
  pending_owner_rabea: "بانتظار ربيع المالك",
  pending_owner_manager: "بانتظار مدير المالك",
  rejected: "مرفوض",
  approved: "موافق — قيد التجهيز",
  preparing: "قيد التجهيز",
  in_transit: "في الطريق",
  received: "مُستلم",
  completed: "مكتمل",
  cancelled: "ملغي",
};

export function statusLabel(s: TransferStatus): string {
  return LABELS[s] ?? s;
}

/** Tailwind classes for the status pill — pulled from the design tokens. */
export function statusChipClass(s: TransferStatus): string {
  switch (s) {
    case "pending_rabea_search":
    case "pending_owner_rabea":
    case "pending_owner_manager":
      return "bg-amber-50 text-amber-700 border-amber-100";
    case "approved":
    case "preparing":
    case "in_transit":
      return "bg-blue-50 text-blue-700 border-blue-100";
    case "received":
      return "bg-brand-50 text-brand-700 border-brand-100";
    case "completed":
      return "bg-brand-50 text-brand-700 border-brand-100";
    case "rejected":
      return "bg-red-50 text-red-700 border-red-100";
    case "cancelled":
      return "bg-surface-100 text-surface-500 border-surface-300";
  }
}

export function StatusChip({ status }: { status: TransferStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusChipClass(status)}`}
    >
      {statusLabel(status)}
    </span>
  );
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
