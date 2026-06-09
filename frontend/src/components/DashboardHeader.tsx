import { Bell, Calendar, LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../auth/useAuth";
import { AlertsPopover, useAlertsCount } from "./AlertsPopover";

/**
 * Unified light, sticky control-panel header (نظام تصميم إنجاز · القسم الرابع):
 * شعار الكرست + اسم النظام (يمين) · الإنذار + التاريخ (وسط) · التنبيهات + بطاقة
 * المستخدم + خروج (يسار). ارتفاع ثابت 64px وحدّ سفلي رفيع.
 */

function todayLabel(): string {
  return new Date().toLocaleDateString("ar-EG", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function DashboardHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const count = useAlertsCount();

  const name = user?.call_sign || user?.display_name || user?.role_label || "مستخدم";
  const role = user?.center_name || user?.role_label || "";
  const initial = (user?.display_name || user?.call_sign || "م").trim().charAt(0) || "م";

  async function handleLogout() {
    try {
      await logout();
      toast.success("تم تسجيل الخروج");
      navigate("/login", { replace: true });
    } catch {
      toast.error("تعذر تسجيل الخروج");
    }
  }

  return (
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
              نظام إنجاز · لوحة تحكم المركز
            </p>
            {role ? <p className="truncate text-[11px] text-surface-500">{role}</p> : null}
          </div>
        </div>

        {/* الوسط: الإنذار + التاريخ */}
        <div className="hidden items-center gap-2 lg:flex">
          <span className="inline-flex items-center gap-2 rounded-full border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600">
            <span className={`h-1.5 w-1.5 rounded-full ${count > 0 ? "bg-amber-500" : "bg-brand-500"} animate-pulse-soft`} />
            الإنذار:
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                count > 0 ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-brand-50 text-brand-700 ring-brand-200"
              }`}
            >
              {count > 0 ? "تنبيهات" : "عادي"}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-300 bg-white px-3 py-1.5 text-xs text-surface-600">
            <Calendar size={13} /> {todayLabel()}
          </span>
        </div>

        {/* اليسار: التنبيهات + بطاقة المستخدم + خروج */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAlertsOpen((v) => !v)}
            aria-label={`التنبيهات${count > 0 ? ` (${count})` : ""}`}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#D7E2DB] bg-white text-[#3C4D45] transition-colors hover:border-[#D7E8DE] hover:bg-[#EAF3EE] hover:text-[#1B4332]"
          >
            <Bell size={17} />
            {count > 0 ? (
              <span className="absolute -end-1.5 -top-1.5 flex min-h-[17px] min-w-[17px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                {count}
              </span>
            ) : null}
          </button>

          {/* بطاقة المستخدم: الصورة الرمزية تتصدّر ثم الاسم/الدور (مطابق لـ .ix-user) */}
          <div className="hidden items-center gap-2 rounded-full border border-surface-300 bg-white py-1 pe-3 ps-1 sm:flex">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[11px] font-black text-white">
              {initial}
            </div>
            <div className="text-start leading-tight">
              <p className="text-xs font-bold text-surface-900">{name}</p>
            </div>
          </div>

          {/* الخروج: زر أيقونة مربّع مطابق لزر الجرس (.ico-btn) */}
          <button
            type="button"
            onClick={handleLogout}
            title="تسجيل الخروج"
            aria-label="تسجيل الخروج"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D7E2DB] bg-white text-[#3C4D45] transition-colors hover:border-[#D7E8DE] hover:bg-[#EAF3EE] hover:text-[#1B4332]"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <AlertsPopover open={alertsOpen} onClose={() => setAlertsOpen(false)} anchorLeft={16} anchorTop={64} />
    </header>
  );
}
