import type { WidgetType } from "./widgets";

/**
 * Which widgets may scroll inside their card. Only list-like widgets do (their length depends on
 * the data, so scrolling is the natural way to reach the rest); every other widget fits its card by
 * a fixed ratio (see `ScaledBox`), by showing less, or by clipping, and never shows a scrollbar.
 * Client-safe and framework-free, like the registry.
 */
const scrollableTypes: ReadonlySet<WidgetType> = new Set<WidgetType>([
  "notifications",
  "home-members",
  "tasks",
  "my-chores",
  "home-chores",
  "chore-approvals",
  "chore-schedule",
  "recipes",
  "shopping",
  "meal-planner",
  "habits",
  "goals",
  "upcoming-events",
  "pet-care",
  "weekly-points",
  "points-leaderboard",
  "household-balance",
  "ora",
]);

/** Whether a widget's body may show a scrollbar. */
export function isScrollableWidget(type: WidgetType): boolean {
  return scrollableTypes.has(type);
}
