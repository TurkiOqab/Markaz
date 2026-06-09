import { Navigate, Outlet } from "react-router-dom";
import { isRabeaMode } from "../rabeaSession";
import { RabeaNavRail } from "./RabeaNavRail";
import { RabeaTopBar } from "./RabeaTopBar";

// Light work dashboard for Rabea — mirrors the Injaz AppLayout structure
// (white/surface theme, fixed expand-on-hover rail on the RTL right, content
// padded clear of the rail). Frontend-only gate (Rabea is not a backend acct).
export function RabeaShell() {
  if (!isRabeaMode()) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div dir="rtl" className="relative isolate min-h-screen bg-surface-50">
      <RabeaNavRail />
      <main className="mx-auto min-h-screen w-full max-w-[1600px] overflow-x-hidden px-4 py-5 pe-[88px] animate-app-slide-in will-change-transform sm:px-5 sm:pe-[104px] md:px-6 md:py-6 md:pe-[136px] lg:pe-[176px] xl:pe-[200px]">
        <div className="space-y-5">
          <RabeaTopBar />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
