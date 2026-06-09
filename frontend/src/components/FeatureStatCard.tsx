import type { ComponentType, ReactNode } from "react";

/**
 * "النمط المميّز" — the distinctive stat card from the إنجاز design system
 * (نظام تصميم إنجاز · القسم الخامس). Used for headline/status cards (e.g. takmeel):
 * a thin gradient top strip, a circular gradient icon, a faint decorative corner
 * circle, and a bold centered number. The tone follows the status colors from
 * the doc (أخضر مكتمل · كهرماني قيد الانتظار · أحمر حرج).
 */

export type FeatureTone = "complete" | "pending" | "critical" | "neutral";

const TONE: Record<FeatureTone, { strip: string; icon: string; circle: string }> = {
  // Saudi green ramp from the doc: #1B4332 / #2D6A4F / #52B788
  complete: { strip: "from-[#52B788] to-[#1B4332]", icon: "from-[#2D6A4F] to-[#1B4332]", circle: "bg-[#52B788]/10" },
  // Amber #C77D2E
  pending: { strip: "from-[#E0A455] to-[#C77D2E]", icon: "from-[#C77D2E] to-[#9A5F1F]", circle: "bg-[#C77D2E]/10" },
  // Red #A4373A
  critical: { strip: "from-[#C25E61] to-[#A4373A]", icon: "from-[#A4373A] to-[#7C2A2C]", circle: "bg-[#A4373A]/10" },
  // Muted green for non-status tiles
  neutral: { strip: "from-[#9BB39B] to-[#2D6A4F]", icon: "from-[#6E8B82] to-[#2D6A4F]", circle: "bg-[#2D6A4F]/10" },
};

interface Props {
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  icon: ComponentType<{ size?: number }>;
  tone?: FeatureTone;
}

export function FeatureStatCard({ label, value, sublabel, icon: Icon, tone = "neutral" }: Props) {
  const t = TONE[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#D7E2DB] bg-white p-5 text-center shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green">
      {/* شريط علوي متدرّج رفيع */}
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-l ${t.strip}`} />
      {/* زاوية زخرفية خفيفة (دائرة شفافة) */}
      <div className={`pointer-events-none absolute -end-8 -top-8 h-28 w-28 rounded-full ${t.circle}`} aria-hidden />
      {/* أيقونة دائرية بتدرّج لوني */}
      <div
        className={`relative z-10 mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br ${t.icon} text-white shadow-md`}
      >
        <Icon size={24} />
      </div>
      <p className="relative z-10 text-sm font-semibold text-surface-500">{label}</p>
      <p className="relative z-10 mt-1 text-4xl font-black tabular-nums tracking-tight text-surface-900">
        {value}
      </p>
      {sublabel ? <p className="relative z-10 mt-1 text-xs text-surface-500">{sublabel}</p> : null}
    </div>
  );
}
