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
