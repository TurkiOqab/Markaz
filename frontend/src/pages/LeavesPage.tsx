import {
  CalendarDays,
  Check,
  Paperclip,
  Plus,
  RotateCcw,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import { listEmployees } from "../api/employees";
import {
  createLeave,
  LEAVES_CHANGED_EVENT,
  listActiveLeaves,
  listLeavePriority,
  listSickReturnsToday,
  notifyLeavesChanged,
  updateLeave,
  uploadLeaveReport,
} from "../api/leaves";
import { listTeams } from "../api/teams";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { Loader } from "../components/Loader";
import { Modal } from "../components/Modal";
import { PageHeader } from "../components/PageHeader";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import {
  ANNUAL_QUOTA,
  LEAVE_TYPES,
  leaveBadgeClasses,
  leaveBarColor,
} from "../constants/leaves";
import { todayIso } from "../lib/clock";
import type {
  EmployeeSummary,
  Leave,
  LeavePriorityRow,
  LeaveType,
  SickReturnRow,
  Team,
} from "../types/models";

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function LeavesPage() {
  const [priority, setPriority] = useState<LeavePriorityRow[]>([]);
  const [returns, setReturns] = useState<SickReturnRow[]>([]);
  const [active, setActive] = useState<Leave[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamFilter, setTeamFilter] = useState("");
  const [search, setSearch] = useState("");
  const [returnEdits, setReturnEdits] = useState<Record<number, string>>({});
  const [confirming, setConfirming] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [p, r, a] = await Promise.all([
        listLeavePriority({
          team_id: teamFilter ? Number(teamFilter) : undefined,
          q: search || undefined,
        }),
        listSickReturnsToday(),
        listActiveLeaves(),
      ]);
      setPriority(p.items);
      setReturns(r.items);
      setActive(a.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر التحميل");
    }
  }, [teamFilter, search]);

  useEffect(() => {
    let active = true;
    Promise.all([
      reload(),
      listTeams().then((r) => active && setTeams(r.items)),
      listEmployees({ page: 1, page_size: 200 }).then(
        (r) => active && setEmployees(r.items),
      ),
    ])
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    const onChange = () => reload();
    window.addEventListener(LEAVES_CHANGED_EVENT, onChange);
    return () => {
      active = false;
      window.removeEventListener(LEAVES_CHANGED_EVENT, onChange);
    };
  }, [reload]);

  async function handleConfirmReturn(row: SickReturnRow) {
    const teamIdRaw =
      returnEdits[row.leave_id] ??
      (row.return_team_id != null
        ? String(row.return_team_id)
        : row.suggested_return_team_id != null
          ? String(row.suggested_return_team_id)
          : "");
    if (!teamIdRaw) {
      toast.error("اختر الفرقة المستلمة قبل التأكيد");
      return;
    }
    setConfirming(row.leave_id);
    try {
      await updateLeave(row.employee_id, row.leave_id, {
        return_team_id: Number(teamIdRaw),
      });
      toast.success(`تم تأكيد عودة ${row.employee_name}`);
      notifyLeavesChanged();
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر التأكيد");
    } finally {
      setConfirming(null);
    }
  }

  const longestWaiter = useMemo(() => priority[0] ?? null, [priority]);
  const teamOptions = useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name })),
    [teams],
  );

  if (loading) return <Loader fullPage />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="الإجازات"
        subtitle="رصد الإجازات وعودة المرضية وترتيب الأحقية"
        icon={CalendarDays}
        iconTone="brand"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} />
            تسجيل إجازة
          </Button>
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          tone="info"
          label="حالياً في إجازة"
          value={active.length}
          unit="موظف"
        />
        <StatCard
          tone="warning"
          label="عائدون من مرضية اليوم"
          value={returns.length}
          unit="موظف"
        />
        <StatCard
          tone="brand"
          label="أعلى أحقية"
          value={
            longestWaiter
              ? longestWaiter.days_since_last_leave ?? null
              : null
          }
          valueText={
            longestWaiter
              ? longestWaiter.days_since_last_leave == null
                ? "لم يأخذ قط"
                : null
              : "—"
          }
          unit={
            longestWaiter && longestWaiter.days_since_last_leave != null
              ? "يوم"
              : undefined
          }
          subline={longestWaiter?.name}
        />
      </section>

      {returns.length > 0 ? (
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-surface-900">
            عائدون من إجازة مرضية اليوم
          </h2>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {returns.map((row) => {
              const editValue =
                returnEdits[row.leave_id] ??
                (row.return_team_id != null
                  ? String(row.return_team_id)
                  : row.suggested_return_team_id != null
                    ? String(row.suggested_return_team_id)
                    : "");
              return (
                <div
                  key={row.leave_id}
                  className="relative overflow-hidden rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-soft-green"
                >
                  <div className="absolute inset-x-0 top-0 h-[3px] bg-amber-500" />
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        عودة من مرضية
                      </p>
                      <Link
                        to={`/employees/${row.employee_id}`}
                        className="mt-1 block text-base font-extrabold text-surface-900 hover:text-brand-700"
                      >
                        {row.employee_name}
                      </Link>
                      <p className="text-[11px] text-surface-500">
                        من{" "}
                        <b className="text-surface-900">
                          {row.original_team_name ?? "—"}
                        </b>{" "}
                        ← انتهت {formatDate(row.end_date)}
                      </p>
                    </div>
                    {row.return_team_name ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
                        <Check size={12} />
                        تم التأكيد
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-[180px] flex-1">
                      <SelectField
                        label="الفرقة المستلمة"
                        value={editValue}
                        onChange={(e) =>
                          setReturnEdits((prev) => ({
                            ...prev,
                            [row.leave_id]: e.target.value,
                          }))
                        }
                        options={teamOptions}
                        placeholder={
                          row.suggested_return_team_name
                            ? `مقترح: ${row.suggested_return_team_name}`
                            : "اختر الفرقة"
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConfirmReturn(row)}
                      disabled={confirming === row.leave_id}
                      className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                    >
                      <Check size={14} />
                      تأكيد العودة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {active.length > 0 ? (
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-surface-900">
            إجازات جارية اليوم
            <span className="ms-2 text-xs font-bold text-surface-500">
              ({active.length})
            </span>
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {active.map((lv) => (
              <ActiveLeaveCard key={lv.id} leave={lv} />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-extrabold text-surface-900">
            ترتيب الأحقية بالإجازة الاعتيادية
            <span className="ms-2 text-xs font-bold text-surface-500">
              ({priority.length})
            </span>
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-44">
              <SelectField
                label="الفرقة"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                options={teamOptions}
                placeholder="كل الفرق"
              />
            </div>
            <div className="w-44">
              <TextField
                label="بحث"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="اسم أو رقم وطني"
              />
            </div>
            {(teamFilter || search) && (
              <button
                type="button"
                onClick={() => {
                  setTeamFilter("");
                  setSearch("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-surface-300 bg-white px-3 py-2 text-xs font-bold text-surface-500 transition-colors hover:bg-surface-100"
              >
                <RotateCcw size={12} />
                مسح
              </button>
            )}
          </div>
        </div>

        {priority.length === 0 ? (
          <EmptyState
            icon={Users}
            title="لا توجد نتائج"
            description="جرّب تعديل الفلاتر"
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-right text-sm">
                <thead className="border-b border-surface-200 bg-surface-100 text-surface-500">
                  <tr>
                    <th className="px-3 py-3 text-xs font-bold">#</th>
                    <th className="px-3 py-3 text-xs font-bold">الاسم</th>
                    <th className="px-3 py-3 text-xs font-bold">الرتبة</th>
                    <th className="px-3 py-3 text-xs font-bold">الفرقة</th>
                    <th className="px-3 py-3 text-xs font-bold">آخر إجازة اعتيادية</th>
                    <th className="px-3 py-3 text-xs font-bold">منذ</th>
                    <th className="px-3 py-3 text-xs font-bold">المتبقي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {priority.map((row, idx) => {
                    const top5 = idx < 5;
                    return (
                      <tr
                        key={row.employee_id}
                        className={`transition-colors hover:bg-brand-100 ${
                          top5 ? "bg-brand-50" : ""
                        }`}
                      >
                        <td className="px-3 py-3 font-extrabold tabular-nums text-surface-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 font-bold text-surface-900">
                          <Link
                            to={`/employees/${row.employee_id}`}
                            className="hover:text-brand-700"
                          >
                            {row.name}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-surface-500">{row.rank}</td>
                        <td className="px-3 py-3 text-surface-500">
                          {row.team_name ?? "—"}
                        </td>
                        <td className="px-3 py-3 text-surface-900">
                          {row.last_annual_leave_date ? (
                            formatDate(row.last_annual_leave_date)
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
                              لم يأخذ قط
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-surface-500">
                          {row.days_since_last_leave != null ? (
                            <span className="font-extrabold tabular-nums text-amber-700">
                              {row.days_since_last_leave} يوم
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 font-extrabold tabular-nums text-surface-900">
                          {row.annual_remaining}
                          <span className="ms-1 text-[10px] font-bold text-surface-500">
                            / {ANNUAL_QUOTA}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <NewLeaveModal
        open={creating}
        employees={employees}
        teams={teams}
        onClose={() => setCreating(false)}
        onSaved={async () => {
          notifyLeavesChanged();
          await reload();
        }}
      />
    </div>
  );
}

interface StatCardProps {
  tone: "brand" | "info" | "warning";
  label: string;
  value: number | null;
  valueText?: string | null;
  unit?: string;
  subline?: string | null;
}

function StatCard({ tone, label, value, valueText, unit, subline }: StatCardProps) {
  const stripe =
    tone === "brand"
      ? "bg-brand-500"
      : tone === "warning"
        ? "bg-amber-500"
        : "bg-blue-500";
  return (
    <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${stripe}`} />
      <p className="text-[10px] font-bold uppercase tracking-wider text-surface-500">
        {label}
      </p>
      <p className="mt-1 text-3xl font-black tabular-nums text-surface-900">
        {valueText ?? value ?? "—"}
        {unit ? (
          <span className="ms-1 text-xs font-bold text-surface-500">{unit}</span>
        ) : null}
      </p>
      {subline ? (
        <p className="mt-1 truncate text-[11px] text-surface-500">{subline}</p>
      ) : null}
    </div>
  );
}

function ActiveLeaveCard({ leave }: { leave: Leave }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(leave.start_date);
  const end = new Date(leave.end_date);
  const totalDays = leave.days;
  const elapsedDays = Math.max(
    1,
    Math.min(
      totalDays,
      Math.round((today.getTime() - start.getTime()) / 86400000) + 1,
    ),
  );
  const remainingDays = Math.max(
    0,
    Math.round((end.getTime() - today.getTime()) / 86400000),
  );
  const pct = Math.min(100, Math.round((elapsedDays / totalDays) * 100));
  const stripe = leaveBarColor(leave.type);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green hover:border-brand-300">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${stripe}`} />
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${leaveBadgeClasses(
            leave.type,
          )}`}
        >
          {leave.type}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-surface-500">
          {totalDays} يوم
        </span>
      </div>
      <Link
        to={`/employees/${leave.employee_id}`}
        className="mt-2 block truncate text-base font-extrabold text-surface-900 hover:text-brand-700"
      >
        {leave.employee_name ?? "—"}
      </Link>
      <p className="mt-0.5 text-[11px] text-surface-500 tabular-nums">
        {formatDate(leave.start_date)} ← {formatDate(leave.end_date)}
      </p>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-200">
        <div
          className={`h-full ${stripe} transition-[width] duration-300`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="text-[11px] text-surface-500">
          اليوم{" "}
          <span className="font-extrabold tabular-nums text-surface-900">
            {elapsedDays}
          </span>{" "}
          من {totalDays}
        </span>
        {remainingDays > 0 ? (
          <span className="text-[11px] text-surface-500">
            متبقي{" "}
            <span className="font-extrabold tabular-nums text-brand-700">
              {remainingDays}
            </span>{" "}
            يوم
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-inset ring-amber-200">
            ينتهي اليوم
          </span>
        )}
      </div>
    </div>
  );
}

interface NewLeaveModalProps {
  open: boolean;
  employees: EmployeeSummary[];
  teams: Team[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

function diffDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (Number.isNaN(ms) || ms < 0) return 0;
  return Math.round(ms / 86400000) + 1;
}

function NewLeaveModal({
  open,
  employees,
  teams,
  onClose,
  onSaved,
}: NewLeaveModalProps) {
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState<LeaveType>("اعتيادية");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [reason, setReason] = useState("");
  const [returnTeamId, setReturnTeamId] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setEmployeeId("");
      setType("اعتيادية");
      setStartDate(todayIso());
      setEndDate(todayIso());
      setReason("");
      setReturnTeamId("");
      setReportFile(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }, [open]);

  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t.name])), [teams]);
  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.name} — ${teamById.get(e.team_id) ?? "—"}`,
      })),
    [employees, teamById],
  );
  const typeOptions = LEAVE_TYPES.map((t) => ({ value: t, label: t }));
  const teamOptions = teams.map((t) => ({ value: t.id, label: t.name }));
  const days = diffDays(startDate, endDate);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!employeeId) {
      toast.error("اختر الموظف");
      return;
    }
    if (days <= 0) {
      toast.error("تاريخ النهاية يجب أن يكون بعد تاريخ البداية");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createLeave(Number(employeeId), {
        type,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim() || null,
        return_team_id:
          type === "مرضية" && returnTeamId ? Number(returnTeamId) : null,
      });
      toast.success("تم تسجيل الإجازة");
      if (type === "مرضية" && reportFile) {
        try {
          await uploadLeaveReport(Number(employeeId), created.id, reportFile);
          toast.success("تم رفع التقرير");
        } catch (err) {
          toast.error(
            err instanceof ApiRequestError
              ? `تم حفظ الإجازة، لكن تعذر رفع التقرير: ${err.message}`
              : "تعذر رفع التقرير",
          );
        }
      }
      onClose();
      await onSaved();
    } catch (err) {
      toast.error(
        err instanceof ApiRequestError ? err.message : "تعذر تسجيل الإجازة",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تسجيل إجازة جديدة"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            <X size={16} />
            إلغاء
          </Button>
          <Button form="new-leave-form" type="submit" loading={submitting}>
            تسجيل
          </Button>
        </>
      }
    >
      <form id="new-leave-form" onSubmit={handleSubmit} className="space-y-4">
        <SelectField
          label="الموظف"
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          options={employeeOptions}
          placeholder="اختر الموظف"
          required
        />
        <SelectField
          label="نوع الإجازة"
          value={type}
          onChange={(e) => setType(e.target.value as LeaveType)}
          options={typeOptions}
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label="تاريخ البداية"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
            }}
            required
          />
          <TextField
            label="تاريخ النهاية"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
          />
        </div>
        <div className="rounded-xl border border-surface-200 bg-surface-50 p-3 text-sm">
          <span className="font-bold text-surface-900">المدة:</span>{" "}
          <span className="font-extrabold tabular-nums text-brand-700">
            {days || 0} يوم
          </span>
        </div>
        {type === "مرضية" ? (
          <>
            <SelectField
              label="الفرقة المستلمة عند العودة (اختياري)"
              value={returnTeamId}
              onChange={(e) => setReturnTeamId(e.target.value)}
              options={teamOptions}
              placeholder="بدون تحديد — تُحدد لاحقاً"
            />

            <div className="space-y-2">
              <label className="block text-sm font-medium text-surface-900">
                تقرير الإجازة المرضية (اختياري)
              </label>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setReportFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-surface-700 file:me-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-brand-700 hover:file:bg-brand-100"
              />
              {reportFile ? (
                <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 text-brand-700">
                    <Paperclip size={14} />
                    <b>{reportFile.name}</b>
                    <span className="text-surface-500">
                      ({(reportFile.size / 1024).toFixed(0)} KB)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReportFile(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                    className="text-surface-500 hover:text-red-600"
                    aria-label="إزالة"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-surface-500">
                  PDF أو صورة (jpg/png/webp) — الحد الأقصى 20 ميجابايت
                </p>
              )}
            </div>
          </>
        ) : null}
        <TextField
          label="السبب (اختياري)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="تفاصيل إضافية"
        />
      </form>
    </Modal>
  );
}
