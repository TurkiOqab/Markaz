import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";

type FetchMock = ReturnType<typeof vi.fn>;

function json(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

describe("Building page", () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/building");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
  });

  it("loads the building and shows the main info hero band", async () => {
    const buildingPayload = {
      id: 1,
      name: "مركز الدفاع المدني الرئيسي",
      address: "شارع الملك فهد",
      notes: null,
      created_at: "2026-01-01T00:00:00",
      updated_at: "2026-01-01T00:00:00",
    };
    const emptyPage = { items: [], total: 0, page: 1, page_size: 1 };

    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      if (url.includes("/api/auth/status")) {
        return Promise.resolve(
          json({ data: { setup_complete: true, authenticated: true } }),
        );
      }
      if (url.endsWith("/api/building")) {
        return Promise.resolve(json({ data: buildingPayload }));
      }
      return Promise.resolve(json({ data: emptyPage }));
    });

    render(<App />);

    // The unified Hero shows the actual building name as the page H1 —
    // the old «المبنى» page title is gone (the sidebar already labels it).
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "مركز الدفاع المدني الرئيسي" }),
      ).toBeInTheDocument();
    });
  });
});
