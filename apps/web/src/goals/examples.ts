/**
 * Ready-made goals offered when someone creates one (client-safe, no personal data). An example only
 * fills in the form: the title, the kind and, for a measurable goal, the unit and target. Nothing is
 * saved until the person creates the goal. `unit` is a preset unit code of the numeric habits, or
 * "custom" for a label the form translates.
 */

export const goalExampleGroups = ["health", "mind", "home"] as const;
export type GoalExampleGroup = (typeof goalExampleGroups)[number];

export type GoalExampleId = "runKm" | "exerciseHours" | "books" | "language" | "declutter" | "trip";

export interface GoalExample {
  readonly id: GoalExampleId;
  readonly group: GoalExampleGroup;
  /** Absent: a goal that is simply completed. */
  readonly measure?: { readonly unit: string; readonly target: number };
}

export const goalExamples: readonly GoalExample[] = [
  { id: "runKm", group: "health", measure: { unit: "km", target: 100 } },
  { id: "exerciseHours", group: "health", measure: { unit: "h", target: 50 } },
  { id: "books", group: "mind", measure: { unit: "custom", target: 12 } },
  { id: "language", group: "mind", measure: { unit: "h", target: 30 } },
  { id: "declutter", group: "home" },
  { id: "trip", group: "home" },
];
