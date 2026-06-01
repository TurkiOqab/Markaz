import type { ButtonHTMLAttributes } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
}

// نظام تصميم إنجاز · 3 أنواع فقط: أساسي (الأخضر المتوسط #2D6A4F · g-mid، يغمق للعميق
// #1B4332 عند التمرير) / ثانوي (أبيض بحد أخضر) / حرج (أحمر). هيكس حرفي ليطابق التصميم
// بالضبط ولا يتأثّر بأي قيمة token قديمة.
const variants = {
  primary:
    "bg-[#2D6A4F] text-white shadow-soft-green hover:bg-[#1B4332] disabled:bg-brand-300 disabled:shadow-none",
  secondary:
    "bg-white text-brand-700 border border-brand-700 hover:bg-brand-50 disabled:text-surface-500 disabled:border-surface-300",
  danger:
    "bg-red-600 text-white shadow-sm hover:bg-red-700 disabled:bg-red-300",
};

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  className = "",
  children,
  ...rest
}: Props) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...rest}
    >
      {loading ? "..." : children}
    </button>
  );
}
