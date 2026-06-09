import { CheckCircle2, Droplets, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { listCatalog, listIncidentConsumption, recordConsumption } from "../../api/inventory";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import type { CatalogItem, IncidentConsumptionItem } from "../../types/inventory";

interface Row {
  catalog_item_id: string;
  qty: string;
}

/** Incident-linked consumption: the program chases consumption — the manager
 * records what materials were used (or confirms none), decrementing stock. */
export function ConsumptionSection({ incidentId }: { incidentId: number }) {
  const [reviewed, setReviewed] = useState(false);
  const [recorded, setRecorded] = useState<IncidentConsumptionItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([{ catalog_item_id: "", qty: "1" }]);
  const [saving, setSaving] = useState(false);

  function load() {
    return Promise.all([
      listIncidentConsumption(incidentId).then((r) => {
        setReviewed(r.reviewed);
        setRecorded(r.items);
      }),
      listCatalog({ category: "مادة استهلاكية", active_only: true }).then((r) => setCatalog(r.items)),
    ]);
  }

  useEffect(() => {
    load()
      .catch(() => undefined)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidentId]);

  async function submit(items: Array<{ catalog_item_id: number; quantity_used: number }>) {
    setSaving(true);
    try {
      await recordConsumption(incidentId, { items });
      toast.success(items.length ? "تم تسجيل الاستهلاك وخصمه من المخزون" : "تم وضع علامة: لم تُستهلك مواد");
      setRows([{ catalog_item_id: "", qty: "1" }]);
      await load();
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "تعذر الحفظ");
    } finally {
      setSaving(false);
    }
  }

  function record() {
    const items = rows
      .filter((r) => r.catalog_item_id && Number(r.qty) > 0)
      .map((r) => ({ catalog_item_id: Number(r.catalog_item_id), quantity_used: Number(r.qty) }));
    if (items.length === 0) {
      toast.error("أضف مادة واحدة على الأقل أو اختر «لم تُستهلك مواد»");
      return;
    }
    submit(items);
  }

  const stripe = reviewed ? "bg-brand-600" : "bg-amber-500";

  return (
    <section className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white p-6 shadow-soft-green">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${stripe}`} />
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-surface-900">4. المواد المستهلكة</h2>
        {loading ? null : reviewed ? (
          <Badge tone="success">تمت المراجعة</Badge>
        ) : (
          <Badge tone="warning">بانتظار التسجيل</Badge>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-surface-500">جارِ التحميل...</p>
      ) : (
        <div className="space-y-4">
          {/* Already recorded */}
          {recorded.length > 0 ? (
            <ul className="divide-y divide-surface-200 rounded-xl border border-surface-200 bg-surface-50">
              {recorded.map((it) => (
                <li key={it.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="flex items-center gap-2 font-bold text-surface-900">
                    <Droplets size={14} className="text-brand-600" /> {it.item_name}
                  </span>
                  <span className="tabular-nums text-surface-500">
                    {it.quantity_used} {it.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : reviewed ? (
            <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-700">
              <CheckCircle2 size={16} /> لم تُستهلك مواد في هذا الحادث.
            </p>
          ) : null}

          {/* Record form */}
          {!reviewed ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
              هل استُهلكت مواد في هذا الحادث؟
            </p>
          ) : null}

          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={i} className="flex items-end gap-2">
                <label className="flex flex-1 flex-col gap-1">
                  {i === 0 ? <span className="text-xs font-bold text-surface-500">المادة</span> : null}
                  <select
                    value={r.catalog_item_id}
                    onChange={(e) =>
                      setRows((rs) => rs.map((x, j) => (j === i ? { ...x, catalog_item_id: e.target.value } : x)))
                    }
                    className="rounded-md border border-surface-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  >
                    <option value="">اختر مادة...</option>
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>{`${c.name} (${c.unit})`}</option>
                    ))}
                  </select>
                </label>
                <label className="flex w-24 flex-col gap-1">
                  {i === 0 ? <span className="text-xs font-bold text-surface-500">الكمية</span> : null}
                  <input
                    type="number"
                    min={1}
                    value={r.qty}
                    onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))}
                    className="rounded-md border border-surface-300 px-3 py-2 text-center text-sm tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </label>
                {rows.length > 1 ? (
                  <button
                    type="button"
                    aria-label="حذف السطر"
                    onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                    className="mb-1.5 rounded-lg p-2 text-surface-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <X size={16} />
                  </button>
                ) : null}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, { catalog_item_id: "", qty: "1" }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800"
            >
              <Plus size={14} /> إضافة مادة أخرى
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button onClick={record} loading={saving}>تسجيل الاستهلاك</Button>
            {!reviewed ? (
              <Button variant="secondary" onClick={() => submit([])} disabled={saving}>
                لم تُستهلك مواد
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
