import { ChevronLeft, ChevronRight, ClipboardList, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { RButton, RPageHeader } from "./ui";
import {
  ar,
  CENTERS,
  DOCUMENTERS,
  type DayDetails,
  MONTHS,
  OFFICERS,
  REF_MONTH,
  REF_YEAR,
  seedDetails,
  SUPERVISORS,
  TODAY_DOM,
  WEEK_DAYS,
} from "./rollCallMock";

const DAYS_IN_MONTH = 31; // May 2026
const FIRST_WEEKDAY = new Date(REF_YEAR, REF_MONTH, 1).getDay(); // 0 = Sunday

function shortOf(full: string): string {
  const o = OFFICERS.find((x) => x.full === full);
  return o ? o.short : full.split(" ").slice(-1)[0];
}
function weekdayName(dom: number): string {
  return WEEK_DAYS[new Date(REF_YEAR, REF_MONTH, dom).getDay()];
}
function isWeekend(dom: number): boolean {
  const wd = new Date(REF_YEAR, REF_MONTH, dom).getDay();
  return wd === 5 || wd === 6; // Fri / Sat
}

const SELECT =
  "w-full rounded-xl border border-surface-300 bg-white px-3 py-2 text-sm text-surface-900 outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-surface-100 disabled:text-surface-500";
const FIELD_CARD =
  "rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green";
const FIELD_LABEL =
  "mb-2 flex items-center gap-2 text-sm font-extrabold text-surface-900";
const HINT = "mt-2 text-xs text-surface-500";

export function RabeaRollCallPage() {
  const allDays = useMemo(
    () => Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1),
    [],
  );
  const [details, setDetails] = useState<Record<number, DayDetails>>(() =>
    Object.fromEntries(allDays.map((d) => [d, seedDetails(d)])),
  );
  const [selected, setSelected] = useState(TODAY_DOM);
  const [monthOpen, setMonthOpen] = useState(false);

  const readOnly = selected < TODAY_DOM; // past days are read-only
  const cur = details[selected];

  function patch(p: Partial<DayDetails>) {
    setDetails((m) => ({ ...m, [selected]: { ...m[selected], ...p } }));
  }
  function addSupervisor(name: string) {
    if (!name || cur.supervisors.includes(name)) return;
    patch({ supervisors: [...cur.supervisors, name] });
  }
  function removeSupervisor(name: string) {
    patch({ supervisors: cur.supervisors.filter((s) => s !== name) });
  }

  const availableSupervisors = SUPERVISORS.filter(
    (s) => !cur.supervisors.includes(s),
  );

  return (
    <div className="space-y-5">
      <RPageHeader
        title="جدول الاستلام"
        subtitle="إدارة الاستلامات الشهرية والتعيينات"
        icon={ClipboardList}
        iconTone="brand"
      />

      {/* ---- Calendar ---- */}
      <section className="overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200 bg-surface-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-surface-900">
              📅 شهر {MONTHS[REF_MONTH]} {ar(REF_YEAR)}
            </span>
            <button
              type="button"
              aria-label="الشهر السابق"
              className="rounded-lg border border-surface-300 bg-white p-1.5 text-surface-500 transition-colors hover:bg-brand-50 hover:text-brand-700"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="الشهر التالي"
              className="rounded-lg border border-surface-300 bg-white p-1.5 text-surface-500 transition-colors hover:bg-brand-50 hover:text-brand-700"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <RButton type="button" variant="secondary" className="!py-1.5">
              <Plus size={14} aria-hidden="true" />
              إضافة تعيين
            </RButton>
            <RButton
              type="button"
              variant="primary"
              className="!py-1.5"
              onClick={() => setMonthOpen(true)}
            >
              تعيين شهري
            </RButton>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-px bg-surface-200 text-center text-xs font-bold text-surface-500">
          {WEEK_DAYS.map((w) => (
            <div key={w} className="bg-surface-100 py-2">
              {w}
            </div>
          ))}
          {Array.from({ length: FIRST_WEEKDAY }).map((_, i) => (
            <div key={`b${i}`} className="bg-white py-6" />
          ))}
          {allDays.map((dom) => {
            const isToday = dom === TODAY_DOM;
            const isSel = dom === selected;
            const past = dom < TODAY_DOM;
            return (
              <button
                key={dom}
                type="button"
                onClick={() => setSelected(dom)}
                className={`flex min-h-[64px] flex-col items-center gap-1 py-2 text-center transition-colors ${
                  isWeekend(dom) ? "bg-surface-50" : "bg-white"
                } ${past ? "opacity-60" : ""} hover:bg-brand-50 ${
                  isSel ? "ring-2 ring-inset ring-brand-500" : ""
                } ${isToday ? "outline outline-2 -outline-offset-2 outline-brand-600" : ""}`}
              >
                <span
                  className={`text-sm font-bold ${
                    isToday ? "text-brand-700" : "text-surface-900"
                  }`}
                >
                  {ar(dom)}
                </span>
                <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                  {shortOf(details[dom].officer)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ---- Selected day details ---- */}
      <section className="space-y-4">
        <h2 className="text-lg font-black text-surface-900">
          📋 تفاصيل استلام: {weekdayName(selected)} {ar(selected)}{" "}
          {MONTHS[REF_MONTH]} {ar(REF_YEAR)}
          {readOnly ? (
            <span className="ms-2 align-middle text-xs font-bold text-surface-500">
              (للقراءة فقط — يوم سابق)
            </span>
          ) : null}
        </h2>

        <div className={FIELD_CARD}>
          <div className={FIELD_LABEL}>👮 ضابط الاستلام</div>
          <select
            className={SELECT}
            value={cur.officer}
            disabled={readOnly}
            onChange={(e) => patch({ officer: e.target.value })}
          >
            {OFFICERS.map((o) => (
              <option key={o.full} value={o.full}>
                {o.full}
              </option>
            ))}
          </select>
          <p className={HINT}>نوبة: أيام الأسبوع ({ar(2)} ظ - {ar(8)} ص)</p>
        </div>

        <div className={FIELD_CARD}>
          <div className={FIELD_LABEL}>📝 الموثّق المستلم</div>
          <select
            className={SELECT}
            value={cur.documenter}
            disabled={readOnly}
            onChange={(e) => patch({ documenter: e.target.value })}
          >
            {DOCUMENTERS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className={FIELD_CARD}>
          <div className={FIELD_LABEL}>👨‍✈️ مجموعة الإشراف</div>
          <ul className="space-y-2">
            {cur.supervisors.map((s) => (
              <li
                key={s}
                className="flex items-center justify-between rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-surface-900"
              >
                <span>• {s}</span>
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() => removeSupervisor(s)}
                    className="text-xs font-bold text-red-600 transition-colors hover:text-red-700"
                  >
                    حذف
                  </button>
                ) : null}
              </li>
            ))}
            {cur.supervisors.length === 0 ? (
              <li className="text-sm text-surface-500">لا يوجد أعضاء</li>
            ) : null}
          </ul>
          {!readOnly && availableSupervisors.length > 0 ? (
            <div className="mt-3 flex items-center gap-2">
              <select
                className={SELECT}
                value=""
                onChange={(e) => addSupervisor(e.target.value)}
                aria-label="إضافة عضو إشراف"
              >
                <option value="">+ إضافة عضو…</option>
                {availableSupervisors.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <div className={FIELD_CARD}>
          <div className={FIELD_LABEL}>🎯 مركز الزيارة المفاجئة (اختياري)</div>
          <select
            className={SELECT}
            value={cur.visitCenter}
            disabled={readOnly}
            onChange={(e) => patch({ visitCenter: e.target.value })}
          >
            <option value="">— بدون تحديد —</option>
            {CENTERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <p className={HINT}>
            ℹ️ إذا تركت الحقل فارغ، النظام يختار عشوائياً
          </p>
        </div>

        <div className={FIELD_CARD}>
          <div className={FIELD_LABEL}>💬 رسالة لضابط الاستلام (اختياري)</div>
          <textarea
            className={`${SELECT} min-h-[88px] resize-y leading-relaxed`}
            value={cur.message}
            disabled={readOnly}
            onChange={(e) => patch({ message: e.target.value })}
            placeholder="اكتب رسالة تظهر للضابط في صفحته الترحيبية…"
          />
          <p className={HINT}>ℹ️ ستظهر للضابط في صفحته الترحيبية</p>
        </div>

        {!readOnly ? (
          <div className="flex items-center justify-end gap-2.5">
            <RButton
              type="button"
              variant="secondary"
              onClick={() => patch(seedDetails(selected))}
            >
              إلغاء
            </RButton>
            <RButton type="button" variant="primary">
              حفظ التغييرات
            </RButton>
          </div>
        ) : null}
      </section>

      {monthOpen ? (
        <MonthlyAssignModal
          details={details}
          onClose={() => setMonthOpen(false)}
          onSave={(officersByDom) => {
            setDetails((m) => {
              const next = { ...m };
              for (const [d, full] of Object.entries(officersByDom)) {
                next[Number(d)] = { ...next[Number(d)], officer: full };
              }
              return next;
            });
            setMonthOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function MonthlyAssignModal({
  details,
  onClose,
  onSave,
}: {
  details: Record<number, DayDetails>;
  onClose: () => void;
  onSave: (officersByDom: Record<number, string>) => void;
}) {
  const days = Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1);
  const [draft, setDraft] = useState<Record<number, string>>(() =>
    Object.fromEntries(days.map((d) => [d, details[d].officer])),
  );

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تعيين الجدول الشهري"
        className="flex max-h-[85vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-lift-green"
      >
        <div className="flex items-center justify-between border-b border-surface-200 px-5 py-4">
          <h3 className="text-base font-extrabold text-surface-900">
            📅 تعيين ضباط الاستلام لشهر {MONTHS[REF_MONTH]} {ar(REF_YEAR)}
          </h3>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="rounded-lg p-1 text-surface-500 transition-colors hover:bg-surface-100 hover:text-surface-900"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
          {days.map((d) => (
            <div key={d} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm text-surface-900">
                {ar(d)} {MONTHS[REF_MONTH]} ({weekdayName(d)})
              </span>
              <select
                className={SELECT}
                value={draft[d]}
                onChange={(e) =>
                  setDraft((x) => ({ ...x, [d]: e.target.value }))
                }
              >
                {OFFICERS.map((o) => (
                  <option key={o.full} value={o.full}>
                    {o.full}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <p className="pt-2 text-xs text-surface-500">
            💡 ملاحظة: الموثّق ومجموعة الإشراف يضافون لاحقاً لكل يوم بشكل منفصل.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-surface-200 px-5 py-4">
          <RButton type="button" variant="secondary" onClick={onClose}>
            إلغاء
          </RButton>
          <RButton type="button" variant="primary" onClick={() => onSave(draft)}>
            حفظ الجدول الشهري
          </RButton>
        </div>
      </div>
    </div>
  );
}
