import { Construction } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RButton } from "./ui";

// Light in-layout placeholder for not-yet-built tabs (mirrors Injaz EmptyState
// tokens). Shown inside RabeaShell, not the dark welcome placeholder.
export function RabeaUnderConstruction() {
  const navigate = useNavigate();
  return (
    <div className="rounded-2xl border border-dashed border-surface-300 bg-white p-12 text-center shadow-soft-green">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Construction size={28} aria-hidden="true" />
      </div>
      <h3 className="text-lg font-extrabold text-surface-900">
        هذا القسم تحت الإنشاء
      </h3>
      <p className="mt-1 text-sm text-surface-500">
        سيتم بناؤه في جلسة قادمة.
      </p>
      <div className="mt-6 flex justify-center">
        <RButton
          type="button"
          variant="secondary"
          onClick={() => navigate("/operations-panel")}
        >
          العودة للرئيسية
        </RButton>
      </div>
    </div>
  );
}
