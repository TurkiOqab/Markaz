import { ArrowLeft, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { currentWeekTraining } from "../lib/trainingSchedule";

const DAY_NAMES = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** Dashboard card showing this week's training (shared topic + days), styled to the
 *  إنجاز handoff "بطاقة التدريب": gold strip + gold pico icon + inline week tag +
 *  day chips (current day green with a gold dot) + equipment line. Whole card links. */
export function TrainingWeekCard() {
  const wk = currentWeekTraining();
  const now = new Date();
  const todayName = DAY_NAMES[now.getDay()];
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const weekNo = Math.ceil(
    ((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7,
  );
  const weekLabel = weekNo.toLocaleString("ar-EG");

  return (
    <Link
      to="/training"
      className="group relative block h-full overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift-green"
    >
      {/* شريط علوي ذهبي (نظام تصميم إنجاز · بطاقة التدريب) */}
      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-[#b08d57] to-[#c8aa7a] opacity-90" />

      <header className="relative z-10 mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f4ecdc] text-[#b08d57]">
            <Target size={18} />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-surface-900">تدريب الأسبوع</h3>
            <p className="text-[11px] text-surface-500">الموضوع المقرَّر · جدول الأيام · الأجهزة المطلوبة</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold text-[#2D6A4F]">
          عرض التدريب
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
        </span>
      </header>

      <p className="relative z-10 mb-3.5 text-sm leading-relaxed text-surface-900">
        <span className="me-1.5 inline-block rounded-md border border-brand-100 bg-brand-50 px-2 py-0.5 text-[11.5px] font-bold text-brand-700">
          الأسبوع {weekLabel}
        </span>
        {wk.topic.title} — {wk.topic.details}
      </p>

      <div className="relative z-10 mb-3.5 flex flex-wrap gap-1.5">
        {wk.slots.map((s, i) => {
          const isCur = s.day === todayName;
          return (
            <span
              key={i}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                isCur
                  ? "border-[#2D6A4F] bg-[#2D6A4F] text-white"
                  : "border-surface-300 bg-[#fafcfb] text-surface-700"
              }`}
            >
              {isCur ? <span className="h-[5px] w-[5px] rounded-full bg-[#b08d57]" /> : null}
              {s.day} {s.dateLabel}
              {s.type === "لياقة" ? " · لياقة" : ""}
            </span>
          );
        })}
      </div>

      {wk.topic.equipment.length > 0 ? (
        <p className="relative z-10 border-t border-dashed border-surface-300 pt-3 text-[11.5px] leading-relaxed text-surface-500">
          <b className="font-semibold text-surface-700">الأجهزة:</b> {wk.topic.equipment.join(" · ")}
        </p>
      ) : null}
    </Link>
  );
}
