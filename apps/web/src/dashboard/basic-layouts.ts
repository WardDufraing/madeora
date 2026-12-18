import type { Placement } from "./geometry";
import {
  LAYOUT_VERSION,
  withPhoneGrid,
  type DashboardLayout,
  type DashboardWidget,
} from "./layout";
import { breakpointColumns, defaultConfig, widgetRegistry, type WidgetType } from "./widgets";

/**
 * Ready-made basic layouts (decision 31 follow-up): a few clear arrangements anyone can apply from
 * edit mode next to the starter, which is the balanced one. Each is described once for the wide
 * layout; the tablet and phone arrangements are derived (reading order kept, sizes clamped to each
 * widget's own bounds) so a layout can never place a widget outside what the registry allows.
 * Only widgets that exist in the catalogue appear (the progress widgets show their own empty state until a goal or habit is chosen); applying one is an ordinary, undoable template apply.
 */

interface Item {
  readonly type: WidgetType;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Settings other than the defaults. */
  readonly config?: Record<string, unknown>;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A row of four small ring cards (two goals, two habits): they pair up on a tablet and phone. */
function miniRings(y: number): readonly Item[] {
  return (["goal", "goal", "habit", "habit"] as const).map((source, i) => ({
    type: "mini-ring",
    x: i * 3,
    y,
    w: 3,
    h: 2,
    config: { source },
  }));
}

function build(group: string, items: readonly Item[]): DashboardLayout {
  const ids = items.map(
    (_, i) => `5d1a0000-0000-4000-8000-000000001${group}${String(i).padStart(2, "0")}`,
  );
  const widgets: DashboardWidget[] = items.map((item, i) => ({
    id: ids[i] ?? "",
    type: item.type,
    hidden: false,
    config: { ...defaultConfig(item.type), ...item.config },
  }));
  const order = items
    .map((item, i) => ({ item, id: ids[i] ?? "" }))
    .sort((a, b) => a.item.y - b.item.y || a.item.x - b.item.x);

  const lg: Placement[] = order.map(({ item, id }) => {
    const size = widgetRegistry[item.type].sizes.lg;
    return {
      id,
      x: item.x,
      y: item.y,
      w: clamp(item.w, size.minW, size.maxW),
      h: clamp(item.h, size.minH, size.maxH),
    };
  });

  // Tablet: wide widgets take the full row, narrow ones pair up side by side.
  const md: Placement[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let rowH = 0;
  for (const { item, id } of order) {
    const size = widgetRegistry[item.type].sizes.md;
    const w = clamp(item.w >= 6 ? 6 : 3, size.minW, size.maxW);
    const h = clamp(item.h, size.minH, size.maxH);
    if (cursorX + w > breakpointColumns.md) {
      cursorX = 0;
      cursorY += rowH;
      rowH = 0;
    }
    md.push({ id, x: cursorX, y: cursorY, w, h });
    cursorX += w;
    rowH = Math.max(rowH, h);
  }

  // Phone: the reading order; widths follow the tablet layout (`withPhoneGrid`).
  let y = 0;
  const sm: Placement[] = order.map(({ item, id }) => {
    const size = widgetRegistry[item.type].sizes.sm;
    const h = clamp(Math.min(item.h, 5), size.minH, size.maxH);
    const placement = { id, x: 0, y, w: 1, h };
    y += h;
    return placement;
  });

  return withPhoneGrid({ version: LAYOUT_VERSION, widgets, placements: { lg, md, sm } });
}

/** Smaller cards, three across: more at a glance. */
export const personalCompactLayout = build("1", [
  { type: "quick-actions", x: 0, y: 0, w: 12, h: 3 },
  { type: "tasks", x: 0, y: 3, w: 4, h: 4 },
  { type: "upcoming-events", x: 4, y: 3, w: 4, h: 4 },
  { type: "notifications", x: 8, y: 3, w: 4, h: 4 },
]);

export const homeCompactLayout = build("4", [
  { type: "welcome", x: 0, y: 0, w: 6, h: 2 },
  { type: "quick-actions", x: 6, y: 0, w: 6, h: 3 },
  { type: "tasks", x: 0, y: 3, w: 4, h: 4 },
  { type: "home-chores", x: 4, y: 3, w: 4, h: 4 },
  { type: "upcoming-events", x: 8, y: 3, w: 4, h: 4 },
]);

/** Chores first, with the week's points underneath. */
export const homeChoresLayout = build("5", [
  { type: "welcome", x: 0, y: 0, w: 6, h: 2 },
  { type: "quick-actions", x: 6, y: 0, w: 6, h: 3 },
  { type: "my-chores", x: 0, y: 3, w: 6, h: 4 },
  { type: "home-chores", x: 6, y: 3, w: 6, h: 4 },
  { type: "weekly-points", x: 0, y: 7, w: 4, h: 3 },
  { type: "points-leaderboard", x: 4, y: 7, w: 4, h: 3 },
  { type: "tasks", x: 8, y: 7, w: 4, h: 3 },
]);

/** Planning: what is coming up, the tasks, and the meals and shopping behind them. */
export const personalPlannerLayout = build("6", [
  { type: "upcoming-events", x: 0, y: 0, w: 6, h: 5 },
  { type: "tasks", x: 6, y: 0, w: 6, h: 5 },
  { type: "meal-planner", x: 0, y: 5, w: 6, h: 4 },
  { type: "shopping", x: 6, y: 5, w: 6, h: 4 },
]);

/** Habits and goals: progress rings first, the lists they come from underneath. */
export const personalGrowthLayout = build("7", [
  ...miniRings(0),
  { type: "habit-progress", x: 0, y: 2, w: 6, h: 4 },
  { type: "goal-progress", x: 6, y: 2, w: 6, h: 4 },
  { type: "habits", x: 0, y: 6, w: 6, h: 4 },
  { type: "goals", x: 6, y: 6, w: 6, h: 4 },
]);

export const homePlannerLayout = build("8", [
  { type: "welcome", x: 0, y: 0, w: 12, h: 2 },
  { type: "upcoming-events", x: 0, y: 2, w: 6, h: 5 },
  { type: "tasks", x: 6, y: 2, w: 6, h: 5 },
  { type: "meal-planner", x: 0, y: 7, w: 6, h: 4 },
  { type: "shopping", x: 6, y: 7, w: 6, h: 4 },
]);

export const homeGrowthLayout = build("9", [
  { type: "welcome", x: 0, y: 0, w: 12, h: 2 },
  ...miniRings(2),
  { type: "habit-progress", x: 0, y: 4, w: 6, h: 4 },
  { type: "goal-progress", x: 6, y: 4, w: 6, h: 4 },
  { type: "habits", x: 0, y: 8, w: 6, h: 4 },
  { type: "goals", x: 6, y: 8, w: 6, h: 4 },
]);
