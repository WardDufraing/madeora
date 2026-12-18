import {
  LAYOUT_VERSION,
  withPhoneGrid,
  type DashboardLayout,
  type DashboardWidget,
} from "./layout";
import type { Placement } from "./geometry";
import {
  homeChoresLayout,
  homeCompactLayout,
  homeGrowthLayout,
  homePlannerLayout,
  personalCompactLayout,
  personalGrowthLayout,
  personalPlannerLayout,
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
export const personalStarterLayout: DashboardLayout = withPhoneGrid({
  version: LAYOUT_VERSION,
  widgets: [
    widget(P_ACTIONS, "quick-actions"),
    widget(P_NOTIFICATIONS, "notifications"),
    widget(P_TASKS, "tasks"),
    widget(P_EVENTS, "upcoming-events"),
  ],
  placements: {
    lg: [
      { id: P_ACTIONS, x: 0, y: 0, w: 6, h: 3 },
      { id: P_NOTIFICATIONS, x: 0, y: 3, w: 6, h: 4 },
      { id: P_TASKS, x: 6, y: 0, w: 6, h: 4 },
      { id: P_EVENTS, x: 6, y: 4, w: 6, h: 4 },
    ],
    // On a phone and a tablet the tasks and the upcoming events are small cards side by side.
    md: [
      { id: P_ACTIONS, x: 0, y: 0, w: 6, h: 3 },
      { id: P_TASKS, x: 0, y: 3, w: 3, h: 4 },
      { id: P_EVENTS, x: 3, y: 3, w: 3, h: 4 },
      { id: P_NOTIFICATIONS, x: 0, y: 7, w: 6, h: 4 },
    ],
    sm: stacked([
      { id: P_ACTIONS, h: 3 },
      { id: P_TASKS, h: 5 },
      { id: P_EVENTS, h: 4 },
      { id: P_NOTIFICATIONS, h: 4 },
    ]),
  },
});

const H_WELCOME = "5d1a0000-0000-4000-8000-000000000011";
const H_MEMBERS = "5d1a0000-0000-4000-8000-000000000012";
const H_ACTIONS = "5d1a0000-0000-4000-8000-000000000013";

export const homeStarterLayout: DashboardLayout = withPhoneGrid({
  version: LAYOUT_VERSION,
  widgets: [
    widget(H_WELCOME, "welcome"),
    widget(H_ACTIONS, "quick-actions"),
    widget(H_MEMBERS, "home-members"),
  ],
  placements: {
    lg: [
      { id: H_WELCOME, x: 0, y: 0, w: 6, h: 2 },
      { id: H_ACTIONS, x: 6, y: 0, w: 6, h: 3 },
      { id: H_MEMBERS, x: 0, y: 2, w: 6, h: 3 },
    ],
    md: [
      { id: H_WELCOME, x: 0, y: 0, w: 6, h: 2 },
      { id: H_ACTIONS, x: 0, y: 2, w: 6, h: 3 },
      { id: H_MEMBERS, x: 0, y: 5, w: 6, h: 3 },
    ],
    sm: stacked([
      { id: H_WELCOME, h: 2 },
      { id: H_ACTIONS, h: 3 },
      { id: H_MEMBERS, h: 3 },
    ]),
  },
});

export function starterLayout(dashboard: "personal" | "home"): DashboardLayout {
  return dashboard === "personal" ? personalStarterLayout : homeStarterLayout;
}

const PP_PROGRESS = "5d1a0000-0000-4000-8000-000000000021";
const PP_TASKS = "5d1a0000-0000-4000-8000-000000000022";
const PP_GOALS = "5d1a0000-0000-4000-8000-000000000023";
const PP_HABITS = "5d1a0000-0000-4000-8000-000000000024";

/** "Progress focus" (UX9): the Progress widget first, then the tasks, goals and habits behind it. */
export const personalProgressLayout: DashboardLayout = withPhoneGrid({
  version: LAYOUT_VERSION,
  widgets: [
    widget(PP_PROGRESS, "progress-overview"),
    widget(PP_TASKS, "tasks"),
    widget(PP_GOALS, "goals"),
    widget(PP_HABITS, "habits"),
  ],
  placements: {
    lg: [
      { id: PP_PROGRESS, x: 0, y: 0, w: 12, h: 4 },
      { id: PP_TASKS, x: 0, y: 4, w: 4, h: 4 },
      { id: PP_GOALS, x: 4, y: 4, w: 4, h: 4 },
      { id: PP_HABITS, x: 8, y: 4, w: 4, h: 4 },
    ],
    md: [
      { id: PP_PROGRESS, x: 0, y: 0, w: 6, h: 5 },
      { id: PP_TASKS, x: 0, y: 5, w: 3, h: 4 },
      { id: PP_GOALS, x: 3, y: 5, w: 3, h: 4 },
      { id: PP_HABITS, x: 0, y: 9, w: 6, h: 4 },
    ],
    sm: stacked([
      { id: PP_PROGRESS, h: 7 },
      { id: PP_TASKS, h: 5 },
      { id: PP_GOALS, h: 5 },
      { id: PP_HABITS, h: 5 },
    ]),
  },
});

const PF_ACTIONS = "5d1a0000-0000-4000-8000-000000000031";
const PF_TASKS = "5d1a0000-0000-4000-8000-000000000032";
const PF_EVENTS = "5d1a0000-0000-4000-8000-000000000033";

/** "Daily focus" (UX9): quick actions, a large task list and what is coming up, nothing else. */
export const personalFocusLayout: DashboardLayout = withPhoneGrid({
  version: LAYOUT_VERSION,
  widgets: [
    widget(PF_ACTIONS, "quick-actions"),
    widget(PF_TASKS, "tasks"),
    widget(PF_EVENTS, "upcoming-events"),
  ],
  placements: {
    lg: [
      { id: PF_ACTIONS, x: 0, y: 0, w: 12, h: 3 },
      { id: PF_TASKS, x: 0, y: 3, w: 8, h: 6 },
      { id: PF_EVENTS, x: 8, y: 3, w: 4, h: 6 },
    ],
    md: [
      { id: PF_ACTIONS, x: 0, y: 0, w: 6, h: 3 },
      { id: PF_TASKS, x: 0, y: 3, w: 6, h: 6 },
      { id: PF_EVENTS, x: 0, y: 9, w: 6, h: 4 },
    ],
    sm: stacked([
      { id: PF_ACTIONS, h: 3 },
      { id: PF_TASKS, h: 6 },
      { id: PF_EVENTS, h: 4 },
    ]),
  },
});

const HP_WELCOME = "5d1a0000-0000-4000-8000-000000000041";
const HP_PROGRESS = "5d1a0000-0000-4000-8000-000000000042";
const HP_TASKS = "5d1a0000-0000-4000-8000-000000000043";
const HP_MEMBERS = "5d1a0000-0000-4000-8000-000000000044";

/** "Home progress" (UX9): the greeting, the Home's Progress widget, its tasks and its members. */
export const homeProgressLayout: DashboardLayout = withPhoneGrid({
  version: LAYOUT_VERSION,
  widgets: [
    widget(HP_WELCOME, "welcome"),
    widget(HP_PROGRESS, "progress-overview"),
    widget(HP_TASKS, "tasks"),
    widget(HP_MEMBERS, "home-members"),
  ],
  placements: {
    lg: [
      { id: HP_WELCOME, x: 0, y: 0, w: 12, h: 2 },
      { id: HP_PROGRESS, x: 0, y: 2, w: 12, h: 4 },
      { id: HP_TASKS, x: 0, y: 6, w: 6, h: 4 },
      { id: HP_MEMBERS, x: 6, y: 6, w: 6, h: 3 },
    ],
    md: [
      { id: HP_WELCOME, x: 0, y: 0, w: 6, h: 2 },
      { id: HP_PROGRESS, x: 0, y: 2, w: 6, h: 5 },
      { id: HP_TASKS, x: 0, y: 7, w: 3, h: 4 },
      { id: HP_MEMBERS, x: 3, y: 7, w: 3, h: 3 },
    ],
    sm: stacked([
      { id: HP_WELCOME, h: 2 },
      { id: HP_PROGRESS, h: 7 },
      { id: HP_TASKS, h: 5 },
      { id: HP_MEMBERS, h: 3 },
    ]),
  },
});

/**
 * The built-in templates everyone may apply: the two starters and the basic layouts (UX9). Like
 * the starters they are code, not stored data: applying one copies it into the dashboard.
 */
export const builtInTemplates = [
  { id: "starter-personal", kind: "personal", layout: personalStarterLayout },
  { id: "starter-home", kind: "home", layout: homeStarterLayout },
  { id: "personal-progress", kind: "personal", layout: personalProgressLayout },
  { id: "personal-focus", kind: "personal", layout: personalFocusLayout },
  { id: "home-progress", kind: "home", layout: homeProgressLayout },
  { id: "personal-compact", kind: "personal", layout: personalCompactLayout },
  { id: "home-compact", kind: "home", layout: homeCompactLayout },
  { id: "home-chores", kind: "home", layout: homeChoresLayout },
  { id: "personal-planner", kind: "personal", layout: personalPlannerLayout },
  { id: "personal-growth", kind: "personal", layout: personalGrowthLayout },
  { id: "home-planner", kind: "home", layout: homePlannerLayout },
  { id: "home-growth", kind: "home", layout: homeGrowthLayout },
] as const;
export type BuiltInTemplateId = (typeof builtInTemplates)[number]["id"];
