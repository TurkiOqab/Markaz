import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { getRabeaCenters } from "../api/rabea";
import type { RabeaCenter } from "../api/rabea";
import { useAuth } from "../auth/useAuth";
import { today } from "../lib/clock";
import { InjazAuraBackdrop } from "../components/InjazAuraBackdrop";
import { isRabeaMode, setRabeaMode } from "./rabeaSession";
import { getTodayCenters } from "./rabeaTakmeelStore";
import type { CenterTakmeel } from "./takmeelMock";
import { deriveTakmeelView } from "./takmeelView";
import { CompletionPanel } from "./welcome/CompletionPanel";
import { WelcomeFooter } from "./welcome/WelcomeFooter";
import { WelcomeGreeting } from "./welcome/WelcomeGreeting";
import { WelcomeTopBar } from "./welcome/WelcomeTopBar";

// Real center + today's takmeel status → the shape the view layer consumes.
function toCenterTakmeel(rc: RabeaCenter): CenterTakmeel {
  return {
    id: String(rc.number ?? rc.id),
    region: rc.center_name ?? "—",
    responsible: rc.manager_name,
    submittedAt: rc.submitted ? rc.submitted_at ?? "09:00" : null,
    callSign: rc.call_sign ?? (rc.number != null ? `إنجاز ${rc.number}` : undefined),
    centerName: rc.center_name ?? undefined,
    substitute: rc.is_substitute,
    submittedBy: rc.submitted_by ?? undefined,
  };
}

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (s: string) => s.replace(/\d/g, (d) => AR[Number(d)]);
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function longDate(d: Date): string {
  return `${DAYS[d.getDay()]} · ${ar(String(d.getDate()))} ${MONTHS[d.getMonth()]} ${ar(String(d.getFullYear()))}`;
}
function shortDate(d: Date): string {
  return `${DAYS[d.getDay()]} ${ar(String(d.getDate()))} ${MONTHS[d.getMonth()]}`;
}

export function OperationsWelcomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [now, setNow] = useState(() => today());
  const [centers, setCenters] = useState<CenterTakmeel[] | null>(null);
  // A real logged-in ربيع user reaches this page too (not only the demo gate).
  const isRealRabea = user?.role === "rabea";

  useEffect(() => {
    const id = window.setInterval(() => setNow(today()), 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    // Keep the rabea-mode flag in sync so /operations and reloads work.
    if (isRealRabea && !isRabeaMode()) setRabeaMode(true);
  }, [isRealRabea]);

  useEffect(() => {
    // Real ربيع → its actual centers + today's takmeel status. The demo gate
    // (REB9, not a backend account) falls back to the mock list.
    if (isRealRabea) {
      getRabeaCenters()
        .then((r) => setCenters(r.items.map(toCenterTakmeel)))
        .catch(() => setCenters([]));
    } else {
      setCenters(getTodayCenters());
    }
  }, [isRealRabea]);

  if (!isRabeaMode() && !isRealRabea) {
    return <Navigate to="/login" replace />;
  }

  const view = deriveTakmeelView(centers ?? [], now);

  return (
    <main
      dir="rtl"
      className="relative grid min-h-screen grid-rows-[auto_1fr_auto] gap-[22px] overflow-hidden px-7 py-[22px] text-[#f5f1e6] max-[560px]:px-4 animate-welcome-reveal will-change-transform"
    >
      <InjazAuraBackdrop />
      <WelcomeTopBar dateLabel={longDate(now)} />

      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[1.05fr_1fr] items-center gap-8 max-[980px]:grid-cols-1 max-[980px]:gap-7">
        <WelcomeGreeting
          summary={view.summary}
          onPrimary={() => navigate("/operations")}
          onPending={() => navigate("/operations-welcome/substitute")}
          pendingTier={view.worstPendingTier}
          displayName={isRealRabea ? user?.display_name : undefined}
          number={isRealRabea ? user?.number : undefined}
        />
        <CompletionPanel view={view} dateLabel={shortDate(now)} />
      </div>

      <WelcomeFooter />
    </main>
  );
}
