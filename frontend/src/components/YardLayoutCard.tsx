import { GripVertical, Info, Truck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../api/client";
import { listVehicles, updateVehicle, updateVehicleYard } from "../api/vehicles";
import type { VehicleLine, VehicleSummary } from "../types/models";

// كل الألوان بهيكس حرفي من ملف التصميم (نظام تصميم إنجاز · center-base/tables-karaj):
// g-50 #EAF3EE · g-100 #D7E8DE · g-deep #1B4332 · g-mid #2D6A4F · g-success #52B788
// gold #B08D57 · amber #C77D2E · red #A4373A · line #D7E2DB · line-2 #C2D1C8
// muted #6A7A72 · muted-2 #95A39B · ink #1C2B25 · ink-2 #3C4D45 · paper-2 #FAFCFB · bg-2 #EDF1EE

// نقطة حالة المركبة + هالة خفيفة (.veh-chip .st):
// جاهزة (في الخدمة) أخضر · عطلانة (خارج الخدمة) كهرماني · في الصيانة أحمر.
function statusDot(status: VehicleSummary["status"]): string {
  if (status === "في الخدمة") return "bg-[#52B788] shadow-[0_0_0_2px_#EAF3EE]";
  if (status === "صيانة") return "bg-[#A4373A] shadow-[0_0_0_2px_#F7E3E4]";
  return "bg-[#C77D2E] shadow-[0_0_0_2px_#F8E8D3]"; // خارج الخدمة
}

/** Sort by saved yard_y rank, falling back to id so the order stays stable. */
function lineOrderCompare(a: VehicleSummary, b: VehicleSummary): number {
  const ay = a.yard_y ?? Number.POSITIVE_INFINITY;
  const by = b.yard_y ?? Number.POSITIVE_INFINITY;
  if (ay !== by) return ay - by;
  return a.id - b.id;
}

export function YardLayoutCard() {
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const res = await listVehicles({ page: 1, page_size: 200 });
      setVehicles(res.items);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل المركبات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const lineOne = useMemo(
    () => vehicles.filter((v) => v.line === "الأول").sort(lineOrderCompare),
    [vehicles],
  );
  const lineTwo = useMemo(
    () => vehicles.filter((v) => v.line === "الثاني").sort(lineOrderCompare),
    [vehicles],
  );

  /**
   * Drop a vehicle to reorder it within its line, OR move it to the other line.
   * `targetId`/`position` locate the drop relative to a chip; a null target
   * appends to the end of `targetLine`. Re-ranks the affected line to evenly
   * spaced [0,1] yard_y values; a cross-line move also persists the new line.
   */
  const handleDrop = useCallback(
    (
      draggedId: number,
      targetLine: VehicleLine,
      targetId: number | null,
      position: "before" | "after" | null,
    ) => {
      const dragged = vehicles.find((v) => v.id === draggedId);
      if (!dragged) return;
      const sameLine = dragged.line === targetLine;
      if (sameLine && (targetId == null || draggedId === targetId)) return;

      const base = vehicles
        .filter((v) => v.line === targetLine && v.id !== draggedId)
        .sort(lineOrderCompare);
      let insertAt = base.length;
      if (targetId != null) {
        const idx = base.findIndex((v) => v.id === targetId);
        if (idx >= 0) insertAt = position === "after" ? idx + 1 : idx;
      }
      const reordered = [...base.slice(0, insertAt), dragged, ...base.slice(insertAt)];
      const ranks = reordered.map((v, i) => ({
        id: v.id,
        rank: reordered.length === 1 ? 0.5 : i / (reordered.length - 1),
      }));
      const rankById = new Map(ranks.map((r) => [r.id, r.rank]));

      // Optimistic update — move + re-rank immediately.
      setVehicles((arr) =>
        arr.map((v) => {
          if (v.id === draggedId) return { ...v, line: targetLine, yard_y: rankById.get(v.id)! };
          if (rankById.has(v.id)) return { ...v, yard_y: rankById.get(v.id)! };
          return v;
        }),
      );

      // Persist: re-rank everyone in the target line; a moved vehicle also gets
      // its new line. (line + yard_y touch different columns, so parallel PATCH
      // to the moved row is safe.)
      const calls: Promise<unknown>[] = ranks.map((r) =>
        updateVehicleYard(r.id, { yard_y: r.rank }),
      );
      if (!sameLine) calls.push(updateVehicle(draggedId, { line: targetLine }));
      Promise.all(calls).catch((err) => {
        toast.error(err instanceof ApiRequestError ? err.message : "تعذر حفظ التغيير");
        reload();
      });
    },
    [vehicles, reload],
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#D7E2DB] bg-white shadow-soft-green">
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3.5 pt-5">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EAF3EE] text-[#2D6A4F]">
            <Truck size={18} />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-[#1C2B25]">كراج المركبات</h2>
            <p className="text-[11.5px] text-[#6A7A72]">
              اسحب المركبة لتغيير ترتيبها داخل الخط أو نقلها بين الخطوط
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3.5 text-[11.5px] text-[#6A7A72]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#52B788]" />جاهزة
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C77D2E]" />عطلانة
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#A4373A]" />في الصيانة
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-3 px-5 pb-1.5">
        <LineColumn
          title="الخط الأول · الاستجابة الأولى"
          line="الأول"
          vehicles={lineOne}
          loading={loading}
          onDrop={handleDrop}
        />
        <LineColumn
          title="الخط الثاني · الإسناد"
          line="الثاني"
          vehicles={lineTwo}
          loading={loading}
          onDrop={handleDrop}
        />
      </div>

      <div className="flex items-center gap-1.5 px-5 pb-4 pt-2.5 text-[11.5px] text-[#6A7A72]">
        <Info size={13} className="text-[#95A39B]" />
        اسحب من المقبض في المركبة. التغييرات تُحفَظ تلقائياً.
      </div>
    </div>
  );
}

interface ColumnProps {
  title: string;
  line: VehicleLine;
  vehicles: VehicleSummary[];
  loading: boolean;
  onDrop: (
    draggedId: number,
    targetLine: VehicleLine,
    targetId: number | null,
    position: "before" | "after" | null,
  ) => void;
}

function LineColumn({ title, line, vehicles, loading, onDrop }: ColumnProps) {
  const [dragId, setDragId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: number; pos: "before" | "after" } | null>(
    null,
  );
  const [colOver, setColOver] = useState(false);
  const navigate = useNavigate();

  function handleDragStart(e: DragEvent<HTMLLIElement>, id: number) {
    setDragId(id);
    e.dataTransfer.effectAllowed = "move";
    // Required for Firefox; also lets the OTHER line read the dragged id on drop.
    e.dataTransfer.setData("text/plain", String(id));
  }

  function handleDragOver(e: DragEvent<HTMLLIElement>, id: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragId === id) return; // don't mark the chip being dragged itself
    // Horizontal layout: split decision on the inline axis (RTL-aware).
    const rect = e.currentTarget.getBoundingClientRect();
    const isRtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const fromStart = isRtl ? rect.right - e.clientX : e.clientX - rect.left;
    const pos = fromStart < rect.width / 2 ? "before" : "after";
    if (dropTarget?.id !== id || dropTarget?.pos !== pos) {
      setDropTarget({ id, pos });
    }
  }

  function handleChipDrop(e: DragEvent<HTMLLIElement>, id: number) {
    e.preventDefault();
    e.stopPropagation(); // don't also fire the column-level (append) drop
    const draggedId = Number(e.dataTransfer.getData("text/plain"));
    const pos = dropTarget?.id === id ? dropTarget.pos : "before";
    if (draggedId) onDrop(draggedId, line, id, pos);
    setDragId(null);
    setDropTarget(null);
    setColOver(false);
  }

  function handleColumnDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!colOver) setColOver(true);
  }

  function handleColumnDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const draggedId = Number(e.dataTransfer.getData("text/plain"));
    if (draggedId) onDrop(draggedId, line, null, null); // append to this line
    setDragId(null);
    setDropTarget(null);
    setColOver(false);
  }

  function handleDragEnd() {
    setDragId(null);
    setDropTarget(null);
    setColOver(false);
  }

  return (
    <div
      onDragOver={handleColumnDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setColOver(false);
      }}
      onDrop={handleColumnDrop}
      className={`overflow-hidden rounded-xl border bg-[#FAFCFB] transition-colors ${colOver ? "border-[#2D6A4F]" : "border-[#D7E2DB]"}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#D7E8DE] bg-[#EAF3EE] px-4 py-2.5">
        <span className="flex items-center gap-2.5 text-[12.5px] font-bold text-[#1B4332]">
          <span className="h-3.5 w-[3px] rounded-sm bg-[#B08D57]" aria-hidden />
          {title}
        </span>
        <span className="text-[11px] text-[#6A7A72]">
          المركبات: <b className="font-bold tabular-nums text-[#3C4D45]">{vehicles.length}</b>
        </span>
      </div>

      {loading ? (
        <p className="px-4 py-6 text-center text-xs text-[#6A7A72]">جارٍ التحميل…</p>
      ) : (
        <ul
          className={`flex min-h-[72px] flex-wrap gap-2 p-3 transition-colors ${colOver ? "bg-[#EAF3EE] outline-2 -outline-offset-8 outline-dashed outline-[#2D6A4F]" : ""}`}
        >
          {vehicles.length === 0 ? (
            <li className="w-full py-4 text-center text-xs text-[#6A7A72]">
              لا توجد مركبات — اسحب مركبة هنا لنقلها
            </li>
          ) : (
            vehicles.map((v) => {
              const isDragging = dragId === v.id;
              const showStartMarker = dropTarget?.id === v.id && dropTarget.pos === "before";
              const showEndMarker = dropTarget?.id === v.id && dropTarget.pos === "after";
              return (
                <li
                  key={v.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, v.id)}
                  onDragOver={(e) => handleDragOver(e, v.id)}
                  onDrop={(e) => handleChipDrop(e, v.id)}
                  onDragEnd={handleDragEnd}
                  onClick={() => navigate(`/vehicles/${v.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/vehicles/${v.id}`);
                    }
                  }}
                  tabIndex={0}
                  title={`${v.type} — ${v.plate_number}`}
                  className={`group relative inline-flex max-w-full cursor-grab items-center gap-2 rounded-lg border border-[#D7E2DB] bg-white py-1.5 pe-3 ps-2.5 text-[12.5px] text-[#1C2B25] transition-all hover:-translate-y-px hover:border-[#C2D1C8] hover:shadow-sm active:cursor-grabbing ${isDragging ? "scale-[.96] opacity-35" : ""}`}
                >
                  {showStartMarker ? (
                    <span
                      className="absolute -start-1 top-1/2 h-8 w-[2px] -translate-y-1/2 rounded-full bg-[#2D6A4F]"
                      aria-hidden
                    />
                  ) : null}
                  {showEndMarker ? (
                    <span
                      className="absolute -end-1 top-1/2 h-8 w-[2px] -translate-y-1/2 rounded-full bg-[#2D6A4F]"
                      aria-hidden
                    />
                  ) : null}
                  <span className="text-[#95A39B] group-hover:text-[#6A7A72]" aria-hidden>
                    <GripVertical size={14} />
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot(v.status)}`} title={v.status} />
                  <span className="font-semibold text-[#1C2B25]">{v.type}</span>
                  <span className="rounded-full bg-[#EDF1EE] px-1.5 py-0.5 text-[10.5px] tabular-nums text-[#6A7A72]">
                    {v.plate_number}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
