import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WidgetConfigs } from "@/dashboard/widgets";

const calls = vi.hoisted(() => ({
  calendar: vi.fn(),
  tasks: vi.fn(),
  done: vi.fn(),
}));

vi.mock("./data", () => ({
  advanceSeries: () => Promise.resolve(),
  personalToday: () => Promise.resolve("2026-12-17"),
  listTaskLists: () => Promise.resolve({ status: "ok", value: [] }),
  listTaskLabels: () => Promise.resolve({ status: "ok", value: [] }),
  listTaskMembers: () => Promise.resolve({ status: "ok", value: [] }),
  listTasks: calls.tasks,
  listTaskCalendar: calls.calendar,
  countTasksDoneToday: calls.done,
}));

import { loadTaskWidget } from "./widget-data";

const config: WidgetConfigs["tasks"] = {
  listId: null,
  status: "open",
  when: "any",
  priorities: [],
  labelIds: [],
  assignee: "any",
  memberId: null,
  count: 5,
  emptyState: "full",
};

const entry = (over: Record<string, unknown>) => ({
  kind: "task",
  role: "due",
  date: "2026-12-17",
  completed: false,
  ...over,
});

describe("loadTaskWidget: tasks due today", () => {
  beforeEach(() => {
    calls.tasks.mockReset().mockResolvedValue({ status: "ok", value: { tasks: [], total: 0 } });
    calls.calendar.mockReset();
    calls.done.mockReset().mockResolvedValue({ status: "ok", value: 0 });
  });

  it("counts only today's due tasks, and how many are done", async () => {
    calls.calendar.mockResolvedValue({
      status: "ok",
      value: {
        today: "2026-12-17",
        entries: [
          entry({ completed: true }),
          entry({}),
          entry({ date: "2026-12-18" }),
          entry({ role: "start" }),
          entry({ kind: "planned" }),
        ],
      },
    });
    const data = await loadTaskWidget(null, config);
    expect(data).toMatchObject({ status: "ok", dueToday: { done: 1, total: 2 } });
  });

  it("reads only today's lists and hides the ring when the calendar read was cut off", async () => {
    calls.calendar.mockResolvedValue({
      status: "ok",
      value: { today: "2026-12-17", truncated: true, entries: [entry({})] },
    });
    expect(await loadTaskWidget(null, config)).toMatchObject({ dueToday: null });
    expect(calls.calendar).toHaveBeenCalledWith(
      null,
      { from: "2026-12-16", to: "2026-12-18" },
      expect.objectContaining({ status: "all", assignee: "any" }),
    );
  });

  it("hides the ring when nothing is due, when the read fails or when the widget is filtered", async () => {
    calls.calendar.mockResolvedValue({
      status: "ok",
      value: { today: "2026-12-17", entries: [] },
    });
    expect(await loadTaskWidget(null, config)).toMatchObject({ dueToday: null });
    calls.calendar.mockResolvedValue({ status: "unavailable" });
    expect(await loadTaskWidget(null, config)).toMatchObject({ dueToday: null });
    calls.calendar.mockClear();
    await loadTaskWidget(null, { ...config, priorities: ["high"] });
    expect(calls.calendar).not.toHaveBeenCalled();
  });

  it("adds the number of tasks completed today only when some are and the widget is unfiltered", async () => {
    calls.calendar.mockResolvedValue({ status: "unavailable" });
    calls.done.mockResolvedValue({ status: "ok", value: 3 });
    expect(await loadTaskWidget(null, config)).toMatchObject({ doneToday: 3 });
    calls.done.mockResolvedValue({ status: "ok", value: 0 });
    expect(await loadTaskWidget(null, config)).toMatchObject({ doneToday: null });
    calls.done.mockResolvedValue({ status: "unavailable" });
    expect(await loadTaskWidget(null, config)).toMatchObject({ doneToday: null });
    calls.done.mockClear();
    await loadTaskWidget(null, { ...config, when: "overdue" });
    expect(calls.done).not.toHaveBeenCalled();
  });
});
