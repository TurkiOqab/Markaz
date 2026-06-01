import { Flame, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listIncidents } from "../../api/incidents";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import type { Incident } from "../../types/models";
import {
  HeatmapView,
  LogView,
  StatRow,
  ViewTabs,
  useIncidentLog,
} from "./incidentsDesign";

export function IncidentsListPage() {
  const [items, setItems] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIncidents({ page: 1, page_size: 200 });
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل الحوادث");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { view, setView, filters, filtered, stats } = useIncidentLog(items);

  return (
    <div className="space-y-5">
      {/* Page head — title + create button */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-50 text-red-700">
              <Flame size={20} />
            </span>
            سجل الحوادث
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            تسجيل ومتابعة جميع الحوادث والاستجابات · {new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <Link to="/incidents/new">
          <Button>
            <Plus size={14} /> تسجيل حادث
          </Button>
        </Link>
      </header>

      <ViewTabs view={view} onChange={setView} />

      <StatRow stats={stats} />

      {loading ? (
        <Loader />
      ) : view === "log" ? (
        <LogView
          items={filtered}
          totalFiltered={filtered.length}
          totalAll={items.length}
          filters={filters}
        />
      ) : (
        <HeatmapView items={filtered} />
      )}
    </div>
  );
}
