import { CalendarDays, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import {
  deleteLeave,
  listEmployeeLeaves,
  notifyLeavesChanged,
} from "../../../api/leaves";
import { listTeams } from "../../../api/teams";
import { Button } from "../../../components/Button";
import { EmptyState } from "../../../components/EmptyState";
import { Loader } from "../../../components/Loader";
import { ANNUAL_QUOTA, leaveBadgeClasses } from "../../../constants/leaves";
import type { Leave, LeaveSummary, Team } from "../../../types/models";
import { LeaveFormModal } from "./LeaveFormModal";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function daysSince(iso: string): number {
  const d = new Date(iso);
  const ms = Date.now() - d.getTime();
  return Math.max(0, Math.round(ms / 86400000));
}

export function LeavesTab({ employeeId }: { employeeId: number }) {
  const [items, setItems] = useState<Leave[]>([]);
  const [summary, setSummary] = useState<LeaveSummary | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Leave | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await listEmployeeLeaves(employeeId);
      setItems(res.items);
      setSummary(res.summary);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل الإجازات");
    }
  }, [employeeId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      reload(),
      listTeams().then((r) => active && setTeams(r.items)),
    ])
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reload]);

  async function handleDelete(leave: Leave) {
    if (!window.confirm(`هل تريد حذف إجازة ${leave.type} (${leave.days} يوم)؟`))
      return;
    try {
      await deleteLeave(employeeId, leave.id);
      toast.success("تم الحذف");
      notifyLeavesChanged();
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر الحذف");
    }
  }

  if (loading) return <Loader />;

  const remaining = summary?.annual_remaining ?? ANNUAL_QUOTA;
  const used = summary?.annual_used ?? 0;
  const pct = Math.min(100, Math.round((used / ANNUAL_QUOTA) * 100));
  const lowBalance = remaining <= 5;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
          <div
            className={`absolute inset-x-0 top-0 h-[3px] ${
              lowBalance ? "bg-rose-500" : "bg-brand-500"
            }`}
          />
          <p className="text-[10px] font-bold uppercase tracking-wider text-surface-500">
            رصيد الإجازة الاعتيادية
          </p>
          <p className="mt-1 text-3xl font-black tabular-nums text-surface-900">
            {remaining}
            <span className="ms-1 text-xs font-bold text-surface-500">
              / {ANNUAL_QUOTA} يوم
            </span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-200">
            <div
              className={`h-full ${lowBalance ? "bg-rose-500" : "bg-brand-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-surface-500">
            مُستخدم: {used} يوم
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-rose-400" />
          <p className="text-[10px] font-bold uppercase tracking-wider text-surface-500">
            أيام الإجازة المرضية هذه السنة
          </p>
          <p className="mt-1 text-3xl font-black tabular-nums text-surface-900">
            {summary?.sick_days_this_year ?? 0}
            <span className="ms-1 text-xs font-bold text-surface-500">يوم</span>
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-amber-500" />
          <p className="text-[10px] font-bold uppercase tracking-wider text-surface-500">
            آخر إجازة اعتيادية
          </p>
          {summary?.last_annual_leave ? (
            <>
              <p className="mt-1 text-base font-extrabold text-surface-900">
                {formatDate(summary.last_annual_leave.start_date)}
              </p>
              <p className="text-xs text-surface-500">
                مدة {summary.last_annual_leave.days} يوم — منذ{" "}
                <b className="tabular-nums text-amber-700">
                  {daysSince(summary.last_annual_leave.start_date)}
                </b>{" "}
                يوم
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm font-bold text-brand-700">لم يأخذ إجازة اعتيادية بعد</p>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}>
          <Plus size={16} />
          تسجيل إجازة
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="لا توجد إجازات مسجّلة"
          description="ابدأ بتسجيل أول إجازة"
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-sm">
              <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                <tr>
                  <th className="px-4 py-3 text-xs font-bold">النوع</th>
                  <th className="px-4 py-3 text-xs font-bold">من</th>
                  <th className="px-4 py-3 text-xs font-bold">إلى</th>
                  <th className="px-4 py-3 text-xs font-bold">الأيام</th>
                  <th className="px-4 py-3 text-xs font-bold">السبب / ملاحظات</th>
                  <th className="px-4 py-3 text-xs font-bold">عودة</th>
                  <th className="px-4 py-3 text-xs font-bold">التقرير</th>
                  <th className="px-4 py-3 text-xs font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {items.map((lv) => (
                  <tr key={lv.id} className="transition-colors hover:bg-brand-50">
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${leaveBadgeClasses(
                          lv.type,
                        )}`}
                      >
                        {lv.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-surface-900">
                      {formatDate(lv.start_date)}
                    </td>
                    <td className="px-4 py-3 text-surface-900">
                      {formatDate(lv.end_date)}
                    </td>
                    <td className="px-4 py-3 font-extrabold tabular-nums text-surface-900">
                      {lv.days}
                    </td>
                    <td className="px-4 py-3 text-surface-500">
                      {lv.reason ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-surface-500">
                      {lv.type === "مرضية" ? (
                        lv.return_team_name ? (
                          <span className="font-bold text-brand-700">
                            عاد مع: {lv.return_team_name}
                          </span>
                        ) : (
                          <span className="text-amber-600">لم يحدد بعد</span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-surface-500">
                      {lv.type === "مرضية" ? (
                        lv.report_path ? (
                          <a
                            href={lv.report_path}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
                          >
                            <FileText size={12} />
                            عرض
                          </a>
                        ) : (
                          <span className="text-surface-400">—</span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditing(lv)}
                          className="inline-flex items-center gap-1 rounded-xl border border-surface-300 bg-white px-2.5 py-1.5 text-xs font-bold text-surface-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <Pencil size={12} />
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(lv)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-50"
                        >
                          <Trash2 size={12} />
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <LeaveFormModal
        open={creating}
        employeeId={employeeId}
        leave={null}
        teams={teams}
        annualUsed={used}
        onClose={() => setCreating(false)}
        onSaved={reload}
      />
      <LeaveFormModal
        open={editing !== null}
        employeeId={employeeId}
        leave={editing}
        teams={teams}
        annualUsed={used}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
    </div>
  );
}
