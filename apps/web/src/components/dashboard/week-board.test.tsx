import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/messages/en.json";
import type { DayItem } from "@/dashboard/day-items";

import { WeekBoard } from "./week-board";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const days = ["2026-12-21", "2026-12-22", "2026-12-23"].map((date, index) => ({
  date,
  label: `D${String(index)}`,
  longLabel: `Day ${String(index)}`,
  today: index === 1,
}));
const item = (over: Partial<DayItem>): DayItem => ({
  key: "task:t1:2026-12-22",
  kind: "task",
  title: "Pay bill",
  date: "2026-12-22",
  startMinutes: null,
  done: false,
  overdue: false,
  href: "/tasks/t1",
  move: { kind: "task", id: "t1", revision: 3 },
  ...over,
});

function renderBoard(items: DayItem[]) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <WeekBoard days={days} items={items} times={{}} homeId={null} />
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  refresh.mockClear();
});

describe("WeekBoard", () => {
  it("moves a task with the menu and refreshes", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ revision: 4 }, { status: 200 }));
    renderBoard([item({})]);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /Move Pay bill to another day/ }),
      "2026-12-23",
    );
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/v1/tasks/t1/due-date");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(typeof init?.body === "string" ? init.body : "{}")).toEqual({
      expectedRevision: 3,
      dueDate: "2026-12-23",
    });
    expect(screen.getByTestId("week-day-2026-12-23")).toHaveTextContent("Pay bill");
  });

  it("puts the item back and says so when the server refuses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ error: "stale" }, { status: 409 }),
    );
    renderBoard([item({})]);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /Move Pay bill to another day/ }),
      "2026-12-23",
    );
    expect(await screen.findByText(/could not be moved|changed elsewhere/)).toBeInTheDocument();
    expect(screen.getByTestId("week-day-2026-12-22")).toHaveTextContent("Pay bill");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("offers no move for an event", () => {
    renderBoard([item({ kind: "event", key: "e1", move: null })]);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("link", { name: "Pay bill" })).toBeInTheDocument();
  });
});
