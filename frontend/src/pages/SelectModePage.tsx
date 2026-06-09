import { ArrowLeft, Brain, LayoutDashboard, LogOut, Package, Settings, Siren, UserCheck } from "lucide-react";
import type { ComponentType } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { InjazAuraBackdrop } from "../components/InjazAuraBackdrop";
import { Loader } from "../components/Loader";
import { useLoginTransition } from "../components/LoginTransition";
import { setRabeaMode } from "../rabea/rabeaSession";
import { useRabeaEntrance } from "../rabea/RabeaEntranceTransition";
import { setWajebMode } from "../wajeb/wajebSession";
import { useWajebEntrance } from "../wajeb/WajebEntranceTransition";

/**
 * Post-login permission chooser. After the admin authenticates, this screen
 * lets them enter any of the app's three experiences for testing:
 *   - Injaz   → plays the welcome + team-selector transition, then the dashboard
 *   - Rabea   → operations division (شعبة العمليات)
 *   - Wajeb   → duty officer (الواجب)
 *
 * Rabea/Wajeb are normally frontend-only gates unlocked by magic credentials;
 * here the authenticated admin can jump straight in by setting the mode flag
 * before triggering the matching entrance transition.
 */
export function SelectModePage() {
  const { loading, setupComplete, authenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const { start: startInjaz } = useLoginTransition();
  const { start: startRabea } = useRabeaEntrance();
  const { start: startWajeb } = useWajebEntrance();

  if (loading) {
    return <Loader fullPage />;
  }
  if (!setupComplete) {
    return <Navigate to="/setup" replace />;
  }
  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }
  // Only the admin (system manager) sees this chooser; created users go to their
  // own welcome page.
  if (user?.kind !== "admin") {
    return <Navigate to="/welcome" replace />;
  }

  function enterRabea() {
    setRabeaMode(true);
    startRabea();
  }

  function enterWajeb() {
    setWajebMode(true);
    startWajeb();
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <main className="relative flex min-h-screen w-full flex-col overflow-hidden px-6 py-10 text-white sm:px-12">
      <InjazAuraBackdrop contained />

      {/* Top bar — brand + logout */}
      <header className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 opacity-0 animate-fade-slide-1">
          <img
            src="/logo.png"
            alt="إنجاز"
            className="h-12 w-12 rounded-xl object-contain"
          />
          <div className="text-[13px] leading-snug opacity-85">
            <b className="block text-sm font-semibold opacity-100">نظام إنجاز</b>
            لوحة تحكم العمليات
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:bg-white/10"
        >
          <LogOut size={16} />
          <span>تسجيل الخروج</span>
        </button>
      </header>

      {/* Main — title + cards */}
      <div className="relative z-10 mx-auto my-auto w-full max-w-[1080px]">
        <p className="mb-3 text-xs uppercase tracking-[0.24em] opacity-55 animate-fade-slide-2">
          INJAZ · CONTROL CENTER
        </p>
        <h1 className="mb-3 font-display text-[44px] font-extrabold leading-tight tracking-tight opacity-0 animate-fade-slide-2 sm:text-[56px]">
          مدير النظام
        </h1>
        <p className="mb-8 max-w-[560px] text-base leading-[1.7] opacity-75 opacity-0 animate-fade-slide-3">
          ادخل إلى صفحة إدارة المستخدمين لإنشاء المستخدمين وربط الصلاحيات، أو
          جرّب أيًّا من الصلاحيات الثلاث لاختبارها.
        </p>

        <button
          type="button"
          onClick={() => navigate("/admin/users")}
          className="group mb-6 flex w-full items-center justify-between gap-4 rounded-[22px] border border-injaz-gold-soft/40 bg-[linear-gradient(180deg,rgba(212,175,110,.14),rgba(212,175,110,.04)),rgba(6,26,16,.55)] px-6 py-6 text-right shadow-[0_30px_80px_-30px_rgba(0,0,0,.55)] backdrop-blur-[8px] transition-all duration-200 hover:-translate-y-0.5 hover:border-injaz-gold-soft/70 opacity-0 animate-fade-slide-3"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-injaz-gold-soft/30 bg-gradient-to-br from-injaz-gold-soft/30 to-injaz-gold-soft/5 text-injaz-gold-soft">
              <Settings size={26} />
            </span>
            <span>
              <span className="block font-display text-[22px] font-bold leading-tight">
                إدارة المستخدمين
              </span>
              <span className="text-[13.5px] opacity-70">
                إنشاء وتعديل المستخدمين وصلاحياتهم وشجرة التبعية.
              </span>
            </span>
          </span>
          <ArrowLeft
            size={20}
            className="shrink-0 text-injaz-gold-soft transition-transform duration-200 group-hover:-translate-x-1.5"
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/admin/intelligence")}
          className="group mb-6 flex w-full items-center justify-between gap-4 rounded-[22px] border border-injaz-gold-soft/40 bg-[linear-gradient(180deg,rgba(212,175,110,.14),rgba(212,175,110,.04)),rgba(6,26,16,.55)] px-6 py-6 text-right shadow-[0_30px_80px_-30px_rgba(0,0,0,.55)] backdrop-blur-[8px] transition-all duration-200 hover:-translate-y-0.5 hover:border-injaz-gold-soft/70 opacity-0 animate-fade-slide-3"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-injaz-gold-soft/30 bg-gradient-to-br from-injaz-gold-soft/30 to-injaz-gold-soft/5 text-injaz-gold-soft">
              <Brain size={26} />
            </span>
            <span>
              <span className="block font-display text-[22px] font-bold leading-tight">
                ذكاء الحوادث
              </span>
              <span className="text-[13.5px] opacity-70">
                لوحة ذكاء بثلاث طبقات — العتبات والأنماط والاقتراحات وقياس الأثر.
              </span>
            </span>
          </span>
          <ArrowLeft
            size={20}
            className="shrink-0 text-injaz-gold-soft transition-transform duration-200 group-hover:-translate-x-1.5"
          />
        </button>

        <button
          type="button"
          onClick={() => navigate("/admin/inventory")}
          className="group mb-6 flex w-full items-center justify-between gap-4 rounded-[22px] border border-injaz-gold-soft/40 bg-[linear-gradient(180deg,rgba(212,175,110,.14),rgba(212,175,110,.04)),rgba(6,26,16,.55)] px-6 py-6 text-right shadow-[0_30px_80px_-30px_rgba(0,0,0,.55)] backdrop-blur-[8px] transition-all duration-200 hover:-translate-y-0.5 hover:border-injaz-gold-soft/70 opacity-0 animate-fade-slide-3"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-injaz-gold-soft/30 bg-gradient-to-br from-injaz-gold-soft/30 to-injaz-gold-soft/5 text-injaz-gold-soft">
              <Package size={26} />
            </span>
            <span>
              <span className="block font-display text-[22px] font-bold leading-tight">
                إدارة المخزون
              </span>
              <span className="text-[13.5px] opacity-70">
                قاعدة الأصناف الموحّدة المعتمدة لكل المراكز — لا كتابة حرة.
              </span>
            </span>
          </span>
          <ArrowLeft
            size={20}
            className="shrink-0 text-injaz-gold-soft transition-transform duration-200 group-hover:-translate-x-1.5"
          />
        </button>

        <p className="mb-4 text-xs uppercase tracking-[0.18em] opacity-55 animate-fade-slide-3">
          أو جرّب صلاحية
        </p>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <ModeCard
            icon={LayoutDashboard}
            title="إنجاز · لوحة التحكم"
            description="لوحة تحكم المدير الكاملة — الفرق والأفراد والآليات والبلاغات."
            cta="دخول مع شاشة الترحيب"
            delayClass="animate-fade-slide-3"
            onClick={startInjaz}
          />
          <ModeCard
            icon={Siren}
            title="شعبة العمليات · ربيع"
            description="واجهة شعبة العمليات — التكميل اليومي وحالة المراكز."
            cta="دخول"
            delayClass="animate-fade-slide-4"
            onClick={enterRabea}
          />
          <ModeCard
            icon={UserCheck}
            title="ضابط الواجب"
            description="لوحة الواجب — الوردية والبلاغات والزيارات وتسليم المناوبة."
            cta="دخول"
            delayClass="animate-fade-slide-5"
            onClick={enterWajeb}
          />
        </div>
      </div>

      <footer className="relative z-10 mt-8 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] tracking-wide opacity-55 animate-fade-slide-6">
        <span>نظام إنجاز · مركز عمليات جازان</span>
        <span>وضع الاختبار</span>
      </footer>
    </main>
  );
}

function ModeCard({
  icon: Icon,
  title,
  description,
  cta,
  delayClass,
  onClick,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  description: string;
  cta: string;
  delayClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex h-full flex-col items-start rounded-[22px] border border-[rgba(245,241,230,.16)] bg-[linear-gradient(180deg,rgba(245,241,230,.05),rgba(245,241,230,.02)),rgba(6,26,16,.55)] px-6 py-7 text-right shadow-[0_30px_80px_-30px_rgba(0,0,0,.55),inset_0_1px_0_rgba(245,241,230,.06)] backdrop-blur-[8px] transition-all duration-200 hover:-translate-y-1 hover:border-injaz-gold-soft/45 hover:shadow-[0_36px_90px_-30px_rgba(0,0,0,.6)] opacity-0 ${delayClass}`}
    >
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-injaz-gold-soft/25 bg-gradient-to-br from-injaz-gold-soft/25 to-injaz-gold-soft/5 text-injaz-gold-soft">
        <Icon size={26} />
      </span>
      <h2 className="mb-2 font-display text-[22px] font-bold leading-tight">{title}</h2>
      <p className="mb-6 text-[13.5px] leading-[1.6] opacity-70">{description}</p>
      <span className="mt-auto inline-flex items-center gap-2 text-[14px] font-semibold text-injaz-gold-soft">
        <span>{cta}</span>
        <ArrowLeft
          size={17}
          className="transition-transform duration-200 group-hover:-translate-x-1.5"
        />
      </span>
    </button>
  );
}
