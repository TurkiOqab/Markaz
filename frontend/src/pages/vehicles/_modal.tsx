import { X } from "lucide-react";
import { useEffect } from "react";
import type { ReactNode } from "react";

/**
 * Modal shell matching the vehicle handoff: gradient top strip + colored icon
 * badge + title/subtitle + a floating «×» chip just outside the modal's
 * top-end corner. The footer is rendered by the caller (so it can stick its
 * own form actions there).
 */
export function VehicleModalShell({
  open,
  onClose,
  title,
  subtitle,
  iconTone,
  icon,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  iconTone: "brand" | "amber" | "red";
  icon: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const iconCls =
    iconTone === "amber"
      ? "bg-amber-50 text-amber-500"
      : iconTone === "red"
        ? "bg-red-50 text-red-500"
        : "bg-brand-50 text-brand-500";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div className="flex w-full max-w-[760px] max-h-[92vh] flex-col">
        <div
          className="flex max-h-[92vh] min-h-0 flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header — colored icon + title on the start side, close-X on the
              end side (left in RTL), matching the handoff modal. */}
          <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
            <span className="veh-hero-strip absolute inset-x-0 top-0 h-[3px]" aria-hidden />
            <div className="flex min-w-0 items-center gap-3">
              <span className={`grid h-9 w-9 flex-none place-items-center rounded-lg ${iconCls}`}>
                {icon}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[17px] font-bold text-surface-900">{title}</h3>
                {subtitle ? (
                  <div className="mt-0.5 text-[11.5px] text-surface-500">{subtitle}</div>
                ) : null}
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

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

          <footer className="border-t border-surface-300 bg-white px-6 py-3.5">
            {footer}
          </footer>
        </div>
      </div>
    </div>
  );
}

/** Shared input class for form fields inside the vehicle modals. */
export const vehInputCls =
  "w-full rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 placeholder:text-surface-500/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50";

/** Label + input wrapper with optional asterisk + hint. */
export function VehField({
  label,
  required,
  hint,
  wrapClass = "",
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  wrapClass?: string;
  children: ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${wrapClass}`}>
      <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-surface-700">
        {label}
        {required ? <span className="font-bold text-red-500">*</span> : null}
        {hint ? (
          <span className="ms-auto text-[10.5px] font-normal text-surface-500">{hint}</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}
