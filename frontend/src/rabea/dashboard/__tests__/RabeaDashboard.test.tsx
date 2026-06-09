import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { RabeaShell } from "../RabeaShell";
import { RabeaHomePage } from "../RabeaHomePage";
import { RabeaRollCallPage } from "../RabeaRollCallPage";
import { RabeaUnderConstruction } from "../RabeaUnderConstruction";
import { setRabeaMode } from "../../rabeaSession";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>صفحة الدخول</div>} />
        <Route path="/operations-panel" element={<RabeaShell />}>
          <Route index element={<RabeaHomePage />} />
          <Route path="roll-call" element={<RabeaRollCallPage />} />
          <Route path=":section" element={<RabeaUnderConstruction />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("Rabea control panel", () => {
  afterEach(() => setRabeaMode(false));

  it("redirects to /login when not in rabea mode", () => {
    setRabeaMode(false);
    renderAt("/operations-panel");
    expect(screen.getByText("صفحة الدخول")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "لوحة التحكم" }),
    ).not.toBeInTheDocument();
  });

  it("renders the home dashboard with the six cards + top bar", () => {
    setRabeaMode(true);
    renderAt("/operations-panel");
    expect(
      screen.getByRole("heading", { name: "لوحة التحكم" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/يحتاج تدخلك/)).toBeInTheDocument();
    expect(screen.getByText("التكميل اليومي")).toBeInTheDocument();
    expect(screen.getByText("الحوادث")).toBeInTheDocument();
    expect(screen.getByText("وضع المراكز")).toBeInTheDocument();
    expect(screen.getByText("جدول الاستلام")).toBeInTheDocument();
    expect(screen.getByText("تقارير الاستلامات")).toBeInTheDocument();
    expect(screen.getByText("التنبيهات")).toBeInTheDocument();
    // top bar
    expect(screen.getByText("نظام إنجاز")).toBeInTheDocument();
    expect(screen.getByText("لوحة شعبة العمليات")).toBeInTheDocument();
  });

  it("navigates from the roll-call card to the roll-call tab", async () => {
    const user = userEvent.setup();
    setRabeaMode(true);
    renderAt("/operations-panel");
    await user.click(screen.getByRole("button", { name: /إدارة الجدول/ }));
    expect(
      screen.getByRole("heading", { name: "جدول الاستلام" }),
    ).toBeInTheDocument();
  });

  it("roll-call tab: calendar, day details, monthly modal", async () => {
    const user = userEvent.setup();
    setRabeaMode(true);
    renderAt("/operations-panel/roll-call");

    expect(
      screen.getByRole("heading", { name: "جدول الاستلام" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/شهر مايو/)).toBeInTheDocument();
    expect(screen.getByText("أحد")).toBeInTheDocument();
    expect(screen.getByText(/تفاصيل استلام/)).toBeInTheDocument();
    expect(screen.getByText("👮 ضابط الاستلام")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "تعيين شهري" }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: /تعيين ضباط الاستلام/ }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "إلغاء" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the light under-construction panel for unbuilt tabs", () => {
    setRabeaMode(true);
    renderAt("/operations-panel/balance");
    expect(screen.getByText("هذا القسم تحت الإنشاء")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "العودة للرئيسية" }),
    ).toBeInTheDocument();
  });
});
