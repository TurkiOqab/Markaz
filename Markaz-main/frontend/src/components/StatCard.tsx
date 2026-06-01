import type { ComponentType, ReactNode } from "react";

interface Props {
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  icon: ComponentType<{ size?: number }>;
  tone?: "neutral" | "brand" | "warning" | "danger" | "info";
}

// شريط علوي صلب 2px + أيقونة بدرجات `.qc` من ملف التصميم بالحرف:
// ok=g-success/g-mid · warn=amber · crit=red · default/neutral=g-mid · info=فيروزي (إنقاذ).
const tones = {
  neutral: { bg: "bg-[#EAF3EE]", fg: "text-[#2D6A4F]", strip: "bg-[#2D6A4F]" },
  brand:   { bg: "bg-[#EAF3EE]", fg: "text-[#2D6A4F]", strip: "bg-[#52B788]" },
  warning: { bg: "bg-[#F8E8D3]", fg: "text-[#C77D2E]", strip: "bg-[#C77D2E]" },
  danger:  { bg: "bg-[#F7E3E4]", fg: "text-[#A4373A]", strip: "bg-[#A4373A]" },
  info:    { bg: "bg-teal-50",   fg: "text-teal-700",  strip: "bg-teal-600" },
};

export function StatCard({ label, value, sublabel, icon: Icon, tone = "neutral" }: Props) {
  const t = tones[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green hover:border-brand-300">
      <div className={`absolute inset-x-0 top-0 h-0.5 ${t.strip}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-surface-500">{label}</p>
          <p className="mt-2 text-4xl font-black tabular-nums tracking-tight text-surface-900">
            {value}
          </p>
          {sublabel ? <p className="mt-1 text-xs text-surface-500">{sublabel}</p> : null}
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${t.bg} ${t.fg}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}
