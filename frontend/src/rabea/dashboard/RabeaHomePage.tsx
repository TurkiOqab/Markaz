import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  Scale,
  Siren,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RCard, RPageHeader } from "./ui";

const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (s: string | number) =>
  String(s).replace(/\d/g, (d) => AR[Number(d)]);

function Line({ children }: { children: React.ReactNode }) {
  return <div className="py-0.5 text-[13px] text-surface-900">{children}</div>;
}

export function RabeaHomePage() {
  const navigate = useNavigate();
  const go = (p: string) => () => navigate(p);

  return (
    <div className="space-y-5">
      <RPageHeader
        title="لوحة التحكم"
        subtitle="نظرة شاملة على شعبة العمليات والإحصائيات"
        icon={LayoutDashboard}
        iconTone="brand"
      />

      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700">
        <AlertTriangle size={16} aria-hidden="true" />
        <span>
          يحتاج تدخلك: {ar(3)} حوادث للاعتماد · {ar(1)} تكميل معلّق
        </span>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RCard
          icon={ClipboardCheck}
          iconTone="brand"
          stripe="brand"
          title="التكميل اليومي"
          subtitle="متابعة رفع التكميل من المراكز"
          ctaLabel="عرض التفاصيل"
          onClick={go("/operations-panel/takmeel")}
        >
          <div className="mb-2 text-2xl font-black text-surface-900">
            {ar(2)} / {ar(2)} مراكز
          </div>
          <Line>✅ مركز م٢٢ — {ar("7:32")} ص</Line>
          <Line>✅ مركز م٢٣ — {ar("7:45")} ص</Line>
        </RCard>

        <RCard
          icon={Siren}
          iconTone="danger"
          stripe="danger"
          title="الحوادث"
          subtitle="متابعة واعتماد الحوادث"
          ctaLabel="اعتماد الحوادث"
          onClick={go("/operations-panel/incidents")}
        >
          <div className="mb-2 text-2xl font-black text-surface-900">
            {ar(3)} حوادث للاعتماد
          </div>
          <Line>• حريق — م٢٢ — منذ ساعة</Line>
          <Line>• إنقاذ — م٢٣ — منذ {ar(3)} ساعات</Line>
          <Line>• إسعاف — م٢٢ — منذ {ar(5)} ساعات</Line>
        </RCard>

        <RCard
          icon={Scale}
          iconTone="warning"
          stripe="warning"
          title="وضع المراكز"
          subtitle="الموازنة بين المراكز"
          ctaLabel="إدارة الموازنة"
          onClick={go("/operations-panel/balance")}
        >
          <Line>
            مركز م٢٢ — جازان · <span className="font-bold text-brand-700">جاهز</span>
          </Line>
          <Line>✓ {ar(8)}/{ar(8)} موظفين · {ar(6)} آليات جاهزة</Line>
          <Line>
            مركز م٢٣ — صبيا · <span className="font-bold text-amber-700">نقص خفيف</span>
          </Line>
          <Line>⚠️ {ar(7)}/{ar(8)} موظفين · {ar(5)} آليات جاهزة</Line>
          <Line>
            <span className="text-surface-500">💡 اقتراح: نقل سائق من م٢٢ → م٢٣</span>
          </Line>
        </RCard>

        <RCard
          icon={ClipboardList}
          iconTone="brand"
          stripe="brand"
          title="جدول الاستلام"
          subtitle="إدارة المناوبات اليومية"
          ctaLabel="إدارة الجدول"
          onClick={go("/operations-panel/roll-call")}
        >
          <Line>
            ضابط الاستلام اليوم:{" "}
            <span className="font-bold">الملازم خالد العتيبي</span>
          </Line>
          <Line>
            <span className="inline-flex items-center gap-1.5 text-brand-700">
              <CheckCircle2 size={13} aria-hidden="true" />
              نشط منذ {ar("2:00")} ظ
            </span>
          </Line>
          <Line>الموثّق: الرقيب أول محمد العتيبي</Line>
        </RCard>

        <RCard
          icon={Inbox}
          iconTone="info"
          stripe="info"
          title="تقارير الاستلامات"
          subtitle="مراجعة تقارير ضباط الاستلام"
          ctaLabel="عرض التقارير"
          onClick={go("/operations-panel/reports")}
        >
          <div className="mb-2 text-2xl font-black text-surface-900">
            {ar(3)} تقارير جديدة
          </div>
          <Line>• استلام الأمس — الملازم أحمد</Line>
          <Line>• استلام يوم {ar(14)} مايو</Line>
          <Line>• استلام يوم {ar(13)} مايو</Line>
        </RCard>

        <RCard
          icon={Bell}
          iconTone="warning"
          stripe="warning"
          title="التنبيهات"
          subtitle="ملخص الأمور التي تحتاج اهتمامك"
          ctaLabel="عرض الكل"
          onClick={go("/operations-panel/alerts")}
        >
          <Line>⚠️ {ar(2)} آلية تحتاج صيانة</Line>
          <Line>⚠️ {ar(1)} شهادة تنتهي خلال أسبوع</Line>
          <Line>ℹ️ {ar(3)} وكالات بانتظار اعتمادك</Line>
          <Line>ℹ️ {ar(1)} إجازة بانتظار موافقتك</Line>
        </RCard>
      </section>
    </div>
  );
}
