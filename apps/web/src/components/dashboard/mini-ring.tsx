import { goalProgress } from "@madeora/domain/goals";
import { toThousandths } from "@madeora/domain/habits";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import type { WidgetConfigs } from "@/dashboard/widgets";

import { readGoal, readGoalEntries } from "@/goals/data";
import { goalsPath } from "@/goals/format";
import type { GoalDetail } from "@/goals/shapes";
import { readHabit } from "@/habits/data";
import { habitsPath } from "@/habits/format";
import { isoDate } from "@/preferences/regional";

import { ProgressRing } from "./progress-ring";
import { RingActionButton, type RingAction } from "./ring-action";

export type WidgetHome = { readonly id: string; readonly name: string } | null;

export type Reading =
  | {
      readonly status: "ok";
      readonly name: string;
      readonly href: string;
      readonly fraction: number;
      /** What the ring prints: a percentage, "3/5", a check mark or a dash. */
      readonly text: string;
      readonly reached: boolean;
      /** What the viewer can do to it from the ring right now, or null. */
      readonly action: RingAction | null;
    }
  | { readonly status: "unavailable" }
  | { readonly status: "failed" };

export type RingDisplay = "percent" | "unit";
/** Amount against target as the viewer's language prints it. */
export type AmountOf = (total: number, target: number) => string;

const CHECK = "✓";
const DASH = "–";

/**
 * The ring's check counts once a day: when the viewer already added one from a ring today (in the
 * given timezone) and has not taken it back, the action takes that check back instead of adding
 * another. When the entries cannot be read, no action is offered rather than risking a second add.
 */
async function goalCheckAction(
  value: Pick<GoalDetail, "id" | "title" | "unit" | "unitKind">,
  timeZone: string,
): Promise<RingAction | null> {
  const entries = await readGoalEntries(value.id, null);
  if (entries.status !== "ok") return null;
  const today = isoDate(new Date(), timeZone);
  const checked = entries.value.entries.find(
    (entry) =>
      entry.mine &&
      entry.source === "widget" &&
      entry.kind === "contribution" &&
      entry.status === "active" &&
      entry.quantity === 1 &&
      isoDate(new Date(entry.recordedAt), timeZone) === today,
  );
  if (checked) {
    return { kind: "goal-checked", goalId: value.id, name: value.title, entryId: checked.id };
  }
  return {
    kind: "goal-add",
    goalId: value.id,
    name: value.title,
    unit: value.unit,
    unitKind: value.unitKind,
  };
}

async function readGoalRing(
  goalId: string,
  home: WidgetHome,
  percentOf: (percent: number) => string,
  display: RingDisplay,
  amountOf: AmountOf,
  timeZone: string,
): Promise<Reading> {
  const goal = await readGoal(goalId);
  if (goal.status === "not-found") return { status: "unavailable" };
  if (goal.status !== "ok") return { status: "failed" };
  const value = goal.value;
  // Only a goal of the widget's own context, and not an archived one (as the Goal progress widget).
  if (value.homeId !== (home?.id ?? null) || value.status === "archived") {
    return { status: "unavailable" };
  }
  const base = { status: "ok", name: value.title, href: goalsPath(home?.id ?? null, value.id) };
  if (value.kind === "measurable" && value.target !== null) {
    const progress = goalProgress(toThousandths(value.total), toThousandths(value.target));
    return {
      ...base,
      status: "ok",
      fraction: progress.fraction,
      text: display === "unit" ? amountOf(value.total, value.target) : percentOf(progress.percent),
      reached: value.reached,
      action:
        value.actions.contribute && value.status === "active"
          ? await goalCheckAction(value, timeZone)
          : null,
    };
  }
  // A completion goal has no number: it is full once achieved.
  const achieved = value.status === "achieved";
  return {
    ...base,
    status: "ok",
    fraction: achieved ? 1 : 0,
    text: achieved ? CHECK : DASH,
    reached: achieved,
    action:
      value.actions.achieve && !achieved
        ? { kind: "goal-achieve", goalId: value.id, name: value.title, revision: value.revision }
        : null,
  };
}

async function readHabitRing(
  habitId: string,
  home: WidgetHome,
  percentOf: (percent: number) => string,
  display: RingDisplay,
  amountOf: AmountOf,
): Promise<Reading> {
  const habit = await readHabit(habitId);
  if (habit.status === "not-found") return { status: "unavailable" };
  if (habit.status !== "ok") return { status: "failed" };
  const value = habit.value;
  if (value.homeId !== (home?.id ?? null) || value.status === "archived") {
    return { status: "unavailable" };
  }
  const base = { status: "ok", name: value.name, href: habitsPath(home?.id ?? null, value.id) };
  // A numeric habit: today's total against its daily target.
  if (value.progress !== null && value.progress.target > 0) {
    const fraction = Math.max(0, Math.min(1, value.progress.total / value.progress.target));
    return {
      ...base,
      status: "ok",
      fraction,
      text:
        display === "unit"
          ? amountOf(value.progress.total, value.progress.target)
          : percentOf(Math.floor(fraction * 100)),
      reached: value.progress.met,
      action:
        value.access !== "view" &&
        value.contributionBlock === null &&
        value.tracking.unit !== null &&
        value.tracking.unitKind !== null
          ? {
              kind: "habit-add",
              habitId: value.id,
              name: value.name,
              revision: value.revision,
              amount: value.tracking.quickAdds[0] ?? value.progress.target,
              unit: value.tracking.unit,
              unitKind: value.tracking.unitKind,
            }
          : null,
    };
  }
  // A weekly-target habit: this week's check-ins against the target.
  if (value.week !== null && value.week.target > 0) {
    const { completions, target } = value.week;
    return {
      ...base,
      status: "ok",
      fraction: Math.max(0, Math.min(1, completions / target)),
      text: `${String(completions)}/${String(target)}`,
      reached: completions >= target,
      action: checkAction(value),
    };
  }
  // A daily habit: done today or not yet.
  const done = value.todayState === "completed";
  return {
    ...base,
    status: "ok",
    fraction: done ? 1 : 0,
    text: done ? CHECK : DASH,
    reached: done,
    action: checkAction(value),
  };
}

/** Completing a habit that is completed once, when the viewer may and today is still open. */
function checkAction(
  value: Awaited<ReturnType<typeof readHabit>> extends infer R
    ? R extends { status: "ok"; value: infer V }
      ? V
      : never
    : never,
): RingAction | null {
  const open =
    value.access !== "view" &&
    value.todayBlock === null &&
    value.todayCheckin?.status !== "active" &&
    value.todayState !== "completed";
  return open
    ? { kind: "habit-check", habitId: value.id, name: value.name, today: value.today }
    : null;
}

/** Reads one goal or habit as a ring, with the viewer's own session. */
export function readRing(
  source: "goal" | "habit",
  targetId: string,
  home: WidgetHome,
  percentOf: (percent: number) => string,
  display: RingDisplay = "percent",
  amountOf: AmountOf = (total, target) => `${String(total)}/${String(target)}`,
  timeZone = "UTC",
): Promise<Reading> {
  return source === "goal"
    ? readGoalRing(targetId, home, percentOf, display, amountOf, timeZone)
    : readHabitRing(targetId, home, percentOf, display, amountOf);
}

type OkReading = Extract<Reading, { status: "ok" }>;

/** One ring with its number and its name. `size` and `titleLines` let a card pack several. */
export function RingView({
  reading,
  size,
  labels,
}: {
  readonly reading: OkReading;
  readonly size: number | string;
  readonly labels: { readonly done: string; readonly notDone: string };
}) {
  return (
    <div className="flex flex-col items-center gap-1 text-center" data-testid="mini-ring">
      <span className="group/ring relative inline-flex">
        <ProgressRing
          size={size}
          fraction={reading.fraction}
          tone={reading.reached ? "success" : "accent"}
        >
          <span
            className="text-body"
            {...(reading.text === CHECK || reading.text === DASH
              ? {
                  role: "img",
                  "aria-label": reading.text === CHECK ? labels.done : labels.notDone,
                }
              : {})}
          >
            {reading.text}
          </span>
        </ProgressRing>
        {reading.action ? <RingActionButton action={reading.action} /> : null}
      </span>
      <Link
        title={reading.name}
        href={reading.href}
        className="line-clamp-2 text-helper text-fg underline-offset-4 hover:underline"
      >
        <bdi>{reading.name}</bdi>
      </Link>
    </div>
  );
}

/**
 * The Mini ring widget: one chosen goal or habit as a ring with its number and its name, small
 * enough to sit next to others (two to a row on a phone). It shows only what the Goal progress and
 * Habit widgets already show, read with the viewer's own session; a goal or habit that is not
 * chosen, gone, archived, from another context or no longer visible says so explicitly.
 */
export async function MiniRingWidget({
  home,
  config,
  timeZone,
}: {
  readonly home: WidgetHome;
  readonly config: WidgetConfigs["mini-ring"];
  /** The timezone whose calendar day the ring's daily check follows. */
  readonly timeZone: string;
}) {
  const t = await getTranslations("Dashboard");
  if (!config.targetId) {
    return <p className="text-helper text-fg-muted">{t("miniRingChoose")}</p>;
  }
  const percentOf = (percent: number) => t("progressPercent", { percent });
  const reading = await readRing(
    config.source,
    config.targetId,
    home,
    percentOf,
    config.display,
    undefined,
    timeZone,
  );
  if (reading.status === "unavailable") {
    return <p className="text-helper text-fg-muted">{t("miniRingUnavailable")}</p>;
  }
  if (reading.status === "failed") {
    return <p className="text-helper text-fg-muted">{t("progressSectionFailed")}</p>;
  }
  return (
    <RingView
      reading={reading}
      size="36cqw"
      labels={{ done: t("miniRingDone"), notDone: t("miniRingNotDone") }}
    />
  );
}
