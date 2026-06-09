import { ArrowLeft, Box, ClipboardList, Pencil, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { getVehicle } from "../../api/vehicles";
import { Loader } from "../../components/Loader";
import type { Vehicle } from "../../types/models";
import { EquipmentTab } from "./tabs/EquipmentTab";
import { MainInfoTab } from "./tabs/MainInfoTab";
import { MaintenanceAndChecksTab } from "./tabs/MaintenanceAndChecksTab";
import { SaudiPlate } from "./VehiclesListPage";
import {
  VehicleIcon,
  statusKey,
  statusLabel,
  typeCategory,
  typeChipLabel,
} from "./vehicleVisuals";

type TabKey = "main" | "maintAndChecks" | "equipment";

export function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const vehicleId = id ? Number(id) : NaN;
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<TabKey>("main");

  useEffect(() => {
    if (Number.isNaN(vehicleId)) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    getVehicle(vehicleId)
      .then((v) => {
        setVehicle(v);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof ApiRequestError && err.status === 404) {
          setNotFound(true);
        } else {
          toast.error(err instanceof ApiRequestError ? err.message : "فشل تحميل المركبة");
        }
        setLoading(false);
      });
  }, [vehicleId]);

  if (loading) return <Loader />;
  if (notFound) return <Navigate to="/vehicles" replace />;
  if (!vehicle) return null;

  const sk = statusKey(vehicle.status);
  const cat = typeCategory(vehicle.type);

  const maintChecksCount = vehicle.maintenance.length + vehicle.inspections.length;
  const tabs: Array<{ key: TabKey; label: string; icon: typeof Wrench; count?: number }> = [
    { key: "main", label: "المعلومات الأساسية", icon: ClipboardList },
    { key: "maintAndChecks", label: "الصيانة والفحوص", icon: Wrench, count: maintChecksCount },
    { key: "equipment", label: "المعدات والعهدة", icon: Box, count: vehicle.equipment.length },
  ];

  return (
    <div className="space-y-4">
      {/* Back link */}
      <Link
        to="/vehicles"
        className="group inline-flex items-center gap-1.5 text-xs font-medium text-surface-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
        الرجوع إلى قائمة المركبات
      </Link>

      {/* Hero */}
      <header className="relative grid grid-cols-[auto_1fr_auto] items-center gap-5 overflow-hidden rounded-xl border border-surface-300 bg-white px-6 py-5 shadow-soft-green md:gap-6">
        <span className="veh-hero-strip absolute inset-x-0 top-0 h-[3px]" aria-hidden />
        <div className={`veh-icon-box size-lg ${sk}`}>
          <VehicleIcon type={vehicle.type} size={56} />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-bold leading-tight text-surface-900">
            {vehicle.type}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-surface-500">
            <span className={`veh-type-chip ${cat}`}>{typeChipLabel(cat)}</span>
            <span className="h-[3px] w-[3px] rounded-full bg-surface-300" />
            <span>
              الخط <b className="font-semibold text-surface-700">{vehicle.line}</b>
            </span>
            <span className="h-[3px] w-[3px] rounded-full bg-surface-300" />
            <span>
              اللوحة:{" "}
              <b className="font-semibold text-surface-700" dir="ltr">
                {vehicle.plate_number}
              </b>
            </span>
          </div>
        </div>
        <div className="flex min-w-[140px] flex-col items-stretch gap-2.5">
          <span className={`veh-status-tag ${sk} size-lg`}>
            <span className="d" /> {statusLabel(vehicle.status)}
          </span>
          <button
            type="button"
            onClick={() => navigate(`/vehicles/${vehicle.id}/edit`)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-brand-100 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-brand-700 transition-all hover:border-brand-500 hover:bg-brand-50"
          >
            <Pencil size={13} />
            تعديل البيانات
          </button>
        </div>
      </header>

      {/* Tab strip — pill style on a paper card */}
      <nav className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
        {tabs.map((t) => {
          const active = tab === t.key;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-all ${
                active ? "bg-brand-500 text-white" : "text-surface-500 hover:text-surface-900"
              }`}
            >
              <Icon size={14} className={active ? "text-[#B08D57]" : ""} />
              {t.label}
              {t.count != null ? (
                <span
                  className={`rounded-full px-1.5 py-px text-[10.5px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-surface-100 text-surface-500"
                  }`}
                >
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Plate display (always-visible above the tabs) */}
      {tab === "main" ? (
        <div className="rounded-xl border border-surface-300 bg-white px-6 py-5 shadow-soft-green">
          <div className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-surface-500">
            لوحة المركبة
          </div>
          <div className="flex justify-center pb-2">
            <SaudiPlate plate={vehicle.plate_number} size="lg" />
          </div>
        </div>
      ) : null}

      {/* Pane */}
      <div className="rounded-xl border border-surface-300 bg-white p-6 shadow-soft-green">
        {tab === "main" ? (
          <MainInfoTab vehicle={vehicle} />
        ) : tab === "maintAndChecks" ? (
          <MaintenanceAndChecksTab vehicle={vehicle} onVehicleChanged={setVehicle} />
        ) : (
          <EquipmentTab vehicleId={vehicle.id} />
        )}
      </div>
    </div>
  );
}
