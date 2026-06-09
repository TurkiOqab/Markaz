import { useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { BackgroundShape } from "./BackgroundShape";
import { DashboardHeader } from "./DashboardHeader";
import { NavRail } from "./NavRail";

export function AppLayout() {
  // Slide-in animation runs only once, on the first render after navigation
  // from the login transition. After that, internal navigation should not
  // re-trigger the slide.
  const location = useLocation();
  const animatedOnce = useRef(false);
  const shouldAnimateIn =
    (location.state as { animateIn?: boolean } | null)?.animateIn === true &&
    !animatedOnce.current;
  if (shouldAnimateIn) animatedOnce.current = true;

  return (
    // `isolate` creates a stacking context so the fixed KSA watermark (z-index:-1)
    // stays strictly behind all content. The light sticky header sits on top, with
    // the light sidebar beside the main content (نظام تصميم إنجاز · القسم الرابع).
    <div className="relative isolate min-h-screen">
      {/* العنصر المميّز: خريطة المملكة كعلامة مائية خفيفة جداً خلف المحتوى */}
      <BackgroundShape
        className="fixed -bottom-40 -right-40 h-[1000px] w-[1000px]"
        mask="/shape-ksa.webp"
        color="#2D6A4F"
        opacity={0.06}
        zIndex={-1}
      />
      <DashboardHeader />
      <div className="flex">
        <NavRail />
        <main
          className={`injaz-surface min-h-[calc(100vh-4rem)] flex-1 overflow-x-hidden px-4 py-5 sm:px-5 md:px-6 md:py-6 ${shouldAnimateIn ? "animate-app-slide-in will-change-transform" : ""}`}
        >
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
