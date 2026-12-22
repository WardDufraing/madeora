import { render, screen, within } from "@testing-library/react";

import type { HouseholdBalance } from "@/points/balance";
import type { DateTimeFormats } from "@/invitations/format";
import { axeViolations } from "@/test/axe";

import { HouseholdBalanceWidget } from "./points-widgets";

interface State {
  balance: { status: string; value?: HouseholdBalance } | null;
  members: { status: string; value: never[] };
}
const state = vi.hoisted((): State => ({ balance: null, members: { status: "ok", value: [] } }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages: en, namespace: namespace as "Points" }),
      ),
  };
});
vi.mock("@/points/data", () => ({
  getHouseholdBalance: () => Promise.resolve(state.balance),
  getLeaderboard: vi.fn(),
  getPointSummary: vi.fn(),
  getWeeklyPoints: vi.fn(),
  listRewards: vi.fn(),
}));
vi.mock("@/tasks/data", () => ({ listTaskMembers: () => Promise.resolve(state.members) }));
vi.mock("@/components/vacations/vacations-page", () => ({
  serverPerson: () =>
    Promise.resolve((person: { me: boolean; member: string }) =>
      person.me ? "You" : `Member ${person.member}`,
    ),
}));

const formats: DateTimeFormats = {
  timeZone: "Europe/Brussels",
  dateFormat: "ymd-dash",
  timeFormat: "24h",
  locale: "en",
};

function balance(overrides: Partial<HouseholdBalance>): { status: "ok"; value: HouseholdBalance } {
  return {
    status: "ok",
    value: {
      visible: true,
      period: "week",
      startsOn: "2026-12-21",
      endsOn: "2026-12-27",
      members: [],
      ...overrides,
    },
  };
}

async function show(period: "week" | "month" = "week") {
  return render(await HouseholdBalanceWidget({ homeId: "h", period, formats }));
}

describe("HouseholdBalanceWidget", () => {
  it("shows each adult's chores and share, listed by name and not by count", async () => {
    state.members = { status: "ok", value: [] };
    state.balance = balance({
      members: [
        { member: "b", me: false, completed: 1 },
        { member: "a", me: true, completed: 3 },
        { member: "c", me: false, completed: 0 },
      ],
    });
    const { container } = await show();
    const rows = within(screen.getByTestId("household-balance-members")).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Member b1 chore · 25%",
      "Member c0 chores · 0%",
      "You3 chores · 75%",
    ]);
    expect(screen.getByRole("progressbar", { name: /You/ })).toHaveAttribute("aria-valuenow", "75");
    expect(screen.getByText(/This is a split, not a score/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("says so when nothing was completed yet", async () => {
    state.balance = balance({ members: [{ member: "a", me: true, completed: 0 }] });
    await show();
    expect(
      screen.getByText(/No chores have been completed in this period yet/),
    ).toBeInTheDocument();
  });

  it("shows a child no numbers", async () => {
    state.balance = balance({ visible: false, startsOn: null, endsOn: null });
    await show();
    expect(screen.getByText("Only for adults")).toBeInTheDocument();
    expect(screen.queryByTestId("household-balance-members")).not.toBeInTheDocument();
  });

  it("fails calmly", async () => {
    state.balance = { status: "unavailable" };
    await show();
    expect(screen.getByText("Points could not be loaded")).toBeInTheDocument();
  });
});
