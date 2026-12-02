import { render, screen, within } from "@testing-library/react";

import type { Occurrence } from "@/calendar/shapes";
import { axeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/intl";

import { TimeGrid, type TimeGridProps } from "./time-grid";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages: en, namespace: namespace as "Calendar" }),
      ),
  };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const occurrence = (id: string, startsAt: string, endsAt: string): Occurrence => ({
  eventId: `00000000-0000-4000-8000-00000000000${id}`,
  on: null,
  kind: "home",
  sharedBy: null,
  title: `Event ${id}`,
  location: null,
  allDay: false,
  from: "2026-11-17",
  to: "2026-11-17",
  startsAt,
  endsAt,
  timezone: "UTC",
  recurring: false,
  changed: false,
  participants: [],
  workPeriod: false,
  source: "madeora",
  calendar: null,
  googleState: null,
});

const events = [
  occurrence("1", "2026-11-17T09:00:00Z", "2026-11-17T10:00:00Z"),
  occurrence("2", "2026-11-17T09:30:00Z", "2026-11-17T10:30:00Z"),
];

function props(overrides: Partial<TimeGridProps> = {}): TimeGridProps {
  return {
    dates: ["2026-11-16", "2026-11-17"],
    today: "2026-11-17",
    homeId: null,
    hideWork: false,
    canCreate: false,
    timeZone: "UTC",
    formats: { timeZone: "UTC", dateFormat: "ymd-dash", timeFormat: "24h", locale: "en" },
    title: "16 – 22 November",
    dateText: (date) => date,
    occurrences: (date) => (date === "2026-11-17" ? events : []),
    allDay: (date) => (date === "2026-11-16" ? [<li key="a">Holiday</li>] : []),
    block: (item, _date, style) => (
      <li key={item.eventId} data-testid="block" style={style}>
        {item.title}
      </li>
    ),
    ...overrides,
  };
}

describe("TimeGrid", () => {
  it("places blocks by time and splits overlapping events side by side", async () => {
    const { container } = renderWithIntl(await TimeGrid(props()));
    const blocks = screen.getAllByTestId("block");
    // 09:00 is two hours below the 07:00 start, at 3rem an hour; one hour is 3rem tall.
    expect(blocks[0]).toHaveStyle({ top: "96px", height: "48px", width: "50%" });
    expect(blocks[1]).toHaveStyle({ top: "120px", width: "50%" });
    expect(blocks[0]?.style.insetInlineStart).toBe("0%");
    expect(blocks[1]?.style.insetInlineStart).toBe("50%");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("puts all-day entries in the all-day row of their day and marks today", async () => {
    renderWithIntl(await TimeGrid(props()));
    const rows = screen.getAllByTestId("calendar-allday-row");
    expect(within(rows[0] as HTMLElement).getByText("Holiday")).toBeVisible();
    expect(within(rows[1] as HTMLElement).queryByText("Holiday")).not.toBeInTheDocument();
    const days = screen.getAllByTestId("calendar-grid-day");
    expect(days[1]).toHaveAttribute("aria-current", "date");
    expect(days[0]).not.toHaveAttribute("aria-current");
  });

  it("widens the hours for an early event and shows one column for a day", async () => {
    render(
      await TimeGrid(
        props({
          dates: ["2026-11-17"],
          occurrences: () => [occurrence("3", "2026-11-17T05:00:00Z", "2026-11-17T06:00:00Z")],
        }),
      ),
    );
    expect(screen.getAllByTestId("calendar-grid-column")).toHaveLength(1);
    expect(screen.getByText("05:00")).toBeInTheDocument();
    expect(screen.getByTestId("block")).toHaveStyle({ top: "0px" });
  });
});
