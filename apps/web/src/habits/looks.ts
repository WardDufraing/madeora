import type { HabitTracking } from "@/habits/shapes";

/**
 * The look of a numeric habit's own widget, taken from what it measures (client-safe, nothing
 * stored): a volume or glasses shows a glass that fills, pages show a book that fills. Any other
 * habit keeps the plain progress bar. Deriving it from the unit means no extra setting or data.
 */
export type HabitLook = "glass" | "book" | "plain";

const glassUnits: readonly string[] = ["glasses", "ml", "l"];

export function habitLook(tracking: Pick<HabitTracking, "mode" | "unit" | "unitKind">): HabitLook {
  if (tracking.mode !== "numeric" || tracking.unitKind !== "preset") return "plain";
  if (tracking.unit !== null && glassUnits.includes(tracking.unit)) return "glass";
  if (tracking.unit === "pages") return "book";
  return "plain";
}

/**
 * The ready-made habits people can switch on (opt-in): none exists until the person adds it. Each
 * is a daily habit with a numeric target; `nameKey` is a `Habits` message.
 */
export const readyMadeHabits = [
  { id: "water", nameKey: "templateWater", unit: "glasses", target: 8, quickAdds: [1] },
  { id: "reading", nameKey: "templateRead", unit: "pages", target: 20, quickAdds: [5, 10] },
] as const;
export type ReadyMadeHabit = (typeof readyMadeHabits)[number];

/** The ready-made habits that no active or paused habit of the list already covers. */
export function missingReadyMade(
  habits: readonly { readonly status: string; readonly tracking: HabitTracking }[],
): readonly ReadyMadeHabit[] {
  const taken = new Set(
    habits
      .filter((habit) => habit.status === "active" || habit.status === "paused")
      .map((habit) => habitLook(habit.tracking)),
  );
  return readyMadeHabits.filter((entry) => !taken.has(entry.id === "water" ? "glass" : "book"));
}
