import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import en from "@/i18n/messages/en.json";
import { axeViolations } from "@/test/axe";

import { UpcomingEventsWidget } from "./upcoming-events-widget";

const upcoming = vi.hoisted((): { current: unknown } => ({ current: null }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: messages } = await import("@/i18n/messages/en.json");
  return {
    getLocale: () => Promise.resolve("en"),
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages, namespace: namespace as "Calendar" }),
      ),
  };
});
vi.mock("@/calendar/data", () => ({ readUpcoming: () => Promise.resolve(upcoming.current) }));
vi.mock("@/members/directory", () => ({ getHomeDirectory: () => Promise.resolve(null) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const formats = { locale: "en", timeZone: "UTC", dateFormat: "dd-mm-yyyy", timeFormat: "24h" };
const config = { layout: "agenda", days: 7, count: 5, emptyState: "full" } as const;
const today = new Date().toISOString().slice(0, 10);

function occurrence(id: string, title: string, over: Record<string, unknown> = {}) {
  return {
    eventId: id,
    on: null,
    kind: "personal",
    sharedBy: null,
    title,
    location: null,
    allDay: false,
    from: today,
    to: today,
    startsAt: `${today}T18:30:00Z`,
    endsAt: null,
    timezone: "UTC",
    recurring: false,
    changed: false,
    participants: [],
    workPeriod: false,
    source: "madeora",
    calendar: null,
    googleState: null,
    ...over,
  };
}

async function show(layout: "agenda" | "compact", warnings: unknown[] = []) {
  upcoming.current = {
    status: "ok",
    value: {
      occurrences: [
        occurrence("a", "Sport"),
        occurrence("b", "Birthday", {
          allDay: true,
          startsAt: null,
          source: "google",
          calendar: "someone@example.com",
        }),
      ],
      googleWarnings: warnings,
      timezone: "UTC",
      canCreate: true,
      more: false,
    },
  };
  const ui = await UpcomingEventsWidget({
    home: null,
    config: { ...config, layout },
    formats: formats as never,
  });
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("UpcomingEventsWidget", () => {
  it("groups by day with a Today heading, times and no repeated source text", async () => {
    const { container } = await show("agenda");
    const group = screen.getByRole("heading", { name: "Today" }).closest("section");
    expect(group).not.toBeNull();
    expect(within(group as HTMLElement).getByText("18:30")).toBeTruthy();
    expect(within(group as HTMLElement).getByText("All day")).toBeTruthy();
    // The calendar name is for screen readers only, never printed on the row.
    expect(screen.getByText(/From Google Calendar/).className).toContain("sr-only");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("has no day headings in the compact layout", async () => {
    await show("compact");
    expect(screen.queryByRole("heading", { name: "Today" })).toBeNull();
    expect(screen.getByText("Sport")).toBeTruthy();
  });

  it("says a calendar is not up to date in one quiet line, not a warning box", async () => {
    await show("agenda", [
      { calendar: "x@example.com", state: "stale", own: true, lastSyncedAt: null, sharedBy: null },
    ]);
    const hint = screen.getByTestId("google-warnings");
    expect(hint.textContent).toContain("Google Calendar may not be up to date.");
    expect(hint.textContent).not.toContain("x@example.com");
    expect(screen.getByRole("link", { name: "Check settings" })).toBeTruthy();
  });
});
