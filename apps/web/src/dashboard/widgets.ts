import { z } from "zod";

/**
 * The widget registry (S17; MOD §4.1; architecture.md §15). Client-safe and framework-free: the
 * catalogue, the layout validator and the editor all read it, and the server validates every saved
 * layout against it. Each module step adds its own widget types here (tasks S18, calendar S32 …),
 * with the data loader and component that render them.
 *
 * S17 ships only widgets backed by real, existing data: nothing is invented to fill a dashboard
 * (spec "Confirmed editable starter personal dashboard": never fabricate events, tasks or members).
 */

/**
 * Where a widget may appear:
 * - `personal`: the person's own personal dashboard, with personal data;
 * - `home`: a Home's shared dashboard, scoped to that Home;
 * - `home-source`: on the personal dashboard, bound to one explicitly selected Home the person
 *   belongs to (spec "Confirmed selected Home widgets on the global personal dashboard").
 */
export const widgetSurfaces = ["personal", "home", "home-source"] as const;
export type WidgetSurface = (typeof widgetSurfaces)[number];

/** Which dashboard a layout belongs to. */
export type DashboardKind = "personal" | "home";

export const breakpoints = ["lg", "md", "sm"] as const;
export type Breakpoint = (typeof breakpoints)[number];

/** Columns per breakpoint, chosen by the dashboard's own width (container queries). */
export const breakpointColumns: { readonly [B in Breakpoint]: number } = { lg: 12, md: 6, sm: 2 };
/** Minimum container width in px for each breakpoint (React Grid Layout's `breakpoints`). */
export const breakpointMinWidths: { readonly [B in Breakpoint]: number } = {
  lg: 1024,
  md: 640,
  sm: 0,
};
/** The breakpoint for a dashboard `width` px wide: the same rule as the CSS container queries. */
export function breakpointFor(width: number): Breakpoint {
  if (width >= breakpointMinWidths.lg) return "lg";
  if (width >= breakpointMinWidths.md) return "md";
  return "sm";
}
/** Space between widgets, in px (Tailwind `gap-5`). */
export const GRID_GAP = 20;
/** One grid row, in px. */
export const ROW_HEIGHT = 88;

export interface SizeBounds {
  /** Size of a newly added widget. */
  readonly w: number;
  readonly h: number;
  readonly minW: number;
  readonly maxW: number;
  readonly minH: number;
  readonly maxH: number;
}

export interface WidgetDefinition<C extends z.ZodType = z.ZodType> {
  readonly surfaces: readonly WidgetSurface[];
  readonly sizes: { readonly [B in Breakpoint]: SizeBounds };
  /** The widget's settings; `parse(undefined)`-safe defaults for every field. */
  readonly config: C;
}

/**
 * The phone grid has two columns: a widget is half (1) or full (2) width. By default a widget that
 * is at most half as wide as the tablet grid (3 of 6 columns) starts at half width on a phone, the
 * rest at full width (`w` overrides that); `full` keeps a widget at full width always (dense,
 * week-wide rows).
 */
function sizes(
  lg: SizeBounds,
  md: SizeBounds,
  sm: Pick<SizeBounds, "h" | "minH" | "maxH"> & {
    readonly full?: boolean;
    /** The phone width a new widget starts at, where the tablet-width rule does not fit. */
    readonly w?: 1 | 2;
  },
): { readonly [B in Breakpoint]: SizeBounds } {
  const { full = false, w: start, ...rows } = sm;
  const w = full ? 2 : (start ?? (md.w > 3 ? 2 : 1));
  return { lg, md, sm: { ...rows, w, minW: full ? 2 : 1, maxW: 2 } };
}

/**
 * What a widget shows when it has nothing to show (UX2a; redesign decision 9): the full friendly
 * message, a compact one-line summary, or nothing at all (the widget is hidden while it is empty
 * and returns on its own; render-only, the saved layout never changes). Additive: an older saved
 * config without the field reads as `full`, which is how every widget looked before.
 */
export const emptyStateModes = ["full", "compact", "hide"] as const;
export type EmptyStateMode = (typeof emptyStateModes)[number];
const emptyStateField = z.enum(emptyStateModes).default("full");

const welcomeConfig = z.strictObject({ showDate: z.boolean().default(true) });
const quickActionsConfig = z.strictObject({});
const oraConfig = z.strictObject({});
const spotifyConfig = z.strictObject({});
export const notificationCounts = [3, 5, 10] as const;
const notificationsConfig = z.strictObject({
  count: z.union([z.literal(3), z.literal(5), z.literal(10)]).default(5),
  emptyState: emptyStateField,
});
const homeMembersConfig = z.strictObject({ showRoles: z.boolean().default(true) });

/**
 * The tasks widget (S19c; spec "Confirmed configurable task dashboard widgets"): one list or All
 * Tasks of the widget's context (the Personal space, the Home, or the source Home), with the same
 * filters as the full Tasks module. Ids of lists, labels and members are checked again when the
 * widget renders; one that no longer exists shows an explicit state, never a substitute.
 */
export const taskWidgetCounts = [5, 10, 15] as const;
export const taskWidgetStatuses = ["open", "completed", "all"] as const;
export const taskWidgetWhens = [
  "any",
  "overdue",
  "due_today",
  "due_week",
  "upcoming",
  "undated",
] as const;
export const taskWidgetPriorities = ["low", "normal", "high", "urgent", "unset"] as const;
export const taskWidgetAssignees = ["any", "me", "unassigned", "member"] as const;
const tasksConfig = z.strictObject({
  /** null: All Tasks. */
  listId: z.uuid().nullable().default(null),
  status: z.enum(taskWidgetStatuses).default("open"),
  when: z.enum(taskWidgetWhens).default("any"),
  priorities: z.array(z.enum(taskWidgetPriorities)).max(taskWidgetPriorities.length).default([]),
  labelIds: z.array(z.uuid()).max(20).default([]),
  /** Home widgets only; 'member' names memberId (a membership id). */
  assignee: z.enum(taskWidgetAssignees).default("any"),
  memberId: z.uuid().nullable().default(null),
  count: z.union([z.literal(5), z.literal(10), z.literal(15)]).default(5),
  emptyState: emptyStateField,
});

/**
 * The chore widgets (S20; spec "Confirmed configurable chore dashboard widgets"): always one Home
 * (on its own dashboard, or bound to one on the personal dashboard; chores are Home-only). My Chores
 * shows the viewer's own, All Home Chores everyone's (or one member's, or unassigned ones), Pending
 * Approvals the review queue for chore reviewers only. Dates are relative to the Home's today, so
 * a saved setting keeps its meaning: due ones by due date, completed ones by completion date.
 */
export const choreWidgetCounts = [5, 10, 15] as const;
export const choreWidgetStates = [
  "outstanding",
  "overdue",
  "pending_approval",
  "rework",
  "completed",
] as const;
export const choreWidgetRanges = ["any", "today", "next_7_days", "past_7_days"] as const;
export const choreWidgetAssignees = ["any", "unassigned", "member"] as const;
const choreCount = z.union([z.literal(5), z.literal(10), z.literal(15)]).default(5);
const myChoresConfig = z.strictObject({
  state: z.enum(choreWidgetStates).default("outstanding"),
  range: z.enum(choreWidgetRanges).default("any"),
  count: choreCount,
  emptyState: emptyStateField,
});
const homeChoresConfig = z.strictObject({
  state: z.enum(choreWidgetStates).default("outstanding"),
  range: z.enum(choreWidgetRanges).default("any"),
  /** 'member' names memberId (a membership id). */
  assignee: z.enum(choreWidgetAssignees).default("any"),
  memberId: z.uuid().nullable().default(null),
  count: choreCount,
  emptyState: emptyStateField,
});
const choreApprovalsConfig = z.strictObject({ count: choreCount, emptyState: emptyStateField });

/**
 * The Chore schedule widget (S21; spec "Confirmed Home chore overview widget"): a Home-local week or
 * day of chores as a member-by-day matrix or daily grouped cards, with the week's unassigned chores
 * to claim. The settings hold the default layout and how many chores a cell shows before "+N more";
 * a viewer's own layout switch is remembered in their browser.
 */
export const choreScheduleLayouts = ["matrix", "cards"] as const;
export const choreScheduleLimits = [2, 3, 5] as const;
const choreScheduleConfig = z.strictObject({
  layout: z.enum(choreScheduleLayouts).default("matrix"),
  limit: z.union([z.literal(2), z.literal(3), z.literal(5)]).default(3),
});

/**
 * The Home vacation widget (S22; spec "Home vacation dashboard widget"): the active vacation, else
 * the next upcoming one, with its dates, scope and whether chores are paused. No settings.
 */
const homeVacationConfig = z.strictObject({});

/**
 * The points widgets (S23; spec "Confirmed weekly points dashboard widget", "Confirmed reward
 * leaderboard" and the points summary): Weekly points shows the viewer's own week or the shared
 * overview of participating members (never a ranking); Leaderboard the top members of a period
 * (the Home's default unless chosen), calm when the Home turned it off; My points the viewer's own
 * available and reserved points and the cheapest rewards they can afford. Never someone else's
 * balance.
 */
export const weeklyPointsViews = ["mine", "shared"] as const;
export const leaderboardWidgetPeriods = ["default", "week", "month", "all"] as const;
export const leaderboardWidgetCounts = [5, 10] as const;
const weeklyPointsConfig = z.strictObject({
  view: z.enum(weeklyPointsViews).default("mine"),
});
const pointsLeaderboardConfig = z.strictObject({
  period: z.enum(leaderboardWidgetPeriods).default("default"),
  count: z.union([z.literal(5), z.literal(10)]).default(5),
});
const myPointsConfig = z.strictObject({});
/** Top 3 (a person's three tasks for today) has nothing to configure. */
const top3Config = z.strictObject({});
/**
 * The Household balance widget (Ward, 2026-12-22: "adults only chart of how household work is
 * balanced"): how the chores completed this week or month were split between the Home's adult
 * members. Adults only (a child sees a calm notice, and the database answers a child with no
 * numbers); completed chores, never points; no ranking. Not a Household Display widget.
 */
export const balanceWidgetPeriods = ["week", "month"] as const;
const householdBalanceConfig = z.strictObject({
  period: z.enum(balanceWidgetPeriods).default("week"),
});
/**
 * The Personal points widget (S28b): the viewer's own personal balance and the cheapest of their own
 * rewards they can redeem. Personal dashboard only: never a Home dashboard, never a Home source, so
 * a Household Display never shows it (PS L100). No settings.
 */
const personalPointsConfig = z.strictObject({});
const pointsSizes = sizes(
  { w: 4, h: 3, minW: 3, maxW: 12, minH: 2, maxH: 8 },
  { w: 3, h: 3, minW: 3, maxW: 6, minH: 2, maxH: 8 },
  { h: 3, minH: 2, maxH: 8 },
);

/**
 * The Recipes widget (S24; spec "Confirmed configurable recipe dashboard widgets"): the viewer's
 * favorites, recently added, highest rated or one random recipe of its context (Personal space,
 * the Home, or a source Home), as 1, 3 or 5 cards (Random: one, with Show another). Drafts never
 * appear; the cards are read with the viewer's session.
 */
export const recipeWidgetModes = ["favorites", "recent", "top_rated", "random"] as const;
export const recipeWidgetCounts = [1, 3, 5] as const;
const recipesConfig = z.strictObject({
  mode: z.enum(recipeWidgetModes).default("favorites"),
  count: z.union([z.literal(1), z.literal(3), z.literal(5)]).default(3),
});

/**
 * The Shopping widget (S26; spec "Confirmed shopping widget list selection and quick actions"): one
 * list, or up to five combined in the order chosen, of its context (Personal space, the Home, or a
 * source Home), with up to 5, 10 or 15 active items, check-off and quick add to one chosen
 * destination among the selected lists. A selected list that is archived, deleted or no longer
 * visible is left out and said so, never replaced.
 */
export const shoppingWidgetCounts = [5, 10, 15] as const;
export const SHOPPING_WIDGET_LISTS = 5;
const shoppingConfig = z
  .strictObject({
    listIds: z
      .array(z.uuid())
      .max(SHOPPING_WIDGET_LISTS)
      .refine((ids) => new Set(ids).size === ids.length)
      .default([]),
    count: z.union([z.literal(5), z.literal(10), z.literal(15)]).default(5),
    /** Where quick add puts new items (one of the selected lists; null: no quick add). */
    quickAddListId: z.uuid().nullable().default(null),
  })
  .refine(
    (config) => config.quickAddListId === null || config.listIds.includes(config.quickAddListId),
  );

/**
 * The Meal planner widget (S27): today's meals, a chosen day's, or a compact week of its context
 * (Personal space, the Home, or a source Home), with quick add, edit, move and remove where the
 * viewer may edit the plan.
 */
export const mealWidgetModes = ["today", "day", "week"] as const;
const mealPlannerConfig = z
  .strictObject({
    mode: z.enum(mealWidgetModes).default("today"),
    /** The day "day" mode shows (YYYY-MM-DD); ignored otherwise. */
    date: z.iso.date().nullable().default(null),
  })
  .refine((config) => config.mode !== "day" || config.date !== null);

/** The Habits widget (S28): today's habits of its context, with Complete and Undo where allowed. */
export const habitWidgetCounts = [5, 10, 15] as const;
const habitsConfig = z.strictObject({
  count: z.union([z.literal(5), z.literal(10), z.literal(15)]).default(10),
});

/** The Habit insights widget (S28): one chosen habit's last 30 days (null: not chosen yet). */
const habitInsightsConfig = z.strictObject({
  habitId: z.uuid().nullable().default(null),
});

/** The Habit progress widget (S29): one chosen numeric habit's day, with quick-adds (null: not chosen). */
const habitProgressConfig = z.strictObject({
  habitId: z.uuid().nullable().default(null),
});

/** The Goals widget (S30): the context's active goals, with Add progress and Mark achieved. */
export const goalWidgetCounts = [5, 10, 15] as const;
/** How the Goals widget looks (a layout variant, see variants.ts): the full list, rings, or one line each. */
export const goalWidgetLayouts = ["list", "rings", "compact"] as const;
const goalsConfig = z.strictObject({
  layout: z.enum(goalWidgetLayouts).default("list"),
  count: z.union([z.literal(5), z.literal(10), z.literal(15)]).default(5),
});

/** The Goal progress widget (S30): one chosen goal (null: not chosen yet). */
const goalProgressConfig = z.strictObject({
  goalId: z.uuid().nullable().default(null),
});

/**
 * The Pet care widget (S31 care part): a Home's open pet care from the overdue window up to today, the
 * next 3 or the next 7 days, for all of its pets or one, everyone's or the viewer's own or the
 * unassigned care, with Done. Home-only, like chores. A chosen pet that is gone simply has no care.
 */
export const petCareWidgetDays = [1, 3, 7] as const;
export const petCareWidgetWho = ["all", "me", "unassigned"] as const;
export const petCareWidgetCounts = [5, 10, 15] as const;
const petCareConfig = z.strictObject({
  /** null: every pet of the Home. */
  petId: z.uuid().nullable().default(null),
  days: z.union([z.literal(1), z.literal(3), z.literal(7)]).default(1),
  who: z.enum(petCareWidgetWho).default("all"),
  count: z.union([z.literal(5), z.literal(10), z.literal(15)]).default(5),
});

/**
 * The Upcoming events widget (S32; MOD §4.2, PS L427): the next 3, 5 or 10 calendar occurrences of
 * its context within 7, 14 or 30 days. Personal: the viewer's own personal events; Home and source
 * Home: Home events and personal events shared with that Home. Never anyone's unshared event.
 */
export const upcomingEventsDays = [7, 14, 30] as const;
export const upcomingEventsCounts = [3, 5, 10] as const;
/** How Upcoming events looks (a layout variant, see variants.ts): grouped by day, or one quiet line each. */
export const upcomingEventsLayouts = ["agenda", "compact"] as const;
const upcomingEventsConfig = z.strictObject({
  layout: z.enum(upcomingEventsLayouts).default("agenda"),
  days: z.union([z.literal(7), z.literal(14), z.literal(30)]).default(7),
  count: z.union([z.literal(3), z.literal(5), z.literal(10)]).default(5),
  emptyState: emptyStateField,
});

/**
 * The Progress widget (UX9): tasks done against open, measurable goals as rings and the running
 * habit streaks of its context, each part switchable. Read-only; every figure is something the
 * viewer already sees in the Tasks, Goals and Habits modules.
 */
export const progressOverviewCounts = [3, 5] as const;
const progressOverviewConfig = z.strictObject({
  showTasks: z.boolean().default(true),
  showGoals: z.boolean().default(true),
  showHabits: z.boolean().default(true),
  /** How many goal rings and habit streaks to show. */
  count: z.union([z.literal(3), z.literal(5)]).default(3),
});

/**
 * The Mini ring widget: one goal or one habit as a small card with just a progress ring and its
 * number, so several sit side by side (two to a row on a phone). The ring can progress its goal or habit. `targetId` is the
 * chosen goal or habit (null: not chosen yet); `label` is an optional short title for the card.
 */
export const miniRingSources = ["goal", "habit"] as const;
export const MINI_RING_LABEL_MAX = 24;
/** What a ring prints inside: a percentage, or the amount against its target ("3/10"). */
export const ringDisplays = ["percent", "unit"] as const;
const miniRingConfig = z.strictObject({
  source: z.enum(miniRingSources).default("goal"),
  targetId: z.uuid().nullable().default(null),
  label: z.string().trim().max(MINI_RING_LABEL_MAX).default(""),
  display: z.enum(ringDisplays).default("percent"),
});

/**
 * The Multi ring widget: several goals and habits as small rings together in one card (Mini rings
 * side by side, but in a single card with one title). Each ring can progress its goal or habit. Each item is one goal or habit;
 * `title` is an optional short title for the card.
 */
export const MULTI_RING_MAX_ITEMS = 6;
const multiRingConfig = z.strictObject({
  items: z
    .array(
      z.strictObject({
        source: z.enum(miniRingSources).default("goal"),
        targetId: z.uuid(),
      }),
    )
    .max(MULTI_RING_MAX_ITEMS)
    .default([]),
  title: z.string().trim().max(MINI_RING_LABEL_MAX).default(""),
  display: z.enum(ringDisplays).default("percent"),
});

/**
 * The Weather widget: the forecast for one chosen place (a city, coordinates rounded to two
 * decimals, never an address), from Open-Meteo. Read-only; no account, no source Home. `place` is
 * `null` until someone chooses one.
 */
export const WEATHER_PLACE_NAME_MAX = 80;
/**
 * How the Weather widget looks (a layout variant, see variants.ts): `compact` one line with the
 * temperature now, `today` today in detail, `week` today and the days after it. A saved widget
 * without the field reads as `week`, which is how it looked before.
 */
export const weatherLayouts = ["compact", "today", "week"] as const;
const weatherConfig = z.strictObject({
  layout: z.enum(weatherLayouts).default("week"),
  place: z
    .strictObject({
      name: z.string().trim().min(1).max(WEATHER_PLACE_NAME_MAX),
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .nullable()
    .default(null),
  unit: z.enum(["celsius", "fahrenheit"]).default("celsius"),
});

const habitSizes = sizes(
  { w: 4, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 10 },
  { w: 3, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
  { h: 5, minH: 3, maxH: 10, full: true },
);

const choreSizes = sizes(
  { w: 6, h: 4, minW: 4, maxW: 12, minH: 3, maxH: 10 },
  { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
  { h: 5, minH: 3, maxH: 10 },
);

/**
 * The photo widget (S36; spec "Confirmed photo widget selection and slideshow controls"): one photo,
 * hand-picked photos (kept in their order, never extended with new uploads) or one album (which
 * follows its later permitted changes). On the personal dashboard it shows personal photos and
 * albums; on a Home dashboard or bound to a Home, that Home's photos, its albums and albums shared
 * with it. Each viewer sees only what they may see now; a source that is gone shows an explicit
 * state, never a substitute.
 */
export const photoWidgetSources = ["photo", "photos", "album"] as const;
export const photoWidgetModes = ["static", "slideshow"] as const;
export const photoWidgetIntervals = [5, 10, 30, 60, 300] as const;
export const photoWidgetFits = ["contain", "cover"] as const;
/** Hand-picked photos in one widget; the database uses the same number. */
export const PHOTO_WIDGET_MAX_PHOTOS = 50;
const photosConfig = z.strictObject({
  source: z.enum(photoWidgetSources).default("album"),
  albumId: z.uuid().nullable().default(null),
  /** 'photo' uses the first only; 'photos' all of them, in this order. */
  photoIds: z.array(z.uuid()).max(PHOTO_WIDGET_MAX_PHOTOS).default([]),
  mode: z.enum(photoWidgetModes).default("slideshow"),
  /** Seconds between pictures in a slideshow. */
  interval: z
    .union([z.literal(5), z.literal(10), z.literal(30), z.literal(60), z.literal(300)])
    .default(10),
  fit: z.enum(photoWidgetFits).default("contain"),
});

export const widgetRegistry = {
  welcome: {
    surfaces: ["personal", "home"],
    sizes: sizes(
      { w: 6, h: 2, minW: 3, maxW: 12, minH: 2, maxH: 3 },
      { w: 6, h: 2, minW: 3, maxW: 6, minH: 2, maxH: 3 },
      { h: 2, minH: 2, maxH: 3 },
    ),
    config: welcomeConfig,
  },
  "quick-actions": {
    surfaces: ["personal", "home"],
    sizes: sizes(
      { w: 6, h: 3, minW: 3, maxW: 12, minH: 2, maxH: 4 },
      { w: 6, h: 3, minW: 3, maxW: 6, minH: 2, maxH: 4 },
      { h: 3, minH: 2, maxH: 5 },
    ),
    config: quickActionsConfig,
  },
  notifications: {
    surfaces: ["personal"],
    sizes: sizes(
      { w: 6, h: 4, minW: 4, maxW: 12, minH: 3, maxH: 8 },
      { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 8 },
      { h: 4, minH: 3, maxH: 8 },
    ),
    config: notificationsConfig,
  },
  "home-members": {
    surfaces: ["home", "home-source"],
    sizes: sizes(
      { w: 6, h: 3, minW: 4, maxW: 12, minH: 2, maxH: 8 },
      { w: 6, h: 3, minW: 3, maxW: 6, minH: 2, maxH: 8 },
      { h: 3, minH: 2, maxH: 8 },
    ),
    config: homeMembersConfig,
  },
  tasks: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 6, h: 4, minW: 4, maxW: 12, minH: 3, maxH: 10 },
      { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 5, minH: 3, maxH: 10 },
    ),
    config: tasksConfig,
  },
  top3: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 8 },
      { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 8 },
      { h: 5, minH: 3, maxH: 8 },
    ),
    config: top3Config,
  },
  "my-chores": {
    surfaces: ["home", "home-source"],
    sizes: choreSizes,
    config: myChoresConfig,
  },
  "home-chores": {
    surfaces: ["home", "home-source"],
    sizes: choreSizes,
    config: homeChoresConfig,
  },
  "chore-approvals": {
    surfaces: ["home", "home-source"],
    sizes: choreSizes,
    config: choreApprovalsConfig,
  },
  "chore-schedule": {
    surfaces: ["home", "home-source"],
    sizes: sizes(
      { w: 12, h: 5, minW: 6, maxW: 12, minH: 4, maxH: 10 },
      { w: 6, h: 5, minW: 4, maxW: 6, minH: 4, maxH: 10 },
      { h: 6, minH: 4, maxH: 10 },
    ),
    config: choreScheduleConfig,
  },
  "home-vacation": {
    surfaces: ["home", "home-source"],
    sizes: sizes(
      { w: 4, h: 2, minW: 3, maxW: 12, minH: 2, maxH: 4 },
      { w: 3, h: 2, minW: 3, maxW: 6, minH: 2, maxH: 4 },
      { h: 3, minH: 2, maxH: 4 },
    ),
    config: homeVacationConfig,
  },
  "weekly-points": {
    surfaces: ["home", "home-source"],
    sizes: pointsSizes,
    config: weeklyPointsConfig,
  },
  "points-leaderboard": {
    surfaces: ["home", "home-source"],
    sizes: pointsSizes,
    config: pointsLeaderboardConfig,
  },
  "my-points": {
    surfaces: ["home", "home-source"],
    sizes: pointsSizes,
    config: myPointsConfig,
  },
  "household-balance": {
    surfaces: ["home", "home-source"],
    sizes: pointsSizes,
    config: householdBalanceConfig,
  },
  "personal-points": {
    surfaces: ["personal"],
    sizes: pointsSizes,
    config: personalPointsConfig,
  },
  recipes: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 6, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 8 },
      { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 8 },
      { h: 5, minH: 3, maxH: 10 },
    ),
    config: recipesConfig,
  },
  shopping: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 10 },
      { w: 3, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 5, minH: 3, maxH: 10 },
    ),
    config: shoppingConfig,
  },
  "meal-planner": {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 10 },
      { w: 3, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 5, minH: 3, maxH: 10 },
    ),
    config: mealPlannerConfig,
  },
  habits: {
    surfaces: ["personal", "home", "home-source"],
    sizes: habitSizes,
    config: habitsConfig,
  },
  "habit-insights": {
    surfaces: ["personal", "home", "home-source"],
    sizes: habitSizes,
    config: habitInsightsConfig,
  },
  "habit-progress": {
    surfaces: ["personal", "home", "home-source"],
    sizes: habitSizes,
    config: habitProgressConfig,
  },
  goals: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 2, maxH: 10 },
      { w: 3, h: 4, minW: 3, maxW: 6, minH: 2, maxH: 10 },
      { h: 5, minH: 2, maxH: 10 },
    ),
    config: goalsConfig,
  },
  "goal-progress": {
    surfaces: ["personal", "home", "home-source"],
    // One goal (title, meter, Add progress) is compact: a short card, never the big habit-sized one.
    sizes: sizes(
      { w: 4, h: 3, minW: 3, maxW: 12, minH: 3, maxH: 10 },
      { w: 3, h: 3, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 3, minH: 3, maxH: 10 },
    ),
    config: goalProgressConfig,
  },
  "progress-overview": {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 6, h: 4, minW: 4, maxW: 12, minH: 3, maxH: 10 },
      { w: 6, h: 5, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 7, minH: 4, maxH: 14 },
    ),
    config: progressOverviewConfig,
  },
  "mini-ring": {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 2, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 4 },
      { w: 2, h: 2, minW: 2, maxW: 3, minH: 2, maxH: 3 },
      { h: 3, minH: 2, maxH: 4 },
    ),
    config: miniRingConfig,
  },
  "multi-ring": {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 3, minW: 3, maxW: 8, minH: 2, maxH: 5 },
      { w: 3, h: 3, minW: 3, maxW: 6, minH: 2, maxH: 5 },
      // Starts full width (several rings), and may be made half width.
      { h: 4, minH: 3, maxH: 7, w: 2 },
    ),
    config: multiRingConfig,
  },
  weather: {
    surfaces: ["personal", "home"],
    sizes: sizes(
      { w: 6, h: 4, minW: 2, maxW: 8, minH: 2, maxH: 7 },
      { w: 4, h: 4, minW: 2, maxW: 6, minH: 2, maxH: 7 },
      { h: 4, minH: 2, maxH: 7 },
    ),
    config: weatherConfig,
  },
  "pet-care": {
    surfaces: ["home", "home-source"],
    sizes: choreSizes,
    config: petCareConfig,
  },
  "upcoming-events": {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 2, maxH: 8 },
      { w: 3, h: 4, minW: 3, maxW: 6, minH: 2, maxH: 8 },
      { h: 4, minH: 2, maxH: 8 },
    ),
    config: upcomingEventsConfig,
  },
  ora: {
    // Not bound to another Home: the shared Ora panel works in the place of the page it opens on.
    surfaces: ["personal", "home"],
    sizes: sizes(
      { w: 6, h: 4, minW: 4, maxW: 12, minH: 3, maxH: 6 },
      { w: 6, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 6 },
      { h: 4, minH: 3, maxH: 6 },
    ),
    config: oraConfig,
  },
  photos: {
    surfaces: ["personal", "home", "home-source"],
    sizes: sizes(
      { w: 4, h: 4, minW: 3, maxW: 12, minH: 3, maxH: 10 },
      { w: 3, h: 4, minW: 3, maxW: 6, minH: 3, maxH: 10 },
      { h: 4, minH: 3, maxH: 8 },
    ),
    config: photosConfig,
  },
  spotify: {
    // The viewer's own Spotify (S52): personal only, never a Home's shared dashboard or a display.
    surfaces: ["personal"],
    sizes: sizes(
      { w: 4, h: 2, minW: 3, maxW: 8, minH: 2, maxH: 3 },
      { w: 3, h: 2, minW: 3, maxW: 6, minH: 2, maxH: 3 },
      { h: 3, minH: 2, maxH: 3 },
    ),
    config: spotifyConfig,
  },
} as const satisfies { readonly [type: string]: WidgetDefinition };

export type WidgetType = keyof typeof widgetRegistry;
export const widgetTypes = Object.keys(widgetRegistry) as readonly WidgetType[];

export type WidgetConfig<T extends WidgetType> = z.output<(typeof widgetRegistry)[T]["config"]>;
/** Every widget's settings, by type, for code that switches on the type. */
export interface WidgetConfigs {
  readonly welcome: WidgetConfig<"welcome">;
  readonly "quick-actions": WidgetConfig<"quick-actions">;
  readonly notifications: WidgetConfig<"notifications">;
  readonly "home-members": WidgetConfig<"home-members">;
  readonly tasks: WidgetConfig<"tasks">;
  readonly top3: WidgetConfig<"top3">;
  readonly "my-chores": WidgetConfig<"my-chores">;
  readonly "home-chores": WidgetConfig<"home-chores">;
  readonly "chore-approvals": WidgetConfig<"chore-approvals">;
  readonly "chore-schedule": WidgetConfig<"chore-schedule">;
  readonly "home-vacation": WidgetConfig<"home-vacation">;
  readonly "weekly-points": WidgetConfig<"weekly-points">;
  readonly "points-leaderboard": WidgetConfig<"points-leaderboard">;
  readonly "my-points": WidgetConfig<"my-points">;
  readonly "household-balance": WidgetConfig<"household-balance">;
  readonly "personal-points": WidgetConfig<"personal-points">;
  readonly recipes: WidgetConfig<"recipes">;
  readonly shopping: WidgetConfig<"shopping">;
  readonly "meal-planner": WidgetConfig<"meal-planner">;
  readonly habits: WidgetConfig<"habits">;
  readonly "habit-insights": WidgetConfig<"habit-insights">;
  readonly "habit-progress": WidgetConfig<"habit-progress">;
  readonly goals: WidgetConfig<"goals">;
  readonly "goal-progress": WidgetConfig<"goal-progress">;
  readonly "progress-overview": WidgetConfig<"progress-overview">;
  readonly "mini-ring": WidgetConfig<"mini-ring">;
  readonly "multi-ring": WidgetConfig<"multi-ring">;
  readonly weather: WidgetConfig<"weather">;
  readonly "pet-care": WidgetConfig<"pet-care">;
  readonly "upcoming-events": WidgetConfig<"upcoming-events">;
  readonly photos: WidgetConfig<"photos">;
  readonly ora: WidgetConfig<"ora">;
  readonly spotify: WidgetConfig<"spotify">;
}

export function isWidgetType(value: unknown): value is WidgetType {
  return typeof value === "string" && Object.hasOwn(widgetRegistry, value);
}

/** Whether a widget of `type` may sit on `dashboard`, either directly or bound to a source Home. */
export function surfaceFor(
  type: WidgetType,
  dashboard: DashboardKind,
  hasSource: boolean,
): WidgetSurface | null {
  const surfaces: readonly WidgetSurface[] = widgetRegistry[type].surfaces;
  if (dashboard === "home") return !hasSource && surfaces.includes("home") ? "home" : null;
  if (hasSource) return surfaces.includes("home-source") ? "home-source" : null;
  return surfaces.includes("personal") ? "personal" : null;
}

/**
 * The widgets that may be added to a dashboard, with whether each needs a source Home. A type that
 * works both with personal data and bound to a Home (tasks) is offered once for each.
 */
export function catalogueFor(
  dashboard: DashboardKind,
): readonly { readonly type: WidgetType; readonly needsSource: boolean }[] {
  return widgetTypes.flatMap((type) =>
    [false, true]
      .filter((needsSource) => surfaceFor(type, dashboard, needsSource) !== null)
      .map((needsSource) => ({ type, needsSource })),
  );
}

/** A widget type's default settings. */
export function defaultConfig(type: WidgetType): Record<string, unknown> {
  return widgetRegistry[type].config.parse({});
}

/** Parses settings for a type, or null when they do not fit it. */
export function parseConfig(type: WidgetType, value: unknown): Record<string, unknown> | null {
  const parsed = widgetRegistry[type].config.safeParse(value ?? {});
  return parsed.success ? parsed.data : null;
}

/** Widgets with a Full / Compact / Hide-when-empty preference (UX2a). */
const emptyStateTypes: ReadonlySet<WidgetType> = new Set<WidgetType>([
  "notifications",
  "tasks",
  "my-chores",
  "home-chores",
  "chore-approvals",
  "upcoming-events",
]);

export function supportsEmptyState(type: WidgetType): boolean {
  return emptyStateTypes.has(type);
}

/** The widgets that have nothing to configure; every other type opens its settings. */
const noSettingsTypes: ReadonlySet<WidgetType> = new Set<WidgetType>([
  "quick-actions",
  "ora",
  "spotify",
  "home-vacation",
  "my-points",
  "personal-points",
  "top3",
]);

export function hasSettings(type: WidgetType): boolean {
  return !noSettingsTypes.has(type);
}

/** A saved widget's empty-state preference: `full` when the type has none or the config is odd. */
export function emptyStateModeOf(type: WidgetType, config: unknown): EmptyStateMode {
  if (!supportsEmptyState(type)) return "full";
  const parsed = widgetRegistry[type].config.safeParse(config ?? {});
  if (!parsed.success) return "full";
  const mode = (parsed.data as { emptyState?: unknown }).emptyState;
  return emptyStateModes.find((candidate) => candidate === mode) ?? "full";
}

/** Gallery categories (UX2b; redesign "Widget gallery": Today, Planning, Home, Personal, Lifestyle). */
export const widgetCategories = ["today", "planning", "home", "personal", "lifestyle"] as const;
export type WidgetCategory = (typeof widgetCategories)[number];

/** Where each widget type sits in the gallery. Code metadata only; nothing stored changes. */
export const widgetCategory: { readonly [T in WidgetType]: WidgetCategory } = {
  welcome: "today",
  "quick-actions": "today",
  notifications: "today",
  ora: "today",
  tasks: "planning",
  top3: "today",
  "upcoming-events": "planning",
  "meal-planner": "planning",
  "home-members": "home",
  "my-chores": "home",
  "home-chores": "home",
  "chore-approvals": "home",
  "chore-schedule": "home",
  "home-vacation": "home",
  "weekly-points": "home",
  "points-leaderboard": "home",
  "my-points": "home",
  "household-balance": "home",
  "personal-points": "personal",
  habits: "personal",
  "habit-insights": "personal",
  "habit-progress": "personal",
  goals: "personal",
  "goal-progress": "personal",
  "progress-overview": "personal",
  "mini-ring": "personal",
  "multi-ring": "personal",
  weather: "lifestyle",
  recipes: "lifestyle",
  shopping: "lifestyle",
  "pet-care": "lifestyle",
  photos: "lifestyle",
  spotify: "lifestyle",
};

/**
 * Whether a dashboard may hold more than one widget of a type (redesign: "allow multiple instances
 * only for widgets that support meaningful independent configurations"): types with settings, so
 * two copies can show different things. The greeting and types without settings are offered once
 * (once per source Home for Home-bound widgets on the personal dashboard). Layouts saved earlier
 * with duplicates stay valid; the gallery only stops offering another copy.
 */
export function allowsMultiple(type: WidgetType): boolean {
  return type !== "welcome" && hasSettings(type);
}
