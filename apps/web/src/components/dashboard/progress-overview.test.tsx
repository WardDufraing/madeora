import { screen, within } from "@testing-library/react";
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

import { widgetRegistry } from "@/dashboard/widgets";
import { axeViolations } from "@/test/axe";
import { renderWithQuery } from "@/test/intl";

import { ProgressOverviewWidget } from "./progress-overview";

interface State {
  taskTotals: { completed: number; open: number; overdue: number } | "fail";
  goals: unknown;
  habits: unknown;
  taskCalls: { homeId: string | null; status: string; when: string }[];
}
const state = vi.hoisted((): State => ({
  taskTotals: { completed: 0, open: 0, overdue: 0 },
  goals: { status: "ok", value: { goals: [], counts: { active: 0, completed: 0, archived: 0 } } },
  habits: { status: "ok", value: { habits: [], counts: { active: 0, ended: 0, archived: 0 } } },
  taskCalls: [],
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
vi.mock("@/tasks/data", () => ({
  advanceSeries: () => Promise.resolve(),
  listTasks: (homeId: string | null, query: { status: string; when: string }) => {
    state.taskCalls.push({ homeId, status: query.status, when: query.when });
    if (state.taskTotals === "fail") return Promise.resolve({ status: "unavailable" });
    const total =
      query.status === "completed"
        ? state.taskTotals.completed
        : query.when === "overdue"
          ? state.taskTotals.overdue
          : state.taskTotals.open;
    return Promise.resolve({ status: "ok", value: { tasks: [], total } });
  },
}));
vi.mock("@/goals/data", () => ({ readGoals: () => Promise.resolve(state.goals) }));
vi.mock("@/habits/data", () => ({ readHabits: () => Promise.resolve(state.habits) }));

const config = widgetRegistry["progress-overview"].config.parse({});

/** Server components are async functions: call them (and their children's) before rendering. */
async function resolve(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolve));
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<{ children?: ReactNode }>;
  if (typeof element.type === "function") {
    const component = element.type as (props: unknown) => ReactNode | Promise<ReactNode>;
    return resolve(await component(element.props));
  }
  const children = await Promise.all(Children.toArray(element.props.children).map(resolve));
  return cloneElement(element, undefined, ...children);
}

async function renderWidget(
  overrides: Partial<typeof config> = {},
  home: { id: string; name: string } | null = null,
) {
  const resolved = await resolve(
    await ProgressOverviewWidget({ home, config: { ...config, ...overrides } }),
  );
  return renderWithQuery(<>{resolved}</>);
}

const goal = (over: Record<string, unknown>) => ({
  id: "6c0f6d0e-0000-4000-8000-000000000001",
  kind: "measurable",
  title: "Run 100 km",
  target: 100,
  total: 25,
  reached: false,
  ...over,
});

const habit = (over: Record<string, unknown>) => ({
  id: "7c0f6d0e-0000-4000-8000-000000000001",
  name: "Read",
  streak: { current: 4, unit: "occurrences", longestOccurrences: 8, longestWeeks: 2 },
  ...over,
});

beforeEach(() => {
  state.taskTotals = { completed: 3, open: 1, overdue: 1 };
  state.goals = {
    status: "ok",
    value: { goals: [goal({})], counts: { active: 1, completed: 2, archived: 0 } },
  };
  state.habits = {
    status: "ok",
    value: { habits: [habit({})], counts: { active: 1, ended: 0, archived: 0 } },
  };
  state.taskCalls = [];
});

describe("ProgressOverviewWidget", () => {
  it("shows tasks done as a ring with its numbers, goals as rings and habit streaks", async () => {
    await renderWidget();
    expect(screen.getByTestId("progress-tasks-summary")).toHaveTextContent("3 done · 1 still open");
    expect(screen.getByTestId("progress-tasks-overdue")).toHaveTextContent("1 overdue");
    const goalItem = screen.getByTestId("progress-goal");
    expect(within(goalItem).getByText("25%")).toBeInTheDocument();
    expect(screen.getByTestId("progress-goals-summary")).toHaveTextContent(
      "1 active goal · 2 achieved",
    );
    expect(screen.getByTestId("progress-streak")).toHaveTextContent("4 in a row");
    expect(screen.getAllByTestId("progress-ring")[0]).toHaveAttribute("data-fraction", "0.750");
  });

  it("reads only totals of the widget's own context, one task per read", async () => {
    await renderWidget({}, { id: "8c0f6d0e-0000-4000-8000-000000000001", name: "Home" });
    expect(state.taskCalls).toHaveLength(3);
    expect(new Set(state.taskCalls.map((call) => call.homeId))).toEqual(
      new Set(["8c0f6d0e-0000-4000-8000-000000000001"]),
    );
  });

  it("says so for a part that cannot be read and still shows the others", async () => {
    state.taskTotals = "fail";
    await renderWidget();
    expect(
      within(screen.getByTestId("progress-tasks")).getByText(/could not be loaded/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("progress-goal")).toBeInTheDocument();
  });

  it("shows friendly empty states and skips the parts that are switched off", async () => {
    state.taskTotals = { completed: 0, open: 0, overdue: 0 };
    state.goals = {
      status: "ok",
      value: { goals: [], counts: { active: 0, completed: 0, archived: 0 } },
    };
    await renderWidget({ showHabits: false });
    expect(screen.getByText("No tasks yet.")).toBeInTheDocument();
    expect(screen.getByText("No goals yet.")).toBeInTheDocument();
    expect(screen.queryByTestId("progress-habits")).toBeNull();
  });

  it("asks to choose something when every part is off, and reads nothing", async () => {
    await renderWidget({ showTasks: false, showGoals: false, showHabits: false });
    expect(screen.getByText(/Choose what to show/)).toBeInTheDocument();
    expect(state.taskCalls).toHaveLength(0);
  });

  it("caps goals and streaks at the chosen count and has no accessibility violations", async () => {
    state.goals = {
      status: "ok",
      value: {
        goals: [1, 2, 3, 4, 5].map((n) =>
          goal({
            id: `6c0f6d0e-0000-4000-8000-00000000000${String(n)}`,
            title: `Goal ${String(n)}`,
          }),
        ),
        counts: { active: 5, completed: 0, archived: 0 },
      },
    };
    const { container } = await renderWidget({ count: 3 });
    expect(screen.getAllByTestId("progress-goal")).toHaveLength(3);
    expect(await axeViolations(container)).toEqual([]);
  });
});
