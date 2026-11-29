import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

/**
 * Synthetic demo content for browser tests and local trials: it is created through the app's own
 * API, as a signed-in person would, so every rule and permission applies and nothing bypasses
 * RLS. Only made-up names; never real household data.
 */

/** Today in the given zone and a day `offset` days from it, as YYYY-MM-DD. */
export function demoDay(offset = 0, timeZone = "Europe/Brussels"): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const value = new Date(`${today}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

async function post(page: Page, baseURL: string, path: string, data: object): Promise<unknown> {
  const response = await page.request.post(`${baseURL}${path}`, {
    data,
    headers: { origin: baseURL, "content-type": "application/json" },
  });
  if (!response.ok()) {
    throw new Error(`POST ${path} answered ${String(response.status())}: ${await response.text()}`);
  }
  return response.json();
}

interface DemoHabit {
  readonly name: string;
  readonly description?: string;
  readonly schedule: { kind: string; weekdays?: number[]; target?: number };
  readonly tracking?: {
    target: number;
    unit: string;
    unitKind: "preset" | "custom";
    quickAdds: number[];
  };
  /** Days back from today to complete (at most 7, the app's backdating limit). */
  readonly completedDaysAgo?: number[];
  readonly startedDaysAgo: number;
}

/** A varied set: once a day, weekdays, weekly targets, quantities, and names that are very long. */
export const demoHabits: readonly DemoHabit[] = [
  {
    name: "Morning stretch",
    description: "Ten minutes before breakfast.",
    schedule: { kind: "daily" },
    completedDaysAgo: [0, 1, 2, 3, 5],
    startedDaysAgo: 7,
  },
  {
    name: "Read for twenty minutes before going to sleep, without the phone in the room",
    schedule: { kind: "daily" },
    completedDaysAgo: [1, 2],
    startedDaysAgo: 7,
  },
  {
    name: "Gym",
    schedule: { kind: "weekly", target: 3 },
    completedDaysAgo: [1, 3],
    startedDaysAgo: 7,
  },
  {
    name: "Water the plants",
    schedule: { kind: "weekdays", weekdays: [1, 4] },
    completedDaysAgo: [],
    startedDaysAgo: 7,
  },
  {
    name: "Drink water",
    schedule: { kind: "daily" },
    tracking: { target: 2000, unit: "ml", unitKind: "preset", quickAdds: [250, 500] },
    startedDaysAgo: 7,
  },
  {
    name: "Supercalifragilisticexpialidocious-Habit-Name-Without-Any-Spaces-At-All",
    schedule: { kind: "daily" },
    startedDaysAgo: 3,
  },
];

/** Creates the demo habits for the signed-in person (personal), or in a Home when `homeId` is set. */
export async function seedDemoHabits(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
): Promise<string[]> {
  const ids: string[] = [];
  for (const habit of demoHabits) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/habits", {
      id,
      homeId,
      name: habit.name,
      description: habit.description ?? "",
      schedule: habit.schedule,
      startsOn: demoDay(-habit.startedDaysAgo),
      weekStart: "monday",
      tracking: habit.tracking ?? null,
    });
    ids.push(id);
    for (const ago of habit.completedDaysAgo ?? []) {
      await post(page, baseURL, `/api/v1/habits/${id}/checkins`, {
        id: randomUUID(),
        onDate: demoDay(-ago),
        note: "",
        source: "app",
      });
    }
  }
  return ids;
}

interface DemoGoal {
  readonly title: string;
  readonly description?: string;
  readonly kind: "completion" | "measurable";
  readonly measure?: { target: number; unit: string; unitKind: "preset" | "custom" };
  readonly initial?: number;
  readonly deadlineInDays?: number;
  /** Amounts added as progress entries, oldest first (measurable goals only). */
  readonly entries?: readonly number[];
}

/** Goals of both kinds, one with a very long title, with and without a deadline. */
export const demoGoals: readonly DemoGoal[] = [
  {
    title: "Save for the summer holiday",
    description: "Put a little aside every month.",
    kind: "measurable",
    measure: { target: 1000, unit: "euro", unitKind: "custom" },
    initial: 250,
    deadlineInDays: 120,
    entries: [150, 100],
  },
  {
    title: "Run 100 km this autumn",
    kind: "measurable",
    measure: { target: 100, unit: "km", unitKind: "preset" },
    entries: [12.5, 7, 9.25],
    deadlineInDays: 45,
  },
  {
    title: "Read twelve books",
    kind: "measurable",
    measure: { target: 12, unit: "books", unitKind: "custom" },
    initial: 3,
  },
  { title: "Renew my passport", kind: "completion", deadlineInDays: 21 },
  { title: "Finish the family photo album", kind: "completion" },
  {
    title: "Organise the big spring clean of the attic, garage and shed together",
    kind: "completion",
    deadlineInDays: 90,
  },
];

interface DemoSeries {
  readonly title: string;
  readonly kind: "completion" | "measurable";
  readonly frequency: "weekly" | "monthly" | "yearly";
  readonly measure?: { target: number; unit: string; unitKind: "preset" | "custom" };
}

/** Recurring goals: a quantity per week, a monthly and a yearly completion goal. */
export const demoSeries: readonly DemoSeries[] = [
  {
    title: "Run 25 km a week",
    kind: "measurable",
    frequency: "weekly",
    measure: { target: 25, unit: "km", unitKind: "preset" },
  },
  { title: "No sweets", kind: "completion", frequency: "monthly" },
  { title: "Book the yearly check-up", kind: "completion", frequency: "yearly" },
];

/** Creates the demo goals and recurring goals for the signed-in person, or in a Home. */
export async function seedDemoGoals(
  page: Page,
  baseURL: string,
  homeId: string | null = null,
): Promise<string[]> {
  const ids: string[] = [];
  for (const goal of demoGoals) {
    const id = randomUUID();
    await post(page, baseURL, "/api/v1/goals", {
      id,
      homeId,
      kind: goal.kind,
      title: goal.title,
      description: goal.description ?? "",
      measure: goal.measure ?? null,
      initial: goal.initial ?? null,
      deadline: goal.deadlineInDays === undefined ? null : demoDay(goal.deadlineInDays),
    });
    ids.push(id);
    for (const quantity of goal.entries ?? []) {
      await post(page, baseURL, `/api/v1/goals/${id}/entries`, {
        id: randomUUID(),
        mode: "add",
        quantity,
        note: "",
        source: "app",
      });
    }
  }
  for (const series of demoSeries) {
    await post(page, baseURL, "/api/v1/goal-series", {
      id: randomUUID(),
      homeId,
      kind: series.kind,
      frequency: series.frequency,
      title: series.title,
      description: "",
      measure: series.measure ?? null,
      weekStart: "monday",
      firstPeriod: demoDay(0),
    });
  }
  return ids;
}
