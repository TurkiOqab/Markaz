import { useEffect, useState } from "react";
import { toast } from "sonner";
import { listEmployees } from "../../../api/employees";
import type { EmployeeSummary, Vehicle } from "../../../types/models";
import { VEHICLE_LINE_OPTIONS, statusLabel } from "../vehicleVisuals";

interface Props {
  vehicle: Vehicle;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function lineLabel(line: "الأول" | "الثاني"): string {
  return VEHICLE_LINE_OPTIONS.find((o) => o.value === line)?.label ?? `الخط ${line}`;
}

export function MainInfoTab({ vehicle }: Props) {
  const [drivers, setDrivers] = useState<EmployeeSummary[]>([]);

  useEffect(() => {
    listEmployees({ page: 1, page_size: 200 })
      .then((res) => setDrivers(res.items))
      .catch(() => toast.error("تعذر تحميل الموظفين"));
  }, []);

  const driverName = drivers.find((d) => d.id === vehicle.driver_id)?.name ?? null;

  const latestInspection = vehicle.inspections.length
    ? vehicle.inspections.reduce((a, b) =>
        new Date(a.inspection_date) > new Date(b.inspection_date) ? a : b,
      )
    : null;

  return (
    <div>
      <div className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
        المعلومات الأساسية
      </div>
      <div className="grid grid-cols-1 gap-x-7 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <InfoField label="رقم المركبة" value={vehicle.vehicle_number || vehicle.type} mono />
        <InfoField label="رقم الهيكل" value={vehicle.vin || "—"} mono muted={!vehicle.vin} />
        <InfoField
          label="سنة الصنع"
          value={vehicle.year != null ? String(vehicle.year) : "—"}
          mono
          muted={vehicle.year == null}
        />
        <InfoField
          label="الشركة الصانعة"
          value={vehicle.manufacturer || "—"}
          muted={!vehicle.manufacturer}
        />
        <InfoField label="الموديل" value={vehicle.model || "—"} muted={!vehicle.model} />
        <InfoField
          label="سعة الخزان"
          value={vehicle.capacity || "—"}
          muted={!vehicle.capacity}
        />
        <InfoField
          label="القراءة الحالية"
          value={
            vehicle.mileage != null
              ? `${vehicle.mileage.toLocaleString("ar-EG")} كم`
              : "—"
          }
          mono
          muted={vehicle.mileage == null}
        />
        <InfoField
          label="السائق المعتمَد"
          value={driverName ?? "— لم يُسند"}
          muted={!driverName}
        />
        <InfoField label="الخط" value={lineLabel(vehicle.line)} />
        <InfoField label="الحالة" value={statusLabel(vehicle.status)} />
        <InfoField
          label="آخر فحص فنّي"
          value={formatDate(latestInspection?.inspection_date)}
          mono
          muted={!latestInspection}
        />
        <InfoField label="تاريخ الإضافة" value={formatDate(vehicle.created_at)} mono />
      </div>
    </div>
  );
}

function InfoField({
  label,
  value,
  mono = false,
  muted = false,
  dir,
}: {
  label: string;
  value: string;
  mono?: boolean;
  muted?: boolean;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-surface-500">
        {label}
      </span>
      <span
        dir={dir}
        className={`font-display text-[14px] font-medium leading-snug ${
          muted ? "text-surface-500" : "text-surface-900"
        } ${mono ? "font-mono text-[13px]" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
