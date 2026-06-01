import { Gauge, Package, Shield, Truck, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import { fetchDashboardStats } from "../api/dashboard";
import { useAuth } from "../auth/useAuth";
import { DrillsCard } from "../components/DrillsCard";
import { NextDrillCard } from "../components/NextDrillCard";
import { YardLayoutCard } from "../components/YardLayoutCard";
import { DailyTakmeelCard } from "../components/DailyTakmeelCard";
import { StatCard } from "../components/StatCard";
import { TrainingWeekCard } from "../components/TrainingWeekCard";
import type { DashboardStats } from "../types/dashboard";

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState("");

  const isCenter = user?.role === "injaz" || user?.role === "kashef";
  const centerName = user?.center_name || (isCenter ? `مركز م${user?.number ?? ""}` : "المركز");

  useEffect(() => {
    fetchDashboardStats()
      .then((s) => {
        setStats(s);
        setUpdatedAt(new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }));
        setLoading(false);
      })
      .catch((err) => {
        toast.error(err instanceof ApiRequestError ? err.message : "فشل تحميل الإحصائيات");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="space-y-5">
        <OverviewHeading center={centerName} subtitle="جارٍ تحميل بيانات المركز…" />
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <StatSkeleton key={i} />
          ))}
        </section>
      </div>
    );
  }
  if (!stats) return null;

  const inServiceCount = stats.vehicles.by_status["في الخدمة"] ?? 0;

  return (
    <div className="space-y-5">
      <OverviewHeading
        center={centerName}
        subtitle={`${updatedAt ? `آخر تحديث ${updatedAt} · ` : ""}جاهزية المركز اليومية`}
      />

      {/* التكميل (أعرض) + التدريب جنباً إلى جنب — نسبة 1.35/1 كما في التصميم */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        <DailyTakmeelCard />
        <TrainingWeekCard />
      </section>

      <DrillsCard />

      <YardLayoutCard />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <NextDrillCard />
        <StatCard
          label="المركبات في الخدمة"
          value={`${inServiceCount} / ${stats.vehicles.total}`}
          sublabel="جاهزة للاستخدام"
          icon={Truck}
          tone="brand"
        />
        <StatCard
          label="صيانة مفتوحة"
          value={stats.maintenance.open_count}
          sublabel="قيد التنفيذ أو مجدولة"
          icon={Wrench}
          tone={stats.maintenance.open_count > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="أصناف منخفضة المخزون"
          value={stats.inventory.low_stock.length}
          sublabel={`من أصل ${stats.inventory.total} صنفاً`}
          icon={Package}
          tone={stats.inventory.low_stock.length > 0 ? "danger" : "neutral"}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AttentionCard
          title="مركبات خارج الخدمة"
          icon={Truck}
          emptyDesc="كل المركبات في الخدمة وجاهزة."
          items={stats.attention.vehicles_out.map((v) => ({
            id: v.id,
            name: v.plate_number,
            detail: v.status,
            tone: v.status === "صيانة" ? "red" : "amber",
            to: `/vehicles/${v.id}`,
          }))}
        />

        <AttentionCard
          title="اسطوانات منخفضة الضغط"
          icon={Gauge}
          emptyDesc="كل الاسطوانات ضمن الضغط الآمن."
          items={(stats.attention.cylinders_low ?? []).slice(0, 5).map((c) => ({
            id: c.id,
            name: c.identifier,
            detail: `${c.pressure_bar} بار`,
            sub: `${Math.round((c.pressure_bar / 300) * 100)}٪`,
            tone: c.pressure_bar < 60 ? "red" : "amber",
          }))}
        />
      </section>
    </div>
  );
}

// عنوان الصفحة (نظام تصميم إنجاز · .page-head): أيقونة درع بمربّع أخضر + عنوان «نظرة عامّة».
function OverviewHeading({ center, subtitle }: { center: string; subtitle: string }) {
  return (
    <div className="mb-1 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-[22px] font-bold tracking-tight text-surface-900">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-[#2D6A4F]">
            <Shield size={20} />
          </span>
          <span className="truncate">نظرة عامّة — {center}</span>
        </h1>
        <p className="mt-1 truncate text-[12.5px] text-surface-500">{subtitle}</p>
      </div>
    </div>
  );
}

function StatSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-5 shadow-soft-green transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift-green hover:border-brand-300">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-surface-300 to-surface-500" />
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-20 rounded bg-surface-300" />
        <div className="h-10 w-24 rounded bg-surface-300" />
        <div className="h-3 w-32 rounded bg-surface-100" />
      </div>
    </div>
  );
}

interface AttnItem {
  id: number | string;
  name: string;
  detail?: string;
  sub?: string;
  tone?: "amber" | "red";
  to?: string;
}

// لوحة تنبيه (نظام تصميم إنجاز · .alert): شريط علوي حسب الشدّة + أيقونة + عدّاد +
// قائمة عناصر (نقطة + اسم + تفصيل + ملاحظة)، وحالة خضراء «empty-good» عند الخلوّ.
function AttentionCard({
  title,
  icon: Icon,
  items,
  emptyDesc,
}: {
  title: string;
  icon: ComponentType<{ size?: number }>;
  items: AttnItem[];
  emptyDesc: string;
}) {
  const isEmpty = items.length === 0;
  return (
    <div
      className={`relative overflow-hidden rounded-xl border bg-white p-4 shadow-soft-green ${
        isEmpty ? "border-[#D7E8DE] bg-gradient-to-b from-[#EAF3EE] to-white" : "border-[#D7E2DB]"
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-0.5 ${isEmpty ? "bg-[#52B788]" : "bg-[#C77D2E]"}`} />
      <div className="mb-2.5 flex items-center gap-2.5">
        <span
          className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg ${
            isEmpty ? "bg-[#2D6A4F] text-white" : "bg-[#F8E8D3] text-[#C77D2E]"
          }`}
        >
          <Icon size={16} />
        </span>
        <h4 className="text-[13.5px] font-bold text-[#1C2B25]">{title}</h4>
        {!isEmpty ? (
          <span className="ms-auto text-[22px] font-bold leading-none tabular-nums text-[#C77D2E]">
            {items.length.toLocaleString("ar-EG")}
          </span>
        ) : null}
      </div>

      {isEmpty ? (
        <p className="text-[12.5px] leading-relaxed text-[#1B4332]">{emptyDesc}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((it) => (
            <li
              key={it.id}
              className="flex items-center gap-2 rounded-md border border-[#D7E2DB] bg-[#FAFCFB] px-3 py-1.5 text-[12.5px] text-[#3C4D45]"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${it.tone === "red" ? "bg-[#A4373A]" : "bg-[#C77D2E]"}`}
              />
              <span className="min-w-0 flex-1 truncate">
                {it.to ? (
                  <Link to={it.to} className="font-semibold text-[#1C2B25] hover:underline">
                    {it.name}
                  </Link>
                ) : (
                  <b className="font-semibold text-[#1C2B25]">{it.name}</b>
                )}
                {it.detail ? <span> — {it.detail}</span> : null}
              </span>
              {it.sub ? <span className="shrink-0 text-[11.5px] text-[#6A7A72]">{it.sub}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
