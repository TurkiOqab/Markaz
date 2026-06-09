import {
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Scale,
  Siren,
  Star,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { setRabeaMode } from "../rabeaSession";

interface RailItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  end?: boolean;
}

// Mirrors Injaz NavRail behaviour/look exactly; Rabea-specific destinations.
const ITEMS: RailItem[] = [
  { to: "/operations-panel", label: "الرئيسية", icon: LayoutDashboard, end: true },
  { to: "/operations-panel/roll-call", label: "جدول الاستلام", icon: ClipboardList },
  { to: "/operations-panel/balance", label: "الموازنة", icon: Scale },
  { to: "/operations-panel/incidents", label: "الحوادث", icon: Siren },
  { to: "/operations-panel/takmeel", label: "التكاميل", icon: ClipboardCheck },
  { to: "/operations-panel/maintenance", label: "الصيانة", icon: Wrench },
  { to: "/operations-panel/leaves", label: "الإجازات", icon: CalendarDays },
  { to: "/operations-panel/agencies", label: "الوكالات", icon: FileText },
  { to: "/operations-panel/ratings", label: "التقييمات", icon: Star },
  { to: "/operations-panel/reports", label: "تقارير الاستلام", icon: Inbox },
];

export function RabeaNavRail() {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    setRabeaMode(false);
    navigate("/login", { replace: true });
  }

  return (
    <>
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-0 z-30 transition-all duration-300 ease-rail ${
          expanded
            ? "bg-[rgba(10,30,10,0.18)] backdrop-blur-[3px]"
            : "bg-transparent backdrop-blur-0"
        }`}
      />

      <nav
        aria-label="القائمة الرئيسية"
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className={`fixed top-1/2 z-40 -translate-y-1/2 overflow-hidden rounded-[28px] border border-brand-100 bg-white/95 shadow-lift-green backdrop-blur-md transition-[width] duration-[280ms] ease-rail ${
          expanded ? "w-[230px]" : "w-[62px]"
        }`}
        style={{ right: "16px" }}
      >
        <div className="flex items-center gap-3 px-3 pt-4 pb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-base font-black text-white shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green">
            ر
          </div>
          {expanded ? (
            <div className="flex min-w-0 flex-col animate-fade-in-up">
              <span className="text-sm font-extrabold leading-tight text-surface-900">
                ربيع
              </span>
              <span className="text-[10px] font-medium text-surface-500">
                لوحة شعبة العمليات
              </span>
            </div>
          ) : null}
        </div>

        <ul className="flex flex-col gap-1 px-2 pb-2">
          {ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded-2xl px-2.5 py-2.5 text-sm font-bold transition-colors duration-200 ${
                    isActive
                      ? "bg-gradient-to-l from-brand-500 to-brand-700 text-white shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green hover:border-brand-300"
                      : "text-surface-900 hover:bg-brand-50"
                  }`
                }
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center">
                  <item.icon size={20} />
                </span>
                {expanded ? (
                  <span className="flex min-w-0 flex-1 items-center gap-2 animate-fade-in-up">
                    <span className="truncate">{item.label}</span>
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="mx-3 mb-2 h-px bg-surface-200" />

        <div className="px-2 pb-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-sm font-bold text-surface-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center">
              <LogOut size={18} />
            </span>
            {expanded ? (
              <span className="truncate animate-fade-in-up">تسجيل الخروج</span>
            ) : null}
          </button>
        </div>
      </nav>
    </>
  );
}
