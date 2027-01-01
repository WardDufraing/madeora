import { describe, expect, it } from "vitest";

import type { ChoreAgendaItem } from "@/chores/api";
import type { CalendarEntry } from "@/tasks/api";

import type { Occurrence } from "@/calendar/shapes";
import { choreItems, eventItems, itemsOn, taskItems, weekDates, type DayItem } from "./day-items";

const task = (over: Partial<Extract<CalendarEntry, { kind: "task" }>> = {}) =>
  ({
    kind: "task",
    role: "due",
    date: "2026-12-22",
    taskId: "t1",
    title: "Pay bill",
    completed: false,
    overdue: false,
    recurring: false,
    canComplete: true,
    revision: 3,
    ...over,
  }) as unknown as CalendarEntry;

const chore = (over: Partial<ChoreAgendaItem> = {}): ChoreAgendaItem =>
  ({
    id: "c1",
    choreId: "chore1",
    title: "Vacuum",
    date: "2026-12-23",
    status: "open",
    overdue: false,
    inRework: false,
    projected: false,
    revision: 2,
    assigneeIds: [],
    ...over,
  }) as unknown as ChoreAgendaItem;

describe("day items", () => {
  it("lets a plain open task be moved, but not a repeating, done or unallowed one", () => {
    const href = (id: string) => `/tasks/${id}`;
    expect(taskItems([task()], href)[0]?.move).toEqual({ kind: "task", id: "t1", revision: 3 });
    expect(taskItems([task({ recurring: true })], href)[0]?.move).toBeNull();
    expect(taskItems([task({ completed: true })], href)[0]?.move).toBeNull();
    expect(taskItems([task({ canComplete: false })], href)[0]?.move).toBeNull();
  });

  it("leaves start markers out", () => {
    expect(taskItems([task({ role: "start" })], (id) => id)).toEqual([]);
  });

  it("lets only a chore manager move an open, created chore", () => {
    expect(choreItems([chore()], true, "/c")[0]?.move).toEqual({
      kind: "chore",
      id: "c1",
      revision: 2,
    });
    expect(choreItems([chore()], false, "/c")[0]?.move).toBeNull();
    expect(choreItems([chore({ projected: true })], true, "/c")[0]?.move).toBeNull();
    expect(choreItems([chore({ status: "completed" })], true, "/c")[0]?.move).toBeNull();
  });

  it("orders a day's timed items first, then the rest as they came", () => {
    const make = (key: string, startMinutes: number | null): DayItem => ({
      key,
      kind: "event",
      title: key,
      date: "2026-12-22",
      startMinutes,
      done: false,
      overdue: false,
      href: null,
      move: null,
    });
    const items = [make("a", null), make("b", 600), make("c", 480), make("d", null)];
    expect(itemsOn(items, "2026-12-22").map((item) => item.key)).toEqual(["c", "b", "a", "d"]);
  });

  it("lists seven consecutive dates across a month end", () => {
    expect(weekDates("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("event items", () => {
  const occurrence = (over: Partial<Occurrence>): Occurrence =>
    ({
      eventId: "e1",
      on: null,
      title: "Trip",
      allDay: true,
      from: "2026-12-21",
      to: "2026-12-23",
      startsAt: null,
      endsAt: null,
      workPeriod: false,
      ...over,
    }) as unknown as Occurrence;

  it("puts a multi-day event on each day inside the window only", () => {
    const items = eventItems([occurrence({})], "2026-12-22", "2026-12-28", "UTC", () => "/e");
    expect(items.map((item) => item.date)).toEqual(["2026-12-22", "2026-12-23"]);
    // A multi-day event is not moved from here.
    expect(items.every((item) => item.move === null && item.startMinutes === null)).toBe(true);
  });

  it("reads a timed event's start in the zone and skips work periods", () => {
    const timed = occurrence({
      allDay: false,
      from: "2026-12-22",
      to: "2026-12-22",
      startsAt: "2026-12-22T08:30:00Z",
      endsAt: "2026-12-22T09:30:00Z",
    });
    const [item] = eventItems([timed], "2026-12-22", "2026-12-28", "Europe/Brussels", () => "/e");
    expect(item?.startMinutes).toBe(9 * 60 + 30);
    expect(
      eventItems([{ ...timed, workPeriod: true }], "2026-12-22", "2026-12-28", "UTC", () => "/e"),
    ).toEqual([]);
  });

  it("lets a single-day Madeora event move, but not a Google one or one still syncing", () => {
    const single = { from: "2026-12-22", to: "2026-12-22" };
    const move = (over: Partial<Occurrence>) =>
      eventItems(
        [occurrence({ ...single, source: "madeora", googleState: null, ...over })],
        "2026-12-22",
        "2026-12-28",
        "UTC",
        () => "/e",
      )[0]?.move;
    expect(move({})).toEqual({ kind: "event", id: "e1", on: null });
    expect(move({ on: "2026-12-22" })).toEqual({ kind: "event", id: "e1", on: "2026-12-22" });
    expect(move({ source: "google" })).toBeNull();
    expect(move({ googleState: "saving" })).toBeNull();
  });
});
