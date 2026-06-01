import { today } from "../../lib/clock";
import { WelcomeTopBar } from "./WelcomeTopBar";

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (s: string) => s.replace(/\d/g, (d) => AR[Number(d)]);
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function longDate(d: Date): string {
  return `${DAYS[d.getDay()]} · ${ar(String(d.getDate()))} ${MONTHS[d.getMonth()]} ${ar(String(d.getFullYear()))}`;
}

/**
 * Operations-division header pinned to the top of the viewport. Wraps the
 * shared WelcomeTopBar in a full-width sticky bar with its own backdrop so
 * content scrolls underneath it. Used on the non-welcome operations pages.
 */
export function OperationsStickyHeader({ dateLabel }: { dateLabel?: string }) {
  const label = dateLabel ?? longDate(today());
  return (
    <div className="sticky top-0 z-30 border-b border-[rgba(245,241,230,.08)] bg-[#061a10]/85 backdrop-blur-md">
      <div className="mx-auto w-full max-w-[1280px] px-7 py-3 max-[560px]:px-4">
        <WelcomeTopBar dateLabel={label} />
      </div>
    </div>
  );
}
