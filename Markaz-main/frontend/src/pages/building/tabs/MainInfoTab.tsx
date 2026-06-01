import type { Building } from "../../../types/models";

interface Props {
  building: Building;
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function MainInfoTab({ building }: Props) {
  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
          المعلومات الأساسية للمبنى
        </div>
        <div className="grid grid-cols-1 gap-x-7 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <InfoField label="اسم المبنى" value={building.name || "—"} muted={!building.name} />
          <InfoField
            label="العنوان"
            value={building.address || "—"}
            muted={!building.address}
          />
          <InfoField
            label="ملاحظات"
            value={building.notes || "—"}
            muted={!building.notes}
          />
          <InfoField label="تاريخ الإضافة" value={formatDate(building.created_at)} mono />
          <InfoField label="آخر تحديث" value={formatDate(building.updated_at)} mono />
        </div>
      </section>
    </div>
  );
}

function InfoField({
  label,
  value,
  mono = false,
  muted = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-surface-500">
        {label}
      </span>
      <span
        className={`font-display text-[14px] font-medium leading-snug ${
          muted ? "text-surface-500" : "text-surface-900"
        } ${mono ? "font-mono text-[13px]" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
