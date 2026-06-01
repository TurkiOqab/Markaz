import { BadgeCheck, Siren } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { approveIncident, getIncident } from "../../api/incidents";
import { getRabeaCenters } from "../../api/rabea";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import { PageHeader } from "../../components/PageHeader";
import { IncidentDetailBody } from "../../pages/incidents/incidentDetailSections";
import type { Incident } from "../../types/models";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RabeaIncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [labels, setLabels] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!id) return;
    let active = true;
    getIncident(Number(id))
      .then((d) => active && setIncident(d))
      .catch((err) =>
        toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تحميل الحادث"),
      )
      .finally(() => active && setLoading(false));
    getRabeaCenters()
      .then((r) => {
        if (!active) return;
        const map: Record<number, string> = {};
        for (const c of r.items) map[c.id] = c.center_name || c.call_sign || c.username;
        setLabels(map);
      })
      .catch(() => active && setLabels({}));
    return () => {
      active = false;
    };
  }, [id]);

  const centerLabel = useCallback(
    (cid: number | null | undefined) =>
      cid == null ? "—" : labels[cid] ?? `مركز ${cid}`,
    [labels],
  );

  async function handleApprove() {
    if (!incident) return;
    setApproving(true);
    try {
      const updated = await approveIncident(incident.id);
      setIncident(updated);
      toast.success("تم اعتماد الحادث");
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر اعتماد الحادث");
    } finally {
      setApproving(false);
    }
  }

  if (loading) return <Loader fullPage />;
  if (!incident) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${incident.type} — ${incident.location}`}
        subtitle={formatDateTime(incident.occurred_at)}
        icon={Siren}
        iconTone="brand"
        backLink={{ to: "/operations/incidents", label: "العودة لسجل الحوادث" }}
        actions={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
                incident.status === "مكتمل"
                  ? "bg-brand-50 text-brand-700 ring-brand-200"
                  : "bg-amber-50 text-amber-700 ring-amber-200"
              }`}
            >
              {incident.status}
            </span>
            {incident.approved_at ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-[12px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
                <BadgeCheck size={16} />
                معتمد · {formatDateTime(incident.approved_at)}
              </span>
            ) : (
              <Button onClick={handleApprove} loading={approving}>
                <BadgeCheck size={16} />
                اعتماد الحادث
              </Button>
            )}
          </div>
        }
      />

      {/* Summary strip — flat fields not covered by the structured sections */}
      <section className="flex flex-wrap gap-2 rounded-2xl border border-surface-300 bg-white p-4 shadow-soft-green">
        <Chip label="المركز" value={centerLabel(incident.center_id)} />
        <Chip label="الخطورة" value={incident.severity ?? "متوسط"} />
        <Chip label="الحالة" value={incident.status} />
        <Chip label="الوقت" value={formatDateTime(incident.occurred_at)} />
        {incident.response_minutes != null ? (
          <Chip label="الاستجابة" value={`${incident.response_minutes} د`} />
        ) : null}
        {incident.personnel_count != null ? (
          <Chip label="الطاقم" value={String(incident.personnel_count)} />
        ) : null}
        {incident.vehicles_dispatched ? (
          <Chip label="المركبات" value={incident.vehicles_dispatched} />
        ) : null}
        {incident.outcome ? <Chip label="النتيجة" value={incident.outcome} /> : null}
      </section>

      <IncidentDetailBody incident={incident} />
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full border border-surface-300 bg-[#FAFCFB] px-3 py-1 text-[12px] text-surface-700">
      {label}: <b className="font-bold text-surface-900">{value}</b>
    </span>
  );
}
