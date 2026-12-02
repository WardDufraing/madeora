import type { HabitScheduleKind } from "@madeora/domain/habits";

/**
 * Ready-made habits offered when someone creates one (client-safe, no personal data). A template
 * only fills in the form: the name, how often and how it is tracked. Everything stays editable and
 * nothing is saved until the person creates the habit. Names are translated by the form; `unit` is
 * a preset unit code of the numeric habits (`habitUnits`) and `target` is a daily amount in it.
 */

export const habitTemplateGroups = ["health", "mind", "home"] as const;
export type HabitTemplateGroup = (typeof habitTemplateGroups)[number];

export type HabitTemplateId =
  | "water"
  | "exercise"
  | "quitSmoking"
  | "walk"
  | "sleep"
  | "vitamins"
  | "stretch"
  | "read"
  | "meditate"
  | "journal"
  | "language"
  | "screenFree"
  | "tidy"
  | "plants"
  | "planWeek"
  | "budget";

export interface HabitTemplate {
  readonly id: HabitTemplateId;
  readonly group: HabitTemplateGroup;
  readonly schedule: {
    readonly kind: HabitScheduleKind;
    /** ISO weekdays, 1 (Monday) to 7 (Sunday), for a "weekdays" schedule. */
    readonly weekdays?: readonly number[];
    /** Days per week, for a "weekly" schedule. */
    readonly target?: number;
  };
  /** A daily amount to reach; absent: the habit is completed once. Daily or weekdays only. */
  readonly tracking?: { readonly unit: string; readonly target: number };
}

/** The most common templates, shown before "More examples". */
export const featuredHabitTemplates: readonly HabitTemplateId[] = [
  "water",
  "exercise",
  "walk",
  "read",
  "meditate",
  "tidy",
];

export const habitTemplates: readonly HabitTemplate[] = [
  {
    id: "water",
    group: "health",
    schedule: { kind: "daily" },
    tracking: { unit: "ml", target: 2000 },
  },
  { id: "exercise", group: "health", schedule: { kind: "weekly", target: 3 } },
  { id: "quitSmoking", group: "health", schedule: { kind: "daily" } },
  {
    id: "walk",
    group: "health",
    schedule: { kind: "daily" },
    tracking: { unit: "min", target: 30 },
  },
  { id: "sleep", group: "health", schedule: { kind: "daily" } },
  { id: "vitamins", group: "health", schedule: { kind: "daily" } },
  { id: "stretch", group: "health", schedule: { kind: "daily" } },
  {
    id: "read",
    group: "mind",
    schedule: { kind: "daily" },
    tracking: { unit: "pages", target: 20 },
  },
  {
    id: "meditate",
    group: "mind",
    schedule: { kind: "daily" },
    tracking: { unit: "min", target: 10 },
  },
  { id: "journal", group: "mind", schedule: { kind: "daily" } },
  {
    id: "language",
    group: "mind",
    schedule: { kind: "daily" },
    tracking: { unit: "min", target: 15 },
  },
  { id: "screenFree", group: "mind", schedule: { kind: "daily" } },
  { id: "tidy", group: "home", schedule: { kind: "daily" }, tracking: { unit: "min", target: 10 } },
  { id: "plants", group: "home", schedule: { kind: "weekdays", weekdays: [1, 4] } },
  { id: "planWeek", group: "home", schedule: { kind: "weekly", target: 1 } },
  { id: "budget", group: "home", schedule: { kind: "weekly", target: 1 } },
];
