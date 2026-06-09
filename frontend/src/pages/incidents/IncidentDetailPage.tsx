import { Pencil, Siren, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { deleteIncident, getIncident } from "../../api/incidents";
import { ConsumptionSection } from "./ConsumptionSection";
import { IncidentDetailBody } from "./incidentDetailSections";
import { Button } from "../../components/Button";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Loader } from "../../components/Loader";
import { PageHeader } from "../../components/PageHeader";
import type { Incident } from "../../types/models";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getIncident(Number(id))
      .then((d) => active && setIncident(d))
      .catch((err) =>
        toast.error(err instanceof ApiRequestError ? err.message : "تعذر تحميل الحادث"),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  async function handleDelete() {
    if (!incident) return;
    try {
      await deleteIncident(incident.id);
      toast.success("تم حذف الحادث");
      navigate("/incidents", { replace: true });
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذر الحذف");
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
        backLink={{ to: "/incidents", label: "العودة لسجل الحوادث" }}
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
            <Link to={`/incidents/${incident.id}/edit`}>
              <Button variant="secondary">
                <Pencil size={16} />
                تعديل
              </Button>
            </Link>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              <Trash2 size={16} />
              حذف
            </Button>
          </div>
        }
      />

      <IncidentDetailBody incident={incident} />

      <ConsumptionSection incidentId={incident.id} />

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        title="حذف الحادث؟"
        message="سيتم حذف سجل الحادث نهائياً. لا يمكن التراجع."
        confirmLabel="حذف"
        destructive
      />
    </div>
  );
}
