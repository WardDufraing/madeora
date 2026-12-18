import { render, screen } from "@testing-library/react";

import { widgetRegistry } from "@/dashboard/widgets";
import { axeViolations } from "@/test/axe";

import { MultiRingWidget } from "./multi-ring";

interface State {
  goal: unknown;
  habit: unknown;
}
const state = vi.hoisted((): State => ({ goal: null, habit: null }));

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
  readGoalEntries: () => Promise.resolve({ status: "ok", value: { entries: [], hasMore: false } }),
}));
vi.mock("@/habits/data", () => ({ readHabit: () => Promise.resolve(state.habit) }));

const GOAL = "6c0f6d0e-0000-4000-8000-000000000001";
const HABIT = "6c0f6d0e-0000-4000-8000-000000000002";
const base = widgetRegistry["multi-ring"].config.parse({});

const goal = {
  status: "ok",
  value: {
    id: GOAL,
    homeId: null,
    kind: "measurable",
    title: "Run 100 km",
    status: "active",
    target: 100,
    total: 25,
    reached: false,
    actions: { contribute: true, achieve: true },
  },
};
const habit = {
  status: "ok",
  value: {
    id: HABIT,
    homeId: null,
    name: "Read",
    status: "active",
    progress: null,
    week: null,
    todayState: "completed",
    access: "edit",
    todayBlock: null,
    todayCheckin: null,
    today: "2026-01-01",
  },
};

async function show(items: (typeof base)["items"]) {
  const node = await MultiRingWidget({ home: null, config: { ...base, items } });
  return render(<>{node}</>).container;
}

describe("MultiRingWidget", () => {
  it("asks to add rings when none are chosen", async () => {
    await show([]);
    expect(screen.getByText("Add goals or habits in settings.")).toBeInTheDocument();
  });

  it("shows several goals and habits as rings in one card", async () => {
    state.goal = goal;
    state.habit = habit;
    const container = await show([
      { source: "goal", targetId: GOAL },
      { source: "habit", targetId: HABIT },
    ]);
    expect(screen.getAllByTestId("progress-ring")).toHaveLength(2);
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read" })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("marks a ring that is gone or from another context, and still shows the others", async () => {
    state.goal = {
      ...goal,
      value: { ...goal.value, homeId: "8c0f6d0e-0000-4000-8000-000000000001" },
    };
    state.habit = habit;
    await show([
      { source: "goal", targetId: GOAL },
      { source: "habit", targetId: HABIT },
    ]);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getAllByTestId("progress-ring")).toHaveLength(1);
  });

  it("marks an archived goal unavailable and a failed read as an error cell", async () => {
    state.goal = { ...goal, value: { ...goal.value, status: "archived" } };
    state.habit = { status: "unavailable" };
    await show([
      { source: "goal", targetId: GOAL },
      { source: "habit", targetId: HABIT },
    ]);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    expect(screen.queryAllByTestId("progress-ring")).toHaveLength(0);
  });

  it("rejects more than six rings and non-UUID ids", () => {
    const item = { source: "goal", targetId: GOAL };
    const parse = (items: unknown) => widgetRegistry["multi-ring"].config.safeParse({ items });
    expect(parse(Array.from({ length: 6 }, () => item)).success).toBe(true);
    expect(parse(Array.from({ length: 7 }, () => item)).success).toBe(false);
    expect(parse([{ source: "goal", targetId: "nope" }]).success).toBe(false);
  });

  it("puts at most two rings side by side on a narrow card, however many there are", async () => {
    state.goal = goal;
    state.habit = habit;
    await show([
      { source: "goal", targetId: GOAL },
      { source: "habit", targetId: HABIT },
      { source: "goal", targetId: GOAL },
    ]);
    const list = screen.getByTestId("multi-ring");
    // The column counts sit on the scaled box, which switches between them by the card's own width.
    const box = list.closest<HTMLElement>("[data-scaled-inner]");
    expect(box?.style.getPropertyValue("--cols-phone")).toBe("2");
    expect(box?.style.getPropertyValue("--cols-wide")).toBe("3");
    expect(list).toHaveClass("justify-center", "flex-wrap");
  });
});
