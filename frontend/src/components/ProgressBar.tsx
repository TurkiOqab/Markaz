type Tone = "success" | "warning" | "danger";

const FILL: Record<Tone, string> = {
  success: "bg-brand-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
};

/** A thin visual bar (0–100%). Used for consumables stock and cylinder pressure. */
export function ProgressBar({ percent, tone }: { percent: number; tone: Tone }) {
  const w = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-200">
      <div
        className={`h-full rounded-full transition-all duration-300 ${FILL[tone]}`}
        style={{ width: `${w}%` }}
      />
    </div>
  );
}
