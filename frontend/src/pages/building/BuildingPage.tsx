import {
  Box,
  Building2,
  ClipboardList,
  FileText,
  MapPin,
  Pencil,
  Wrench,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import {
  getBuilding,
  listBuildingMaintenance,
  listBuildingReports,
  listInventory,
  listRooms,
  updateBuilding,
} from "../../api/building";
import { Loader } from "../../components/Loader";
import type { Building } from "../../types/models";
import { InventoryTab } from "./tabs/InventoryTab";
import { MainInfoTab } from "./tabs/MainInfoTab";
import { MaintenanceTab } from "./tabs/MaintenanceTab";
import { ReportsTab } from "./tabs/ReportsTab";
import { RoomsTab } from "./tabs/RoomsTab";

export type BuildingTabKey = "main" | "rooms" | "inventory" | "maintenance" | "reports";

interface Counts {
  rooms: number;
  inventory: number;
  maintenance: number;
  reports: number;
}

export function BuildingPage() {
  const [building, setBuilding] = useState<Building | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<BuildingTabKey>("main");
  const [counts, setCounts] = useState<Counts | null>(null);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [draft, setDraft] = useState<Building | null>(null);

  useEffect(() => {
    getBuilding()
      .then((b) => {
        setBuilding(b);
        setLoading(false);
      })
      .catch((err) => {
        toast.error(err instanceof ApiRequestError ? err.message : "فشل تحميل المبنى");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    Promise.all([listRooms(), listInventory(), listBuildingMaintenance(), listBuildingReports()])
      .then(([rooms, inv, maint, reports]) => {
        setCounts({
          rooms: rooms.total,
          inventory: inv.total,
          maintenance: maint.total,
          reports: reports.total,
        });
      })
      .catch(() => undefined);
  }, []);

  if (loading) return <Loader />;
  if (!building) return null;

  async function handleSaveEdit() {
    if (!draft) return;
    setSavingEdit(true);
    try {
      const updated = await updateBuilding({
        name: draft.name,
        address: draft.address,
        notes: draft.notes,
      });
      setBuilding(updated);
      setEditing(false);
      toast.success("تم الحفظ");
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "فشل الحفظ");
    } finally {
      setSavingEdit(false);
    }
  }

  const TABS: Array<{
    key: BuildingTabKey;
    label: string;
    icon: typeof Building2;
    count?: number;
  }> = [
    { key: "main", label: "المعلومات الأساسية", icon: ClipboardList },
    { key: "rooms", label: "الغرف", icon: Building2, count: counts?.rooms },
    { key: "inventory", label: "المخزون", icon: Box, count: counts?.inventory },
    { key: "maintenance", label: "الصيانة", icon: Wrench, count: counts?.maintenance },
    { key: "reports", label: "التقارير", icon: FileText, count: counts?.reports },
  ];

  return (
    <div className="space-y-4">
      {/* Unified Hero — gradient strip + big icon + name/address/notes + edit + 4 stats */}
      <header className="relative overflow-hidden rounded-xl border border-surface-300 bg-white px-7 py-6 shadow-soft-green">
        <span className="bld-hero-strip" aria-hidden />
        <span className="bld-hero-glow" aria-hidden />

        <div className="relative z-[1] grid grid-cols-[auto_1fr_auto] items-center gap-5">
          <span className="bld-hero-icon flex-none">
            <Building2 size={38} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[26px] font-bold leading-tight text-surface-900">
              {building.name || "مبنى بدون اسم"}
            </h1>
            {building.address ? (
              <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-surface-500">
                <MapPin size={13} className="text-surface-500" />
                <b className="font-semibold text-surface-700">{building.address}</b>
              </div>
            ) : null}
            {building.notes ? (
              <p className="mt-2 max-w-[540px] text-[13px] leading-[1.6] text-surface-700">
                {building.notes}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setDraft(building);
              setEditing(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-100 bg-white px-3.5 py-2 text-[13px] font-semibold text-brand-700 transition-all hover:border-brand-500 hover:bg-brand-50"
          >
            <Pencil size={13} />
            تعديل البيانات
          </button>
        </div>

        {/* Stats — integrated, separated by dashed border + vertical dividers */}
        <div className="relative z-[1] mt-5 grid grid-cols-2 gap-0 border-t border-dashed border-surface-300 pt-5 md:grid-cols-4">
          <HeroStat tone="rooms" icon={Building2} label="الغرف" value={counts?.rooms} />
          <HeroStat tone="inventory" icon={Box} label="المخزون" value={counts?.inventory} />
          <HeroStat tone="maint" icon={Wrench} label="سجلات الصيانة" value={counts?.maintenance} />
          <HeroStat tone="reports" icon={FileText} label="التقارير" value={counts?.reports} />
        </div>
      </header>

      {/* Tab strip — pill style on a paper card */}
      <nav className="flex items-center gap-1 rounded-xl border border-surface-300 bg-white p-1 shadow-soft-green">
        {TABS.map((t) => {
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

      {/* Pane */}
      <div className="rounded-xl border border-surface-300 bg-white p-6 shadow-soft-green">
        {tab === "main" ? (
          <MainInfoTab building={building} />
        ) : tab === "rooms" ? (
          <RoomsTab />
        ) : tab === "inventory" ? (
          <InventoryTab />
        ) : tab === "maintenance" ? (
          <MaintenanceTab />
        ) : (
          <ReportsTab />
        )}
      </div>

      {/* Inline edit dialog */}
      {editing && draft ? (
        <BuildingEditModal
          draft={draft}
          onChange={setDraft}
          submitting={savingEdit}
          onClose={() => setEditing(false)}
          onSave={handleSaveEdit}
        />
      ) : null}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Hero stat (icon + label + big number) — divider line before each
// ─────────────────────────────────────────────────────────────

function HeroStat({
  tone,
  icon: Icon,
  label,
  value,
}: {
  tone: "rooms" | "inventory" | "maint" | "reports";
  icon: typeof Building2;
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="relative flex items-center gap-3 px-4 py-1 first:ps-0 md:before:absolute md:before:inset-y-2 md:before:end-0 md:before:w-px md:before:bg-surface-300 md:first:before:hidden">
      <span className={`bld-stat-icon ${tone} h-10 w-10 flex-none`}>
        <Icon size={20} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[11.5px] font-medium text-surface-500">{label}</span>
        <span className="font-display text-[26px] font-extrabold leading-none tabular-nums tracking-tight text-surface-900">
          {value ?? "—"}
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Edit building modal (minimal — only fields the backend has)
// ─────────────────────────────────────────────────────────────

function BuildingEditModal({
  draft,
  onChange,
  submitting,
  onClose,
  onSave,
}: {
  draft: Building;
  onChange: (b: Building) => void;
  submitting: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تعديل بيانات المبنى"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[6px]"
      style={{ backgroundColor: "rgba(15,30,22,0.55)" }}
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[560px] max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-surface-300 bg-[#F5F7F6] shadow-lift-green animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="relative flex items-center justify-between gap-3 border-b border-surface-300 bg-white px-6 py-4">
          <span className="bld-hero-strip" aria-hidden />
          <div className="flex items-center gap-3">
            <span className="bld-hero-icon h-9 w-9" style={{ borderRadius: 10 }}>
              <Building2 size={18} />
            </span>
            <h3 className="font-display text-[17px] font-bold text-surface-900">
              تعديل بيانات المبنى
            </h3>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold text-surface-700">اسم المبنى *</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              className="rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold text-surface-700">العنوان</span>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => onChange({ ...draft, address: e.target.value })}
              className="rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13.5px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold text-surface-700">ملاحظات</span>
            <textarea
              rows={3}
              value={draft.notes ?? ""}
              onChange={(e) => onChange({ ...draft, notes: e.target.value || null })}
              className="rounded-lg border border-surface-300 bg-white px-3.5 py-2.5 text-[13px] text-surface-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-50"
            />
          </label>
        </div>

        <footer className="flex justify-end gap-2 border-t border-surface-300 bg-white px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-surface-300 bg-white px-4 py-2 text-[13px] font-semibold text-surface-700 hover:bg-surface-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-500 bg-brand-500 px-5 py-2 text-[13px] font-bold text-white shadow-soft-green hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting ? "جارٍ الحفظ…" : "حفظ التعديلات"}
          </button>
        </footer>
      </div>
    </div>
  );
}
