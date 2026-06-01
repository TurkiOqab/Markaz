import {
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Home,
  Inbox,
  LogOut,
  Repeat,
  Truck,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import { useEffect } from "react";
import { Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { BackgroundShape } from "../../components/BackgroundShape";
import { isRabeaMode, setRabeaMode } from "../rabeaSession";

const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
function todayLabel(): string {
  const d = new Date();
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

interface Tab {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  end?: boolean;
}
const TABS: Tab[] = [
  { to: "/operations", label: "الرئيسية", icon: Home, end: true },
  { to: "/operations/takmeel", label: "التكاميل والموازنة", icon: ClipboardList },
  { to: "/operations/incidents", label: "الحوادث", icon: AlertTriangle },
  { to: "/operations/transfers", label: "أمر النقل", icon: Truck },
  { to: "/operations/weekly-report", label: "التقرير الأسبوعي", icon: FileText },
  { to: "/operations/handover", label: "جدول الاستلام", icon: ClipboardCheck },
  { to: "/operations/handover-reports", label: "تقارير الاستلامات", icon: Inbox },
  { to: "/operations/training", label: "التدريب", icon: Award },
  { to: "/operations/centers-status", label: "حالة المراكز", icon: Building2 },
  { to: "/operations/maintenance", label: "الصيانة", icon: Wrench },
  { to: "/operations/leaves", label: "الإجازات", icon: CalendarDays },
  { to: "/operations/proxies", label: "الوكالات", icon: Repeat },
];

export function RabeaLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isRealRabea = user?.role === "rabea";

  useEffect(() => {
    if (isRealRabea && !isRabeaMode()) setRabeaMode(true);
  }, [isRealRabea]);

  if (!isRabeaMode() && !isRealRabea) {
    return <Navigate to="/login" replace />;
  }

  const callSign = user?.call_sign || (user?.number != null ? `ربيع ${user.number}` : "ربيع");
  const cardName = user?.display_name ? `${callSign} — ${user.display_name}` : callSign;
  const initial = (user?.display_name || callSign || "ر").trim().charAt(0) || "ر";

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="relative isolate min-h-screen bg-surface-50 text-surface-900">
      {/* العنصر المميّز: خريطة المملكة علامة مائية خفيفة جداً */}
      <BackgroundShape
        className="fixed -bottom-40 -right-40 h-[900px] w-[900px]"
        mask="/shape-ksa.webp"
        color="#2D6A4F"
        opacity={0.06}
        zIndex={-1}
      />
      {/* الهيدر الموحّد (نظام تصميم إنجاز · القسم الرابع) — مطابق لهيدر لوحة المركز */}
      <header className="sticky top-0 z-40 border-b border-surface-300 bg-white">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-5 md:px-6">
          {/* الهوية: شعار المشروع (مُعاد تلوينه بالأخضر عبر القناع) + اسم النظام — على اليمين */}
          <div className="flex min-w-0 items-center gap-3 border-e border-surface-300 pe-4">
            <span
              role="img"
              aria-label="شعار نظام إنجاز"
              className="h-10 w-10 shrink-0 bg-gradient-to-br from-[#2D6A4F] to-[#1B4332]"
              style={{
                WebkitMaskImage: "url('/logo.png')",
                maskImage: "url('/logo.png')",
                WebkitMaskSize: "contain",
                maskSize: "contain",
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "center",
                maskPosition: "center",
              }}
            />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-surface-900">
                نظام إنجاز · لوحة شعبة العمليات
              </p>
              <p className="truncate text-[11px] text-surface-500">شعبة العمليات — ربيع</p>
            </div>
          </div>

          {/* الوسط: الإنذار + التاريخ */}
          <div className="hidden items-center gap-2 lg:flex">
            <span className="inline-flex items-center gap-2 rounded-full border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-pulse-soft" />
              الإنذار:
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
                عادي
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600">
              <CalendarDays size={13} /> {todayLabel()}
            </span>
          </div>

          {/* اليسار: بطاقة المستخدم + الترحيب + خروج */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-full border border-surface-300 bg-white py-1 pe-3 ps-1 sm:flex">
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-black text-[#b08d57]">
                {initial}
              </div>
              <div className="text-start leading-tight">
                <p className="text-xs font-bold text-surface-900">{cardName}</p>
                <p className="text-[10px] text-surface-500">مدير شعبة العمليات</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/operations-welcome")}
              title="شاشة الترحيب"
              aria-label="شاشة الترحيب"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-300 bg-white text-surface-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
            >
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-300 bg-white text-surface-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 overflow-y-auto border-l border-surface-300 bg-white px-3 py-4 md:block">
          <nav className="injaz-rail flex flex-col gap-0.5">
            {TABS.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-bold transition-colors ${
                    isActive
                      ? "bg-brand-50 text-brand-700"
                      : "text-surface-500 hover:bg-surface-100 hover:text-surface-900"
                  }`
                }
              >
                <t.icon size={18} />
                <span className="flex-1 truncate">{t.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="injaz-surface min-h-[calc(100vh-4rem)] flex-1 overflow-x-hidden p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
