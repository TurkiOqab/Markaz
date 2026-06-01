import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Repeat,
  Scale,
  Truck,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiRequestError } from "../../api/client";
import { approveTakmeels, getRabeaCenters, transferSpecialist } from "../../api/rabea";
import type { RabeaCenter } from "../../api/rabea";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { allBalances, findDonor, MIN_DRIVERS, MIN_OTHERS } from "./rabeaBalance";

const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
function todayLabel(): string {
  const d = new Date();
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// Order the crew table rows by operational priority; unknown specialties last.
const SPEC_ORDER = [
  "سائق", "دفاع مدني", "مكافحة حرائق", "إنقاذ", "غواص", "مسعف", "إسعاف", "مواد خطرة", "مدرب",
];
function specRank(s: string): number {
  const i = SPEC_ORDER.indexOf(s);
  return i < 0 ? SPEC_ORDER.length : i;
}

// Vehicle-state → status-pill styling (matches إنجاز design tokens).
const V_PILL: Record<string, { cls: string; dot: string }> = {
  "جاهزة": { cls: "bg-[#EAF3EE] text-[#1B4332] ring-[#D7E8DE]", dot: "bg-[#52B788]" },
  "عطلانة": { cls: "bg-[#F8E8D3] text-[#C77D2E] ring-[#f0d9b3]", dot: "bg-[#C77D2E]" },
  "صيانة": { cls: "bg-[#F8E2E3] text-[#A4373A] ring-[#efc8c9]", dot: "bg-[#A4373A]" },
};

function centerName(c: RabeaCenter): string {
  return c.center_name || c.call_sign || c.username;
}

function pickOtherSpecialty(donor: RabeaCenter): string | null {
  const spec = donor.payload?.specCounts ?? {};
  const entries = Object.entries(spec).filter(([k, v]) => k !== "سائق" && k !== "مدرب" && v > 0);
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0]?.[0] ?? null;
}

export function RabeaTakmeelPage() {
  const [centers, setCenters] = useState<RabeaCenter[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState<RabeaCenter | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  function reload() {
    getRabeaCenters()
      .then((r) => setCenters(r.items))
      .catch(() => setCenters([]));
  }
  useEffect(reload, []);

  // Deep link from the dashboard «تفاصيل التكميل» → open that center's review.
  useEffect(() => {
    if (!centers) return;
    const cid = searchParams.get("center");
    if (!cid) return;
    const found = centers.find((c) => String(c.id) === cid);
    if (found) setDetails(found);
    setSearchParams({}, { replace: true });
  }, [centers, searchParams, setSearchParams]);

  if (centers === null) {
    return <p className="py-16 text-center text-surface-500">جارٍ التحميل…</p>;
  }

  const submitted = centers.filter((c) => c.submitted);
  const cols = submitted.filter((c) => c.payload); // centers shown as crew columns
  const pending = centers.filter((c) => !c.submitted);
  const balances = allBalances(centers);
  const deficits = balances.filter((b) => b.driverDeficit || b.otherDeficit);
  const allApproved = submitted.length > 0 && submitted.every((c) => c.status === "approved");
  // The consolidated division takmeel is only meaningful once every center has
  // reported — totals/balancing are incomplete while any center is pending.
  const allSubmitted = centers.length > 0 && pending.length === 0;

  // ---- Aggregated crew (specialties × centers, موجود/مطلوب) ----
  const specSet = new Set<string>();
  for (const c of cols) {
    Object.keys(c.payload?.specCounts ?? {}).forEach((s) => specSet.add(s));
    Object.keys(c.required ?? {}).forEach((s) => specSet.add(s));
  }
  const specialties = [...specSet].sort((a, b) => specRank(a) - specRank(b) || a.localeCompare(b, "ar"));
  const present = (c: RabeaCenter, s: string) => c.payload?.specCounts?.[s] ?? 0;
  const required = (c: RabeaCenter, s: string) => c.required?.[s] ?? 0;

  let grandPresent = 0;
  let grandRequired = 0;
  const colTotals = cols.map((c) => {
    let p = 0;
    let r = 0;
    for (const s of specialties) {
      p += present(c, s);
      r += required(c, s);
    }
    grandPresent += p;
    grandRequired += r;
    return { p, r };
  });
  const grandGap = grandPresent - grandRequired;

  // ---- Aggregated vehicles (from each center's takmeel snapshot) ----
  const allVehicles = cols.flatMap((c) =>
    (c.payload?.vehicles ?? []).map((v) => ({ ...v, center: centerName(c) })),
  );
  const vReady = allVehicles.filter((v) => v.state === "جاهزة").length;
  const vBroken = allVehicles.filter((v) => v.state === "عطلانة").length;
  const vMaint = allVehicles.filter((v) => v.state === "صيانة").length;

  // Export the whole consolidated table (crew + vehicles) as a print-friendly
  // PDF — opens a self-contained RTL document and triggers the browser's
  // print/save-as-PDF (handles Arabic shaping natively, no extra deps).
  function exportAggregatePdf() {
    const escMap: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
    const esc = (s: unknown) => String(s).replace(/[&<>]/g, (ch) => escMap[ch] ?? ch);
    const gapTxt = (g: number) => (g < 0 ? `−${Math.abs(g)}` : g > 0 ? `+${g}` : "0");

    const headCols = cols
      .map(
        (c) =>
          `<th>${esc(centerName(c))}${c.call_sign ? `<br><span class="ch">${esc(c.call_sign)}</span>` : ""}</th>`,
      )
      .join("");
    const crewBody = specialties
      .map((s) => {
        let p = 0;
        let r = 0;
        const tds = cols
          .map((c) => {
            const pp = present(c, s);
            const rr = required(c, s);
            p += pp;
            r += rr;
            const cell = pp === 0 && rr === 0 ? "—" : `${pp} / ${rr}`;
            return `<td${pp < rr ? ' class="short"' : ""}>${cell}</td>`;
          })
          .join("");
        const g = p - r;
        return `<tr><td class="spec">${esc(s)}</td>${tds}<td>${p} / ${r}</td><td${g < 0 ? ' class="short"' : ""}>${gapTxt(g)}</td></tr>`;
      })
      .join("");
    const totalsTds = colTotals.map((t) => `<td>${t.p} / ${t.r}</td>`).join("");
    const totalsRow = `<tr class="totals"><td>الإجمالي</td>${totalsTds}<td>${grandPresent} / ${grandRequired}</td><td>${gapTxt(grandGap)}</td></tr>`;

    const vehBody = allVehicles
      .map((v) => {
        const [vt, vp] = v.name.split(" — ");
        const note = v.state !== "جاهزة" && v.fault ? v.fault : vp || "—";
        return `<tr><td class="vname">${esc(vt)}</td><td>${esc(note)}</td><td>${esc(v.center)}</td><td>${esc(v.state)}</td></tr>`;
      })
      .join("");

    const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>تكميل شعبة العمليات — ${esc(todayLabel())}</title>
<style>
  *{font-family:'Tajawal','Segoe UI',sans-serif;box-sizing:border-box}
  body{margin:28px;color:#1C2B25}
  h1{font-size:20px;margin:0 0 2px;display:flex;align-items:center;gap:8px}
  .sb{font-size:12px;color:#6A7A72;margin:0 0 18px}
  .pill{display:inline-block;background:#EAF3EE;color:#1B4332;border:1px solid #D7E8DE;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700;margin-bottom:16px}
  h2{font-size:13px;color:#6A7A72;letter-spacing:.06em;margin:18px 0 8px}
  table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:10px}
  th{background:#1B4332;color:#fff;padding:9px 10px;font-weight:600;text-align:center}
  th:first-child{text-align:start}
  .ch{font-size:10px;opacity:.75;font-weight:400}
  td{padding:8px 10px;border-bottom:1px solid #E3E9E5;text-align:center;font-weight:700}
  td.spec,td.vname{text-align:start;color:#1C2B25}
  tr:nth-child(even) td{background:#FAFCFB}
  td.short{color:#A4373A}
  tr.totals td{background:#EAF3EE;color:#1B4332;font-weight:800;border-top:2px solid #52B788}
  @media print{body{margin:12mm}}
</style></head><body onload="window.focus();window.print()">
  <h1>تكميل شعبة العمليات</h1>
  <p class="sb">${esc(todayLabel())} · جمع التكاميل من المراكز ومعالجة النقص بالموازنة</p>
  <div class="pill">طاقم: ${grandPresent} / ${grandRequired} · آليات: ${vReady} / ${allVehicles.length}</div>
  <h2>أعداد الطاقم</h2>
  <table><thead><tr><th>التخصص</th>${headCols}<th>الإجمالي</th><th>النقص</th></tr></thead>
  <tbody>${crewBody}${totalsRow}</tbody></table>
  <h2>الآليات</h2>
  <table><thead><tr><th>الآلية</th><th>النوع</th><th>المركز</th><th>الحالة</th></tr></thead>
  <tbody>${vehBody || '<tr><td colspan="4">لا توجد آليات مسجّلة</td></tr>'}</tbody></table>
</body></html>`;

    const w = window.open("", "_blank");
    if (!w) {
      toast.error("تعذّر فتح نافذة الطباعة — تحقّق من مانع النوافذ المنبثقة");
      return;
    }
    w.document.write(html);
    w.document.close();
  }

  async function doApprove() {
    setBusy(true);
    try {
      const res = await approveTakmeels();
      toast.success(`تم اعتماد ${res.approved} تكميل وإرسالها لعناد`);
      reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر الاعتماد");
    } finally {
      setBusy(false);
    }
  }

  async function doTransfer(fromId: number, toId: number, specialty: string) {
    setBusy(true);
    try {
      await transferSpecialist({ from_center_id: fromId, to_center_id: toId, specialty });
      toast.success("تم تنفيذ النقل");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "تعذّر تنفيذ النقل");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* عنوان الصفحة */}
      <div>
        <h1 className="flex items-center gap-3 font-display text-[22px] font-bold tracking-tight text-surface-900">
          <span className="grid h-9 w-9 place-items-center rounded-[9px] bg-brand-50 text-brand-600">
            <ClipboardList size={20} />
          </span>
          التكاميل والموازنة
        </h1>
        <p className="mt-1 text-[12.5px] text-surface-500">
          جمع التكاميل من المراكز · ومعالجة النقص بالموازنة بين المراكز · {todayLabel()}
        </p>
      </div>

      {/* شريط الملخّص */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <SummaryCard
          label="مكتملة"
          value={submitted.length}
          icon={CheckCircle2}
          strip="bg-[#52B788]"
          iconCls="bg-[#EAF3EE] text-[#52B788]"
        />
        <SummaryCard
          label="قيد الانتظار"
          value={pending.length}
          icon={Clock}
          strip="bg-[#C77D2E]"
          iconCls="bg-[#F8E8D3] text-[#C77D2E]"
          valueCls={pending.length > 0 ? "text-[#C77D2E]" : undefined}
        />
        <SummaryCard
          label="إجمالي الطاقم"
          value={grandPresent}
          icon={Users}
          strip="bg-[#2D6A4F]"
          iconCls="bg-[#EAF3EE] text-[#2D6A4F]"
        />
        <SummaryCard
          label="تنبيهات الموازنة"
          value={deficits.length}
          icon={Scale}
          strip="bg-[#A4373A]"
          iconCls="bg-[#F8E2E3] text-[#A4373A]"
          valueCls={deficits.length > 0 ? "text-[#A4373A]" : undefined}
        />
      </section>

      {/* البطاقة المجمَّعة: الطاقم + الآليات — تظهر فقط بعد رفع جميع المراكز */}
      {allSubmitted && cols.length > 0 ? (
        <article className="relative overflow-hidden rounded-2xl border border-surface-300 bg-white shadow-soft-green">
          <span
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#52B788] via-[#2D6A4F] to-[#B08D57]"
            aria-hidden
          />
          <header className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3.5 pt-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <ClipboardList size={16} />
              </span>
              <div>
                <h3 className="font-display text-[15px] font-bold text-surface-900">
                  تكميل شعبة العمليات
                </h3>
                <p className="flex items-center gap-1.5 text-[11.5px] text-surface-500">
                  <CalendarDays size={12} /> {todayLabel()}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-[11.5px] font-bold text-brand-700">
                طاقم: <b>{grandPresent} / {grandRequired}</b> · آليات: <b>{vReady} / {allVehicles.length}</b>
              </span>
              <button
                type="button"
                onClick={exportAggregatePdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-surface-300 bg-white px-3 py-1.5 text-[11.5px] font-bold text-surface-700 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
              >
                <FileText size={14} /> تصدير PDF
              </button>
            </div>
          </header>

          {/* أعداد الطاقم */}
          <SubHead icon={Users} title="أعداد الطاقم" />
          <div className="overflow-x-auto border-t border-surface-200">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr>
                  <Th align="start">التخصص</Th>
                  {cols.map((c) => (
                    <Th key={c.id}>
                      {centerName(c)}
                      {c.call_sign ? <span className="ms-1 font-mono text-[10px] opacity-70">{c.call_sign}</span> : null}
                    </Th>
                  ))}
                  <Th>الإجمالي</Th>
                  <Th>النقص</Th>
                </tr>
              </thead>
              <tbody>
                {specialties.map((s) => {
                  let p = 0;
                  let r = 0;
                  for (const c of cols) {
                    p += present(c, s);
                    r += required(c, s);
                  }
                  const gap = p - r;
                  return (
                    <tr key={s} className="border-b border-surface-200 last:border-0 even:bg-[#FAFCFB]">
                      <td className="px-3.5 py-2.5 text-start font-display font-bold text-surface-900">{s}</td>
                      {cols.map((c) => (
                        <td key={c.id} className="px-3.5 py-2.5 text-center font-display font-bold tabular-nums">
                          <Pair p={present(c, s)} r={required(c, s)} />
                        </td>
                      ))}
                      <td className="px-3.5 py-2.5 text-center font-display font-bold tabular-nums">
                        <Pair p={p} r={r} />
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <Gap value={gap} />
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-[#52B788] bg-[#EAF3EE]">
                  <td className="px-3.5 py-2.5 text-start font-display text-[14px] font-extrabold text-[#1B4332]">
                    الإجمالي
                  </td>
                  {colTotals.map((t, i) => (
                    <td
                      key={cols[i].id}
                      className="px-3.5 py-2.5 text-center font-display text-[14px] font-extrabold tabular-nums text-[#1B4332]"
                    >
                      {t.p} / {t.r}
                    </td>
                  ))}
                  <td className="px-3.5 py-2.5 text-center font-display text-[14px] font-extrabold tabular-nums text-[#1B4332]">
                    {grandPresent} / {grandRequired}
                  </td>
                  <td className="px-3.5 py-2.5 text-center">
                    <Gap value={grandGap} big />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* الآليات */}
          <SubHead
            icon={Truck}
            title="الآليات"
            legend={
              <span className="flex items-center gap-2.5 text-[11px] font-normal normal-case tracking-normal text-surface-500">
                <LegendDot color="bg-[#52B788]" label="جاهزة" n={vReady} />
                <LegendDot color="bg-[#C77D2E]" label="عطلانة" n={vBroken} />
                <LegendDot color="bg-[#A4373A]" label="صيانة" n={vMaint} />
              </span>
            }
          />
          <div className="overflow-x-auto border-t border-surface-200">
            {allVehicles.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-surface-500">لا توجد آليات مسجّلة في التكاميل</p>
            ) : (
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr>
                    <Th align="start">الآلية</Th>
                    <Th align="start">النوع</Th>
                    <Th align="start">المركز</Th>
                    <Th align="start">الحالة</Th>
                  </tr>
                </thead>
                <tbody>
                  {allVehicles.map((v, i) => {
                    const [vtype, vplate] = v.name.split(" — ");
                    const pill = V_PILL[v.state] ?? V_PILL["جاهزة"];
                    return (
                      <tr
                        key={`${v.center}-${v.id}-${i}`}
                        className="border-b border-surface-200 last:border-0 even:bg-[#FAFCFB]"
                      >
                        <td className="px-3.5 py-2.5 font-display font-bold text-surface-900">{vtype}</td>
                        <td className="px-3.5 py-2.5 text-[11.5px] text-surface-500">
                          {v.state !== "جاهزة" && v.fault ? v.fault : vplate || "—"}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="inline-flex items-center rounded-full bg-surface-100 px-2.5 py-0.5 text-[11px] font-semibold text-surface-600">
                            {v.center}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${pill.cls}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
                            {v.state}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </article>
      ) : centers.length === 0 ? (
        <p className="rounded-2xl border border-surface-300 bg-white py-8 text-center text-sm text-surface-500 shadow-soft-green">
          لا توجد مراكز مرتبطة بحسابك
        </p>
      ) : submitted.length === 0 ? (
        <p className="rounded-2xl border border-surface-300 bg-white py-8 text-center text-sm text-surface-500 shadow-soft-green">
          لم يصل أي تكميل بعد اليوم.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-surface-300 bg-[#FAFCFB] px-6 py-9 text-center shadow-soft-green">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#F8E8D3] text-[#C77D2E]">
            <Clock size={22} />
          </span>
          <p className="text-[13.5px] font-bold text-surface-700">
            يظهر التكميل المجمَّع للشعبة بعد رفع جميع المراكز
          </p>
          <p className="text-[12px] text-surface-500">
            رُفع <b className="font-bold text-surface-700">{submitted.length}</b> من{" "}
            <b className="font-bold text-surface-700">{centers.length}</b> — متبقٍّ{" "}
            <b className="font-bold text-[#C77D2E]">{pending.length}</b> مراكز
          </p>
        </div>
      )}

      {/* قيد الانتظار */}
      {pending.length > 0 ? (
        <section>
          <SectionHead title="قيد الانتظار" accent="bg-[#C77D2E]">
            <span className="text-[11.5px] text-surface-500">
              <b className="font-bold text-surface-700">{pending.length}</b> مراكز لم ترفع التكميل بعد
            </span>
          </SectionHead>
          <div className="space-y-2.5">
            {pending.map((c) => (
              <div
                key={c.id}
                className="relative grid grid-cols-[auto_1fr_auto] items-center gap-3.5 overflow-hidden rounded-2xl border border-[#f0d9b3] bg-gradient-to-b from-[#fff7e8] to-[#F8E8D3] px-5 py-3.5"
              >
                <span className="absolute inset-x-0 top-0 h-[2px] bg-[#C77D2E]" aria-hidden />
                <span className="grid h-9 w-9 place-items-center rounded-[9px] bg-[#C77D2E] text-white">
                  <Clock size={16} />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[14px] font-bold text-surface-900">
                    {centerName(c)}
                    {c.call_sign ? (
                      <span className="ms-1.5 text-[11.5px] font-medium text-surface-500">({c.call_sign})</span>
                    ) : null}
                  </div>
                  <div className="text-[11.5px] text-surface-600">
                    قيد الانتظار · يمكن رفع <b className="font-bold text-surface-900">التكميل البديل</b> من صفحة الترحيب
                  </div>
                </div>
                <Link
                  to="/operations-welcome/substitute"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#f0d9b3] bg-white px-3.5 py-2 text-[12px] font-bold text-[#C77D2E] transition-colors hover:bg-[#F8E8D3]"
                >
                  رفع تكميل بديل
                </Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* الموازنة */}
      {deficits.length > 0 ? (
        <section>
          <SectionHead title="الموازنة" accent="bg-[#B08D57]">
            <span className="text-[11.5px] text-surface-500">تنفيذ نقل الموارد لمعالجة النقص بين المراكز</span>
          </SectionHead>
          <div className="space-y-2.5">
            {deficits.map((b) => {
              const cards = [];
              if (b.driverDeficit) {
                const donor = findDonor(balances, "سائق", b.center.id);
                cards.push(
                  <MozCard
                    key={`${b.center.id}-driver`}
                    title={`${centerName(b.center)}: سائقون ${b.drivers}/${MIN_DRIVERS}`}
                    severity="نقص"
                    severityCls="bg-[#A4373A]"
                    desc={
                      donor
                        ? `اقتراح: نقل سائق من ${centerName(donor.center)} (لديه ${donor.drivers})`
                        : "لا يوجد مركز فائض"
                    }
                    canTransfer={!!donor && !busy}
                    noDonor={!donor}
                    onTransfer={() => donor && doTransfer(donor.center.id, b.center.id, "سائق")}
                  />,
                );
              }
              if (b.otherDeficit) {
                const donor = findDonor(balances, "other", b.center.id);
                const spec = donor ? pickOtherSpecialty(donor.center) : null;
                cards.push(
                  <MozCard
                    key={`${b.center.id}-other`}
                    title={`${centerName(b.center)}: تخصصات أخرى ${b.others}/${MIN_OTHERS}`}
                    severity="نقص"
                    severityCls="bg-[#C77D2E]"
                    desc={
                      donor && spec
                        ? `اقتراح: نقل (${spec}) من ${centerName(donor.center)}`
                        : "لا يوجد مركز فائض"
                    }
                    canTransfer={!!donor && !!spec && !busy}
                    noDonor={!donor || !spec}
                    onTransfer={() => donor && spec && doTransfer(donor.center.id, b.center.id, spec)}
                  />,
                );
              }
              return cards;
            })}
          </div>
        </section>
      ) : submitted.length > 0 ? (
        <p className="flex items-center gap-1.5 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-bold text-brand-700">
          <CheckCircle2 size={16} /> جميع المراكز ضمن الحد الأدنى للجاهزية
        </p>
      ) : null}

      {/* الاعتماد */}
      {submitted.length > 0 ? (
        <section className="flex flex-wrap items-center gap-3 border-t border-surface-200 pt-4">
          {allApproved ? (
            <>
              <span className="flex items-center gap-1.5 text-sm font-bold text-brand-700">
                <CheckCircle2 size={16} /> معتمد · أُرسلت لعناد
              </span>
              <Button variant="secondary" onClick={exportAggregatePdf}>
                <FileText size={16} /> إصدار PDF
              </Button>
            </>
          ) : (
            <Button onClick={doApprove} loading={busy} disabled={pending.length > 0}>
              اعتماد التكاميل ← إرسال لعناد
            </Button>
          )}
          {pending.length > 0 && !allApproved ? (
            <span className="text-xs text-surface-500">
              لا يمكن الاعتماد حتى ترفع كل المراكز تكميلها.
            </span>
          ) : null}
        </section>
      ) : null}

      {details ? <DetailsModal center={details} onClose={() => setDetails(null)} /> : null}
    </div>
  );
}

// ────────────────────────── building blocks ──────────────────────────

function SummaryCard({
  label,
  value,
  icon: Icon,
  strip,
  iconCls,
  valueCls,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  strip: string;
  iconCls: string;
  valueCls?: string;
}) {
  return (
    <div className="relative flex items-center gap-3.5 overflow-hidden rounded-2xl border border-surface-300 bg-white px-5 py-4 shadow-soft-green">
      <span className={`absolute inset-x-0 top-0 h-[2px] ${strip}`} aria-hidden />
      <span className={`grid h-[38px] w-[38px] place-items-center rounded-[10px] ${iconCls}`}>
        <Icon size={20} />
      </span>
      <div className="flex flex-col">
        <span className="text-[11.5px] text-surface-500">{label}</span>
        <span
          className={`font-display text-[26px] font-extrabold leading-none tabular-nums ${valueCls ?? "text-surface-900"}`}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function SubHead({
  icon: Icon,
  title,
  legend,
}: {
  icon: typeof Users;
  title: string;
  legend?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 px-5 pb-2 pt-3.5">
      <Icon size={14} className="text-surface-400" />
      <span className="font-display text-[12px] font-bold uppercase tracking-[0.08em] text-surface-500">
        {title}
      </span>
      {legend ? <span className="ms-auto">{legend}</span> : null}
    </div>
  );
}

function LegendDot({ color, label, n }: { color: string; label: string; n: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label} <b className="font-bold text-surface-700">{n}</b>
    </span>
  );
}

function Th({ children, align = "center" }: { children: React.ReactNode; align?: "start" | "center" }) {
  return (
    <th
      className={`whitespace-nowrap bg-[#1B4332] px-3.5 py-2.5 font-display text-[12px] font-semibold text-white ${
        align === "start" ? "text-start" : "text-center"
      }`}
    >
      {children}
    </th>
  );
}

function Pair({ p, r }: { p: number; r: number }) {
  if (p === 0 && r === 0) return <span className="text-surface-300">—</span>;
  const short = p < r;
  return (
    <span className={`inline-flex items-center gap-1 ${short ? "text-[#A4373A]" : "text-surface-700"}`}>
      {p}
      <span className="text-[11px] font-medium text-surface-400">/ {r}</span>
    </span>
  );
}

function Gap({ value, big }: { value: number; big?: boolean }) {
  const cls = value < 0 ? "text-[#A4373A]" : "text-[#1B4332]";
  const text = value < 0 ? `−${Math.abs(value)}` : value > 0 ? `+${value}` : "0";
  return (
    <span className={`font-display font-bold tabular-nums ${cls} ${big ? "text-[14px]" : ""}`}>{text}</span>
  );
}

function SectionHead({
  title,
  accent,
  children,
}: {
  title: string;
  accent: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3.5 px-0.5">
      <h3 className="flex items-center gap-2.5 font-display text-[15px] font-bold text-surface-900">
        <span className={`h-[18px] w-1 rounded-sm ${accent}`} />
        {title}
      </h3>
      {children}
    </div>
  );
}

function MozCard({
  title,
  severity,
  severityCls,
  desc,
  canTransfer,
  noDonor,
  onTransfer,
}: {
  title: string;
  severity: string;
  severityCls: string;
  desc: string;
  canTransfer: boolean;
  noDonor: boolean;
  onTransfer: () => void;
}) {
  return (
    <div className="relative grid grid-cols-[auto_1fr_auto] items-center gap-4 overflow-hidden rounded-2xl border border-[#efc8c9] bg-white px-5 py-4">
      <span className="absolute inset-x-0 top-0 h-[2px] bg-[#A4373A]" aria-hidden />
      <span className="grid h-[38px] w-[38px] place-items-center rounded-[10px] bg-[#F8E2E3] text-[#A4373A]">
        <AlertTriangle size={18} />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-display text-[13.5px] font-bold text-surface-900">
          {title}
          <span className={`rounded-full px-2 py-px text-[10.5px] font-extrabold text-white ${severityCls}`}>
            {severity}
          </span>
        </div>
        <div className="mt-0.5 text-[12px] text-surface-500">{desc}</div>
      </div>
      <button
        type="button"
        disabled={!canTransfer}
        onClick={onTransfer}
        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12.5px] font-bold transition-[filter] ${
          noDonor
            ? "cursor-not-allowed border border-[#A4373A] bg-[#F8E2E3] text-[#A4373A]"
            : "border border-[#A4373A] bg-[#A4373A] text-white hover:brightness-110 disabled:cursor-not-allowed disabled:border-surface-200 disabled:bg-surface-100 disabled:text-surface-400"
        }`}
      >
        <Repeat size={13} /> تنفيذ النقل
      </button>
    </div>
  );
}

function DetailsModal({ center, onClose }: { center: RabeaCenter; onClose: () => void }) {
  const p = center.payload;
  return (
    <Modal
      open
      onClose={onClose}
      title={`تفاصيل تكميل — ${centerName(center)}`}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          إغلاق
        </Button>
      }
    >
      {p ? (
        <div className="space-y-4">
          <p className="text-sm text-surface-700">
            الفرقة المستلمة: <b className="text-surface-900">{p.team}</b> · الموجود:{" "}
            <b className="text-brand-700">{p.presentCount}</b> · المسؤول: {center.manager_name}
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(p.specCounts).map(([s, n]) => (
              <span
                key={s}
                className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-inset ring-brand-200"
              >
                {s}: {n}
                {center.required?.[s] != null ? (
                  <span className="font-normal text-brand-500"> / {center.required[s]}</span>
                ) : null}
              </span>
            ))}
          </div>
          {(p.named ?? [])
            .filter((n) => n.members.length > 0)
            .map((n) => (
              <div key={n.cat} className="text-sm">
                <span className="font-bold text-surface-700">{n.cat}:</span>{" "}
                {n.members.map((m) => `${m.name} (${m.specialty})`).join("، ")}
              </div>
            ))}
          {(p.vehicles ?? []).length > 0 ? (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-surface-700">
                <Truck size={15} /> الآليات
              </p>
              <div className="space-y-1.5">
                {p.vehicles?.map((v) => {
                  const pill = V_PILL[v.state] ?? V_PILL["جاهزة"];
                  return (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-sm"
                    >
                      <span className="font-medium text-surface-900">{v.name}</span>
                      <span className="flex items-center gap-2">
                        {v.state !== "جاهزة" && v.fault ? (
                          <span className="text-xs text-surface-500">{v.fault}</span>
                        ) : null}
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${pill.cls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
                          {v.state}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-surface-500">لا توجد تفاصيل.</p>
      )}
    </Modal>
  );
}
