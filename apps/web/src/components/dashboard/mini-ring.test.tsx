import { render, screen } from "@testing-library/react";

import { widgetRegistry } from "@/dashboard/widgets";
import { axeViolations } from "@/test/axe";

import { MiniRingWidget } from "./mini-ring";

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
vi.mock("@/goals/data", () => ({ readGoal: () => Promise.resolve(state.goal) }));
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
        {await MiniRingWidget({ home: null, config: { ...base, source: "habit", targetId: ID } })}
      </>,
    );
    expect(screen.getByText("75%")).toBeInTheDocument();
    first.unmount();
    state.habit = habit({ week: { completions: 2, target: 5 } });
    const second = render(
      <>
        {await MiniRingWidget({ home: null, config: { ...base, source: "habit", targetId: ID } })}
      </>,
    );
    expect(screen.getByText("2/5")).toBeInTheDocument();
    second.unmount();
    state.habit = habit({ todayState: "completed" });
    await show({ source: "habit", targetId: ID });
    expect(screen.getByText("✓")).toBeInTheDocument();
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
});
