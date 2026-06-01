import { LogOut } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { Loader } from "../components/Loader";
import { roleBadge } from "../lib/userRoles";

/**
 * Generic landing page for a logged-in created user (إنجاز/ربيع/ساهر/واجب/د-أ/
 * عناد/غازي/تدريب). Shows their name, role and number. The full role dashboards
 * are wired later — for now every real user lands here on login.
 */
export function WelcomeUserPage() {
  const { loading, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) return <Loader fullPage />;
  if (!authenticated) return <Navigate to="/login" replace />;
  // The admin (system manager) uses the /select chooser, not this page.
  if (user?.kind === "admin") return <Navigate to="/select" replace />;

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const numberLabel = user?.number != null ? ` ${user.number}` : "";

  return (
    <main className="min-h-screen w-full bg-surface-50 px-6 py-8 text-surface-900">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="إنجاز" className="h-11 w-11 rounded-xl object-contain" />
          <div className="text-sm leading-snug">
            <b className="block font-extrabold text-surface-900">نظام إنجاز</b>
            <span className="text-surface-500">لوحة العمليات</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-full border border-surface-300 bg-white px-4 py-2 text-sm text-surface-600 transition-colors hover:border-surface-400 hover:text-surface-900"
        >
          <LogOut size={16} />
          <span>تسجيل الخروج</span>
        </button>
      </header>

      <div className="mx-auto mt-10 max-w-3xl">
        <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-8 shadow-soft-green">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-600" />
          <p className="text-sm font-bold text-brand-700">مرحباً بعودتك</p>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-3xl font-black text-surface-900">
            {user ? `${user.role_label}${numberLabel}` : ""}
            {user ? (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${roleBadge(user.role)}`}
              >
                {user.username}
              </span>
            ) : null}
          </h1>
          <p className="mt-3 text-lg font-bold text-surface-800">{user?.display_name}</p>

          <div className="mt-6 rounded-xl border border-surface-200 bg-surface-50 px-4 py-3 text-sm text-surface-600">
            لوحة التحكم الكاملة لهذه الصلاحية قيد الإنشاء — تم تسجيل دخولك بنجاح
            وحسابك مرتبط بصلاحيتك في النظام.
          </div>
        </section>
      </div>
    </main>
  );
}
