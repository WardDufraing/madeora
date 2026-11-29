import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CalendarMiniMonth, calendarDayAnchor } from "./calendar-mini-month";

const weeks = [
  [
    "2026-11-23",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28",
    "2026-11-29",
  ],
  [
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
    "2026-12-06",
  ],
] as const;

function renderMonth(counts: Record<string, number>) {
  return render(
    <CalendarMiniMonth
      weeks={weeks}
      inRange={(date) => date.startsWith("2026-11")}
      today="2026-11-29"
      counts={new Map(Object.entries(counts))}
      weekdays={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
      weekdaysLong={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]}
      label="Month overview, November 2026"
      countText={(count) => `${String(count)} items`}
      dateText={(date) => `date ${date}`}
      todayText="today"
      dayLabel={(date) => String(Number(date.slice(8)))}
    />,
  );
}

describe("CalendarMiniMonth", () => {
  it("links a day that holds something to its place in the list, and says how much", () => {
    renderMonth({ "2026-11-29": 3 });
    const day = screen.getByRole("link");
    expect(day).toHaveAttribute("href", `#${calendarDayAnchor("2026-11-29")}`);
    expect(day).toHaveAccessibleName("date 2026-11-29, today, 3 items");
    expect(day).toHaveAttribute("aria-current", "date");
  });

  it("shows an empty day as plain text, not a link", () => {
    renderMonth({ "2026-11-29": 1 });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    const cell = screen
      .getAllByTestId("calendar-mini-day")
      .find((item) => item.getAttribute("data-date") === "2026-11-24");
    expect(cell?.tagName).toBe("SPAN");
    expect(cell && within(cell).queryByText(/items/u)).toBeNull();
  });

  it("gives days outside the counted set no dots and no link", () => {
    renderMonth({});
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    const cell = screen
      .getAllByTestId("calendar-mini-day")
      .find((item) => item.getAttribute("data-date") === "2026-12-02");
    expect(cell?.querySelectorAll(".bg-accent")).toHaveLength(0);
  });

  it("shows at most three dots, however many items a day holds", () => {
    renderMonth({ "2026-11-29": 9 });
    expect(screen.getByRole("link").querySelectorAll(".bg-accent")).toHaveLength(3);
  });

  it("names the weekdays in full for assistive technology", () => {
    renderMonth({});
    expect(screen.getByTitle("Monday")).toHaveTextContent("Mon");
    expect(
      screen.getByRole("table", { name: "Month overview, November 2026" }),
    ).toBeInTheDocument();
  });
});
