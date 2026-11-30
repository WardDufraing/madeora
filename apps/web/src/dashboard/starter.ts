import { LAYOUT_VERSION, type DashboardLayout, type DashboardWidget } from "./layout";
import type { Placement } from "./geometry";
import {
  homeChoresLayout,
  homeCompactLayout,
  homeProgressLayout,
  personalCompactLayout,
  personalProgressLayout,
  personalTasksLayout,
} from "./basic-layouts";
import { defaultConfig, type WidgetType } from "./widgets";

/**
 * The starter layouts (S17; spec "Confirmed editable starter personal dashboard for new adult
 * accounts"). A person or Home without a saved layout sees the current starter; the first save
 * stores a copy, so changing these later never touches a customized dashboard. Module steps add
 * their personal widgets here (the spec's starter set includes a calendar overview and personal
 * tasks; the personal tasks widget arrived with S19c, the calendar overview (Upcoming events) with
 * S32). The personal starter never holds a Home widget, and a Household Display never uses either
 * layout.
 *
 * Widget ids are fixed so the starter is the same on every render; they only need to be unique
 * within one layout.
 */

export const STARTER_VERSION = 1;

function widget(id: string, type: WidgetType): DashboardWidget {
  return { id, type, hidden: false, config: defaultConfig(type) };
}

function stacked(items: readonly { readonly id: string; readonly h: number }[]): Placement[] {
  let y = 0;
  return items.map(({ id, h }) => {
    const placement = { id, x: 0, y, w: 1, h };
    y += h;
    return placement;
  });
}

const P_ACTIONS = "5d1a0000-0000-4000-8000-000000000002";
const P_NOTIFICATIONS = "5d1a0000-0000-4000-8000-000000000003";
const P_TASKS = "5d1a0000-0000-4000-8000-000000000004";
const P_EVENTS = "5d1a0000-0000-4000-8000-000000000005";

// The page heading already greets the person and shows the date, so the personal starter has no
// Welcome widget; it stays in the catalogue, and dashboards saved before this keep theirs.
export const personalStarterLayout: DashboardLayout = {
  version: LAYOUT_VERSION,
  widgets: [
    widget(P_ACTIONS, "quick-actions"),
    widget(P_NOTIFICATIONS, "notifications"),
    widget(P_TASKS, "tasks"),
    widget(P_EVENTS, "upcoming-events"),
  ],
  placements: {
    lg: [
      { id: P_ACTIONS, x: 0, y: 0, w: 6, h: 2 },
      { id: P_NOTIFICATIONS, x: 0, y: 2, w: 6, h: 4 },
      { id: P_TASKS, x: 6, y: 0, w: 6, h: 4 },
      { id: P_EVENTS, x: 6, y: 4, w: 6, h: 4 },
    ],
    // On a phone and a tablet the tasks and the upcoming events are small cards side by side.
    md: [
      { id: P_ACTIONS, x: 0, y: 0, w: 6, h: 2 },
      { id: P_TASKS, x: 0, y: 2, w: 3, h: 4 },
      { id: P_EVENTS, x: 3, y: 2, w: 3, h: 4 },
      { id: P_NOTIFICATIONS, x: 0, y: 6, w: 6, h: 4 },
    ],
    sm: stacked([
      { id: P_ACTIONS, h: 3 },
      { id: P_TASKS, h: 5 },
      { id: P_EVENTS, h: 4 },
      { id: P_NOTIFICATIONS, h: 4 },
    ]),
  },
};

const H_WELCOME = "5d1a0000-0000-4000-8000-000000000011";
const H_MEMBERS = "5d1a0000-0000-4000-8000-000000000012";
const H_ACTIONS = "5d1a0000-0000-4000-8000-000000000013";

export const homeStarterLayout: DashboardLayout = {
  version: LAYOUT_VERSION,
  widgets: [
    widget(H_WELCOME, "welcome"),
    widget(H_ACTIONS, "quick-actions"),
    widget(H_MEMBERS, "home-members"),
  ],
  placements: {
    lg: [
      { id: H_WELCOME, x: 0, y: 0, w: 6, h: 2 },
      { id: H_ACTIONS, x: 6, y: 0, w: 6, h: 2 },
      { id: H_MEMBERS, x: 0, y: 2, w: 6, h: 4 },
    ],
    md: [
      { id: H_WELCOME, x: 0, y: 0, w: 6, h: 2 },
      { id: H_ACTIONS, x: 0, y: 2, w: 6, h: 2 },
      { id: H_MEMBERS, x: 0, y: 4, w: 6, h: 4 },
    ],
    sm: stacked([
      { id: H_WELCOME, h: 2 },
      { id: H_ACTIONS, h: 3 },
      { id: H_MEMBERS, h: 4 },
    ]),
  },
};

export function starterLayout(dashboard: "personal" | "home"): DashboardLayout {
  return dashboard === "personal" ? personalStarterLayout : homeStarterLayout;
}

/**
 * The built-in templates everyone may apply: the two starters (the balanced layouts) and the basic
 * layouts next to them. The first of each kind is the starter, which Reset also uses.
 */
export const builtInTemplates = [
  { id: "starter-personal", kind: "personal", layout: personalStarterLayout },
  { id: "layout-personal-compact", kind: "personal", layout: personalCompactLayout },
  { id: "layout-personal-tasks", kind: "personal", layout: personalTasksLayout },
  { id: "layout-personal-progress", kind: "personal", layout: personalProgressLayout },
  { id: "starter-home", kind: "home", layout: homeStarterLayout },
  { id: "layout-home-compact", kind: "home", layout: homeCompactLayout },
  { id: "layout-home-chores", kind: "home", layout: homeChoresLayout },
  { id: "layout-home-progress", kind: "home", layout: homeProgressLayout },
] as const;
export type BuiltInTemplateId = (typeof builtInTemplates)[number]["id"];
