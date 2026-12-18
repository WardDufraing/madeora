import { render, screen } from "@testing-library/react";

import { widgetRegistry } from "@/dashboard/widgets";
import { axeViolations } from "@/test/axe";

import { MiniRingWidget } from "./mini-ring";

interface State {
  entries: unknown;
  goal: unknown;
  habit: unknown;
}
const state = vi.hoisted((): State => ({
  entries: { status: "ok", value: { entries: [], hasMore: false } },
  goal: null,
  habit: null,
}));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("@/i18n/messages/en.json");
  return {
    getTranslations: (namespace: string) =>
      Promise.resolve(
        createTranslator({ locale: "en", messages: en, namespace: namespace as "Dashboard" }),
      ),
  };
});
vi.mock("./ring-action", () => ({
  RingActionButton: ({ action }: { action: { kind: string } }) => (
    <button type="button" data-testid="ring-action" data-kind={action.kind}>
      {action.kind}
    </button>
  ),
}));
vi.mock("@/goals/data", () => ({
  readGoal: () => Promise.resolve(state.goal),
  readGoalEntries: () => Promise.resolve(state.entries),
}));
vi.mock("@/habits/data", () => ({ readHabit: () => Promise.resolve(state.habit) }));

const ID = "6c0f6d0e-0000-4000-8000-000000000001";
const HOME = { id: "8c0f6d0e-0000-4000-8000-000000000001", name: "Home" };
const base = widgetRegistry["mini-ring"].config.parse({});

async function show(
  over: Partial<typeof base>,
  home: { id: string; name: string } | null = null,
): Promise<HTMLElement> {
  const node = await MiniRingWidget({ home, config: { ...base, ...over } });
  return render(<>{node}</>).container;
}

const ok = (value: Record<string, unknown>) => ({ status: "ok", value });
const goal = (over: Record<string, unknown> = {}) =>
  ok({
    id: ID,
    homeId: null,
    kind: "measurable",
    title: "Run 100 km",
    status: "active",
    target: 100,
    total: 25,
    reached: false,
    revision: 3,
    unit: "km",
    unitKind: "preset",
    actions: { contribute: true, achieve: true },
    ...over,
  });
const habit = (over: Record<string, unknown> = {}) =>
  ok({
    id: ID,
    homeId: null,
    name: "Read",
    status: "active",
    progress: null,
    week: null,
    todayState: "open",
    access: "edit",
    revision: 2,
    todayBlock: null,
    contributionBlock: null,
    todayCheckin: null,
    today: "2026-01-01",
    tracking: { unit: null, unitKind: null, quickAdds: [] },
    ...over,
  });

describe("MiniRingWidget", () => {
  it("asks to choose when nothing is chosen", async () => {
    await show({});
    expect(screen.getByText("Choose a goal or habit in settings.")).toBeInTheDocument();
  });

  it("shows a measurable goal as a percentage ring with its name", async () => {
    state.goal = goal();
    await show({ source: "goal", targetId: ID });
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Run 100 km" })).toBeInTheDocument();
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "0.250");
  });

  it("fills a reached goal and a completion goal once achieved", async () => {
    state.goal = goal({ total: 120, reached: true });
    const { unmount } = render(
      <>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>,
    );
    expect(screen.getByTestId("progress-ring")).toHaveAttribute("data-fraction", "1.000");
    unmount();
    state.goal = goal({ kind: "completion", target: null, status: "achieved" });
    await show({ targetId: ID });
    expect(screen.getByText("✓")).toBeInTheDocument();
  });

  it("shows a numeric habit's day, a weekly habit's week and a daily habit's day", async () => {
    state.habit = habit({
      progress: { total: 3, target: 4, met: false },
    });
    const first = render(
      <>
        {await MiniRingWidget({
          home: null,
          config: { ...base, source: "habit", targetId: ID },
        })}
      </>,
    );
    expect(screen.getByText("75%")).toBeInTheDocument();
    first.unmount();
    state.habit = habit({ week: { completions: 2, target: 5 } });
    const second = render(
      <>
        {await MiniRingWidget({
          home: null,
          config: { ...base, source: "habit", targetId: ID },
        })}
      </>,
    );
    expect(screen.getByText("2/5")).toBeInTheDocument();
    second.unmount();
    state.habit = habit({ todayState: "completed" });
    await show({ source: "habit", targetId: ID });
    expect(screen.getByText("✓")).toBeInTheDocument();
  });

  it("can print the amount against the target instead of a percentage", async () => {
    state.goal = goal();
    await show({ source: "goal", targetId: ID, display: "unit" });
    expect(screen.getByText("25/100")).toBeInTheDocument();
  });

  it("offers the action the viewer may take on the ring", async () => {
    state.goal = goal();
    const first = render(
      <>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>,
    );
    expect(screen.getByTestId("ring-action")).toHaveAttribute("data-kind", "goal-add");
    first.unmount();
    state.goal = goal({ kind: "completion", target: null, total: 0 });
    const second = render(
      <>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>,
    );
    expect(screen.getByTestId("ring-action")).toHaveAttribute("data-kind", "goal-achieve");
    second.unmount();
    state.habit = habit({
      progress: { total: 1, target: 4, met: false },
      tracking: { unit: "ml", unitKind: "preset", quickAdds: [250] },
    });
    const third = render(
      <>
        {await MiniRingWidget({
          home: null,
          config: { ...base, source: "habit", targetId: ID },
        })}
      </>,
    );
    expect(screen.getByTestId("ring-action")).toHaveAttribute("data-kind", "habit-add");
    third.unmount();
    state.habit = habit();
    await show({ source: "habit", targetId: ID });
    expect(screen.getByTestId("ring-action")).toHaveAttribute("data-kind", "habit-check");
  });

  it("offers nothing to someone who may only view, or once done today", async () => {
    state.goal = goal({ actions: { contribute: false, achieve: false } });
    const first = render(
      <>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>,
    );
    expect(screen.queryByTestId("ring-action")).not.toBeInTheDocument();
    first.unmount();
    state.habit = habit({ access: "view" });
    const second = render(
      <>
        {await MiniRingWidget({
          home: null,
          config: { ...base, source: "habit", targetId: ID },
        })}
      </>,
    );
    expect(screen.queryByTestId("ring-action")).not.toBeInTheDocument();
    second.unmount();
    state.habit = habit({ todayState: "completed" });
    await show({ source: "habit", targetId: ID });
    expect(screen.queryByTestId("ring-action")).not.toBeInTheDocument();
  });

  it("says so for a goal or habit that is gone, archived or from another context", async () => {
    state.goal = { status: "not-found" };
    await show({ targetId: ID });
    expect(screen.getByText("This goal or habit is no longer available.")).toBeInTheDocument();
  });

  it("does not show a goal of another context or an archived one", async () => {
    state.goal = goal({ homeId: HOME.id });
    const first = render(
      <>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>,
    );
    expect(screen.getByText("This goal or habit is no longer available.")).toBeInTheDocument();
    first.unmount();
    state.goal = goal({ status: "archived" });
    await show({ targetId: ID });
    expect(screen.getByText("This goal or habit is no longer available.")).toBeInTheDocument();
  });

  it("says so when the read fails, and has no accessibility violations", async () => {
    state.goal = { status: "unavailable" };
    const container = await show({ targetId: ID });
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  describe("the goal check counts once a day", () => {
    const entry = (over: Record<string, unknown> = {}) => ({
      id: "e1",
      kind: "contribution",
      quantity: 1,
      mine: true,
      action: "reverse",
      source: "ring",
      status: "active",
      recordedAt: new Date().toISOString(),
      ...over,
    });
    const withEntries = (entries: unknown[]) => {
      state.entries = { status: "ok", value: { entries, hasMore: false } };
    };
    const kindAfter = async () => {
      state.goal = goal({ timeZone: "UTC", today: new Date().toISOString().slice(0, 10) });
      render(<>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>);
      return screen.queryByTestId("ring-action")?.getAttribute("data-kind") ?? null;
    };

    it("offers an add when nothing was checked today", async () => {
      withEntries([]);
      expect(await kindAfter()).toBe("goal-add");
    });

    it("offers taking the check back after one today", async () => {
      withEntries([entry()]);
      expect(await kindAfter()).toBe("goal-checked");
    });

    it("ignores checks of yesterday, of others, reversed ones and other amounts", async () => {
      withEntries([
        entry({ recordedAt: new Date(Date.now() - 36 * 3600_000).toISOString() }),
        entry({ mine: false }),
        entry({ status: "reversed" }),
        entry({ source: "app" }),
        entry({ source: "widget" }),
        entry({ action: null }),
      ]);
      expect(await kindAfter()).toBe("goal-add");
    });

    it("follows the goal's own day, not UTC", async () => {
      // 23:30 UTC is already the next day in Auckland: the goal's today is the next date.
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-03-10T23:30:00Z"));
      withEntries([entry({ recordedAt: "2026-03-10T23:10:00Z" })]);
      state.goal = goal({ timeZone: "Pacific/Auckland", today: "2026-03-11" });
      render(<>{await MiniRingWidget({ home: null, config: { ...base, targetId: ID } })}</>);
      expect(screen.getByTestId("ring-action")).toHaveAttribute("data-kind", "goal-checked");
      vi.useRealTimers();
    });

    it("offers nothing when the entries cannot be read, rather than risking a second add", async () => {
      state.entries = { status: "unavailable" };
      expect(await kindAfter()).toBeNull();
    });
  });
});
