import {
  ArrowRightLeft,
  Award,
  Building2,
  CalendarDays,
  FileText,
  LayoutDashboard,
  Package,
  Siren,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { LEAVES_CHANGED_EVENT, listSickReturnsToday } from "../api/leaves";
import { listProxyBalances, PROXIES_CHANGED_EVENT } from "../api/proxies";

interface RailItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  end?: boolean;
  /** Key into the dynamic counts map (e.g. "proxies"). */
  badgeKey?: "proxies" | "leaves";
}

// Logical grouping with small group headers (نظام تصميم إنجاز · القائمة الجانبية).
const GROUPS: { title?: string; items: RailItem[] }[] = [
  {
    items: [
      { to: "/", label: "الرئيسية", icon: LayoutDashboard, end: true },
      { to: "/incidents", label: "سجل الحوادث", icon: Siren },
      { to: "/proxies", label: "الوكالات", icon: ArrowRightLeft, badgeKey: "proxies" },
      { to: "/leaves", label: "الإجازات", icon: CalendarDays, badgeKey: "leaves" },
      { to: "/employees", label: "الموظفون والفرق", icon: Users },
      { to: "/vehicles", label: "المركبات", icon: Truck },
    ],
  },
  {
    title: "العمليات",
    items: [
      { to: "/inventory", label: "المخزون", icon: Package },
      { to: "/transfers", label: "أوامر النقل", icon: ArrowRightLeft },
      { to: "/maintenance", label: "الصيانة", icon: Wrench },
      { to: "/building", label: "المبنى", icon: Building2 },
    ],
  },
  {
    title: "أخرى",
    items: [
      { to: "/training", label: "التدريب", icon: Award },
      { to: "/report", label: "إعداد التقرير", icon: FileText },
    ],
  },
];

export function NavRail() {
  const [proxiesPending, setProxiesPending] = useState(0);
  const [leavesReturning, setLeavesReturning] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchProxies = () => {
      listProxyBalances()
        .then((res) => {
          if (active) setProxiesPending(res.total_pending);
        })
        .catch(() => undefined);
    };
    const fetchLeaves = () => {
      listSickReturnsToday()
        .then((res) => {
          if (active) setLeavesReturning(res.total);
        })
        .catch(() => undefined);
    };
    fetchProxies();
    fetchLeaves();
    const onProxies = () => fetchProxies();
    const onLeaves = () => fetchLeaves();
    window.addEventListener(PROXIES_CHANGED_EVENT, onProxies);
    window.addEventListener(LEAVES_CHANGED_EVENT, onLeaves);
    return () => {
      active = false;
      window.removeEventListener(PROXIES_CHANGED_EVENT, onProxies);
      window.removeEventListener(LEAVES_CHANGED_EVENT, onLeaves);
    };
  }, []);

  const counts: Record<NonNullable<RailItem["badgeKey"]>, number> = {
    proxies: proxiesPending,
    leaves: leavesReturning,
  };

  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 overflow-y-auto border-l border-surface-300 bg-white px-3 py-4 md:block">
      <nav className="injaz-rail flex flex-col gap-0.5">
        {GROUPS.map((group, gi) => (
          <div key={group.title ?? gi} className="flex flex-col gap-0.5">
            {group.title ? (
              <p className="px-2.5 pb-1.5 pt-4 text-[10.5px] font-bold tracking-[0.12em] text-surface-500">
                {group.title}
              </p>
            ) : null}
            {group.items.map((item) => {
              const count = item.badgeKey ? counts[item.badgeKey] : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-bold transition-colors ${
                      isActive
                        ? "bg-brand-50 text-brand-700"
                        : "text-surface-500 hover:bg-surface-100 hover:text-surface-900"
                    }`
                  }
                >
                  <item.icon size={18} />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badgeKey && count > 0 ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-700 ring-1 ring-inset ring-amber-200">
                      {count}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
