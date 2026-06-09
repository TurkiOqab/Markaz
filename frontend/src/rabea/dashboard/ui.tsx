// Light Injaz-parity primitives for the Rabea control panel. These mirror the
// exact Tailwind tokens used by the Injaz dashboard (Button/PageHeader/StatCard/
// Badge) so the two panels look identical — kept as separate Rabea files so no
// Injaz component is touched. Design-only (mock data, no backend).

import { ChevronLeft } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentType, ReactNode } from "react";

type Tone = "neutral" | "brand" | "warning" | "danger" | "info";

const STRIPE: Record<Tone, string> = {
  neutral: "bg-surface-300",
  brand: "bg-brand-600",
  warning: "bg-amber-500",
  danger: "bg-red-600",
  info: "bg-blue-600",
};

const ICON_TONE: Record<Tone, string> = {
  neutral: "bg-surface-100 text-surface-900",
  brand: "bg-brand-50 text-brand-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-700",
  info: "bg-blue-50 text-blue-700",
};

const BADGE_TONE: Record<Tone, string> = {
  neutral: "bg-surface-100 text-surface-900 ring-surface-300",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-blue-50 text-blue-700 ring-blue-200",
};

export function RPageHeader({
  title,
  subtitle,
  icon: Icon,
  iconTone = "brand",
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: ComponentType<{ size?: number }>;
  iconTone?: Tone;
  actions?: ReactNode;
}) {
  return (
    <header className="space-y-3 pb-1">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {Icon ? (
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${ICON_TONE[iconTone]}`}
            >
              <Icon size={24} />
            </div>
          ) : null}
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-black tracking-tight text-surface-900">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1 truncate text-sm text-surface-500">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="h-1 w-20 rounded-full bg-gradient-to-l from-brand-500 to-brand-700" />
    </header>
  );
}

export function RButton({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
}) {
  const variants = {
    primary:
      "bg-gradient-to-l from-brand-500 to-brand-700 text-white shadow-soft-green hover:shadow-lift-green hover:brightness-105 disabled:from-brand-300 disabled:to-brand-400 disabled:shadow-none",
    secondary:
      "bg-white text-surface-900 border border-brand-200 hover:bg-brand-50 disabled:text-surface-500 disabled:border-surface-300",
    danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 disabled:bg-red-300",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function RBadge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${BADGE_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

/** Clickable stat/info card matching Injaz StatCard (white, rounded, soft-green
 *  shadow, lift on hover, top stripe). */
export function RCard({
  icon: Icon,
  iconTone = "brand",
  stripe = "neutral",
  title,
  subtitle,
  children,
  ctaLabel,
  onClick,
}: {
  icon: ComponentType<{ size?: number }>;
  iconTone?: Tone;
  stripe?: Tone;
  title: string;
  subtitle: string;
  children: ReactNode;
  ctaLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 text-right shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift-green focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[3px] ${STRIPE[stripe]}`}
      />
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ICON_TONE[iconTone]}`}
        >
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-base font-extrabold text-surface-900">
            {title}
          </h2>
          <p className="truncate text-xs text-surface-500">{subtitle}</p>
        </div>
      </div>
      <div className="mt-4 flex-1 text-sm text-surface-900">{children}</div>
      <span className="mt-4 inline-flex items-center gap-1 self-start text-sm font-bold text-brand-700 transition-colors group-hover:text-brand-500">
        {ctaLabel}
        <ChevronLeft
          size={16}
          aria-hidden="true"
          className="transition-transform duration-200 group-hover:-translate-x-1"
        />
      </span>
    </button>
  );
}
