import { Flame } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listIncidents } from "../../api/incidents";
import { getRabeaCenters } from "../../api/rabea";
import { Loader } from "../../components/Loader";
import {
  HeatmapView,
  LogView,
  StatRow,
  ViewTabs,
  useIncidentLog,
} from "../../pages/incidents/incidentsDesign";
import type { Incident } from "../../types/models";

export function RabeaIncidentsPage() {
  const [items, setItems] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [labels, setLabels] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIncidents({ page: 1, page_size: 200 });
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تحميل الحوادث");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    getRabeaCenters()
      .then((r) => {
        const map: Record<number, string> = {};
        for (const c of r.items) map[c.id] = c.center_name || c.call_sign || c.username;
        setLabels(map);
      })
      .catch(() => setLabels({}));
  }, [load]);

  const centerLabel = useMemo(
    () => (id: number | null | undefined) =>
      id == null ? "—" : labels[id] ?? `مركز ${id}`,
    [labels],
  );

  const { view, setView, filters, filtered, stats } = useIncidentLog(items);

  return (
    <div className="space-y-5">
      {/* Page head — read-only division view (no create button) */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-surface-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-50 text-red-700">
              <Flame size={20} />
            </span>
            سجل الحوادث
          </h1>
          <p className="mt-1 text-[12.5px] text-surface-500">
            حوادث مراكز الشعبة — للقراءة والمتابعة (تُسجَّل عند المركز) · {new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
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
          detailHref={(inc) => `/operations/incidents/${inc.id}`}
          centerLabelOf={centerLabel}
        />
      ) : (
        <HeatmapView items={filtered} />
      )}
    </div>
  );
}
