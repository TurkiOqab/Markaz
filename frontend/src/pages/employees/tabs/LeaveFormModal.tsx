import { FileText, Paperclip, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../../api/client";
import {
  createLeave,
  deleteLeaveReport,
  notifyLeavesChanged,
  updateLeave,
  uploadLeaveReport,
} from "../../../api/leaves";
import { Button } from "../../../components/Button";
import { Modal } from "../../../components/Modal";
import { SelectField } from "../../../components/SelectField";
import { TextField } from "../../../components/TextField";
import { ANNUAL_QUOTA, LEAVE_TYPES } from "../../../constants/leaves";
import { todayIso } from "../../../lib/clock";
import type { Leave, LeaveType, Team } from "../../../types/models";

interface Props {
  open: boolean;
  employeeId: number;
  leave: Leave | null;
  teams: Team[];
  annualUsed: number;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

function diffDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  const ms = e.getTime() - s.getTime();
  if (Number.isNaN(ms) || ms < 0) return 0;
  return Math.round(ms / 86400000) + 1;
}

export function LeaveFormModal({
  open,
  employeeId,
  leave,
  teams,
  annualUsed,
  onClose,
  onSaved,
}: Props) {
  const isEdit = leave !== null;
  const [type, setType] = useState<LeaveType>("اعتيادية");
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [reason, setReason] = useState("");
  const [returnTeamId, setReturnTeamId] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [existingReport, setExistingReport] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (leave) {
      setType(leave.type);
      setStartDate(leave.start_date);
      setEndDate(leave.end_date);
      setReason(leave.reason ?? "");
      setReturnTeamId(leave.return_team_id ? String(leave.return_team_id) : "");
      setExistingReport(leave.report_path);
    } else {
      setType("اعتيادية");
      setStartDate(todayIso());
      setEndDate(todayIso());
      setReason("");
      setReturnTeamId("");
      setExistingReport(null);
    }
    setReportFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }, [open, leave]);

  const days = useMemo(() => diffDays(startDate, endDate), [startDate, endDate]);

  const previousDays = leave?.type === "اعتيادية" ? leave.days : 0;
  const projectedAnnualUsed =
    type === "اعتيادية" ? annualUsed - previousDays + days : annualUsed;
  const projectedRemaining = ANNUAL_QUOTA - projectedAnnualUsed;
  const exceeds = type === "اعتيادية" && projectedAnnualUsed > ANNUAL_QUOTA;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (days <= 0) {
      toast.error("تاريخ النهاية يجب أن يكون بعد تاريخ البداية");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        type,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim() || null,
        return_team_id:
          type === "مرضية" && returnTeamId ? Number(returnTeamId) : null,
      };
      let savedId: number;
      if (isEdit && leave) {
        const res = await updateLeave(employeeId, leave.id, payload);
        savedId = res.id;
        toast.success("تم تحديث الإجازة");
      } else {
        const res = await createLeave(employeeId, payload);
        savedId = res.id;
        toast.success("تم تسجيل الإجازة");
      }
      if (type === "مرضية" && reportFile) {
        try {
          await uploadLeaveReport(employeeId, savedId, reportFile);
          toast.success("تم رفع التقرير");
        } catch (err) {
          toast.error(
            err instanceof ApiRequestError
              ? `تم حفظ الإجازة، لكن تعذر رفع التقرير: ${err.message}`
              : "تعذر رفع التقرير",
          );
        }
      }
      notifyLeavesChanged();
      onClose();
      await onSaved();
    } catch (err) {
      toast.error(
        err instanceof ApiRequestError
          ? err.message
          : isEdit
            ? "تعذر تحديث الإجازة"
            : "تعذر تسجيل الإجازة",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const typeOptions = LEAVE_TYPES.map((t) => ({ value: t, label: t }));
  const teamOptions = teams.map((t) => ({ value: t.id, label: t.name }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "تعديل الإجازة" : "تسجيل إجازة"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            إلغاء
          </Button>
          <Button form="leave-form" type="submit" loading={submitting}>
            {isEdit ? "حفظ" : "تسجيل"}
          </Button>
        </>
      }
    >
      <form id="leave-form" onSubmit={handleSubmit} className="space-y-4">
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
          {type === "اعتيادية" ? (
            <span
              className={`ms-3 ${exceeds ? "text-red-600" : "text-surface-500"}`}
            >
              {exceeds ? (
                <>
                  ⚠ سيتجاوز الرصيد السنوي بـ{" "}
                  <b>{Math.abs(projectedRemaining)}</b> يوم
                </>
              ) : (
                <>
                  المتبقي بعد هذه الإجازة:{" "}
                  <b className="tabular-nums">{projectedRemaining}</b> /{" "}
                  {ANNUAL_QUOTA}
                </>
              )}
            </span>
          ) : null}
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
              ) : existingReport ? (
                <div className="flex items-center justify-between rounded-lg border border-surface-200 bg-surface-50 px-3 py-2 text-xs">
                  <a
                    href={existingReport}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 font-bold text-brand-700 hover:underline"
                  >
                    <FileText size={14} />
                    عرض التقرير الحالي
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!leave) return;
                      if (!window.confirm("حذف التقرير الحالي؟")) return;
                      try {
                        await deleteLeaveReport(employeeId, leave.id);
                        setExistingReport(null);
                        toast.success("تم حذف التقرير");
                        notifyLeavesChanged();
                      } catch (err) {
                        toast.error(
                          err instanceof ApiRequestError
                            ? err.message
                            : "تعذر الحذف",
                        );
                      }
                    }}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    حذف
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
