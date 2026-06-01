import { Construction } from "lucide-react";

export function RabeaUnderConstruction() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Construction size={30} strokeWidth={1.7} />
      </span>
      <h2 className="text-xl font-extrabold text-surface-900">هذا القسم قيد الإنشاء</h2>
      <p className="max-w-[380px] text-sm text-surface-500">
        سيتوفّر هذا القسم في تحديث قادم ضمن لوحة شعبة العمليات.
      </p>
    </div>
  );
}
