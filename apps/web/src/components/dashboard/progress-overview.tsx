import { goalProgress } from "@madeora/domain/goals";
import { toThousandths } from "@madeora/domain/habits";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { goalsPath } from "@/goals/format";
import { readGoals } from "@/goals/data";
import type { GoalList } from "@/goals/shapes";
import { habitsPath } from "@/habits/format";
import { readHabits } from "@/habits/data";
import type { HabitList } from "@/habits/shapes";
import { defaultTaskQuery } from "@/tasks/filters";
import { advanceSeries, listTasks } from "@/tasks/data";
import { tasksPath } from "@/tasks/format";
import type { WidgetConfigs } from "@/dashboard/widgets";
import { isolate } from "@/invitations/format";

import { ProgressRing } from "./progress-ring";

type WidgetHome = { readonly id: string; readonly name: string } | null;

interface TaskCounts {
  readonly done: number;
  readonly open: number;
  readonly overdue: number;
}

type Section<T> = { readonly status: "ok"; readonly value: T } | { readonly status: "failed" };

async function readTaskCounts(homeId: string | null): Promise<Section<TaskCounts>> {
  // One row per page is enough: only the totals are used, so nothing about a task leaves the read.
  const [done, open, overdue] = await Promise.all([
    listTasks(homeId, { ...defaultTaskQuery, status: "completed", offset: 0 }, 1),
    listTasks(homeId, { ...defaultTaskQuery, status: "open", offset: 0 }, 1),
    listTasks(homeId, { ...defaultTaskQuery, status: "open", when: "overdue", offset: 0 }, 1),
  ]);
  if (done.status !== "ok" || open.status !== "ok" || overdue.status !== "ok") {
    return { status: "failed" };
  }
  return {
    status: "ok",
    value: { done: done.value.total, open: open.value.total, overdue: overdue.value.total },
  };
}

function Block({
  title,
  href,
  linkLabel,
  children,
  testId,
}: {
  readonly title: string;
  readonly href: string;
  readonly linkLabel: string;
  readonly children: ReactNode;
  readonly testId: string;
}) {
  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-surface-sunken p-3"
      aria-label={title}
      data-testid={testId}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-body font-semibold text-fg">{title}</h3>
        <Link href={href} className="link-action text-helper" aria-label={linkLabel}>
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

async function TasksBlock({ homeId }: { readonly homeId: string | null }) {
  // Create the recurring tasks that are due first, as every other task view does.
  await advanceSeries(homeId);
  const [t, counts] = await Promise.all([getTranslations("Dashboard"), readTaskCounts(homeId)]);
  const title = t("progressTasks");
  const link = t("progressOpen");
  if (counts.status !== "ok") {
    return (
      <Block title={title} href={tasksPath(homeId)} linkLabel={link} testId="progress-tasks">
        <p className="text-helper text-fg-muted">{t("progressSectionFailed")}</p>
      </Block>
    );
  }
  const { done, open, overdue } = counts.value;
  const total = done + open;
  const fraction = total === 0 ? 0 : done / total;
  return (
    <Block title={title} href={tasksPath(homeId)} linkLabel={link} testId="progress-tasks">
      {total === 0 ? (
        <p className="text-helper text-fg-muted">{t("progressTasksNone")}</p>
      ) : (
        <div className="flex items-center gap-3">
          <ProgressRing fraction={fraction} tone={open === 0 ? "success" : "accent"}>
            {t("progressPercent", { percent: Math.round(fraction * 100) })}
          </ProgressRing>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-body text-fg" data-testid="progress-tasks-summary">
              {t("progressTasksDone", { done, open })}
            </p>
            <p
              className={`text-helper ${overdue > 0 ? "text-danger" : "text-fg-muted"}`}
              data-testid="progress-tasks-overdue"
            >
              {overdue > 0 ? t("progressTasksOverdue", { count: overdue }) : t("progressNoOverdue")}
            </p>
          </div>
        </div>
      )}
    </Block>
  );
}

async function GoalsBlock({ home, count }: { readonly home: WidgetHome; readonly count: number }) {
  const homeId = home?.id ?? null;
  const [t, list] = await Promise.all([getTranslations("Dashboard"), readGoals(homeId, "active")]);
  const title = t("progressGoals");
  const link = t("progressOpen");
  const block = (body: ReactNode) => (
    <Block title={title} href={goalsPath(homeId)} linkLabel={link} testId="progress-goals">
      {body}
    </Block>
  );
  if (list.status !== "ok") {
    return block(<p className="text-helper text-fg-muted">{t("progressSectionFailed")}</p>);
  }
  const data: GoalList = list.value;
  const measurable = data.goals.filter(
    (goal) => goal.kind === "measurable" && goal.target !== null,
  );
  const shown = measurable.slice(0, count);
  const completion = data.goals.length - measurable.length;
  if (data.counts.active === 0 && data.counts.completed === 0) {
    return block(<p className="text-helper text-fg-muted">{t("progressGoalsNone")}</p>);
  }
  return block(
    <>
      {shown.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {shown.map((goal) => {
            const progress = goalProgress(
              toThousandths(goal.total),
              toThousandths(goal.target ?? 0),
            );
            return (
              <li
                key={goal.id}
                className="flex w-20 flex-col items-center gap-1 text-center"
                data-testid="progress-goal"
              >
                <ProgressRing
                  size={64}
                  fraction={progress.fraction}
                  tone={goal.reached ? "success" : "accent"}
                >
                  <span className="text-helper">
                    {t("progressPercent", { percent: progress.percent })}
                  </span>
                </ProgressRing>
                <Link
                  href={goalsPath(homeId, goal.id)}
                  className="line-clamp-2 text-helper text-fg underline-offset-4 hover:underline"
                >
                  <bdi>{goal.title}</bdi>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="text-helper text-fg-muted" data-testid="progress-goals-summary">
        {t("progressGoalsSummary", {
          active: data.counts.active,
          achieved: data.counts.completed,
          completion,
        })}
      </p>
    </>,
  );
}

/** How far a streak is from the best one, 0–1, in the streak's own unit. */
function streakFraction(habit: HabitList["habits"][number]): number {
  const { current, unit, longestOccurrences, longestWeeks } = habit.streak;
  const best = unit === "weeks" ? longestWeeks : longestOccurrences;
  const top = Math.max(best, current);
  return top <= 0 ? 0 : current / top;
}

async function HabitsBlock({ home, count }: { readonly home: WidgetHome; readonly count: number }) {
  const homeId = home?.id ?? null;
  const [t, list] = await Promise.all([getTranslations("Dashboard"), readHabits(homeId, "active")]);
  const title = t("progressHabits");
  const link = t("progressOpen");
  const block = (body: ReactNode) => (
    <Block title={title} href={habitsPath(homeId)} linkLabel={link} testId="progress-habits">
      {body}
    </Block>
  );
  if (list.status !== "ok") {
    return block(<p className="text-helper text-fg-muted">{t("progressSectionFailed")}</p>);
  }
  const streaks = list.value.habits
    .filter((habit) => habit.streak.current > 0)
    .sort((a, b) => b.streak.current - a.streak.current || a.name.localeCompare(b.name))
    .slice(0, count);
  if (list.value.counts.active === 0) {
    return block(<p className="text-helper text-fg-muted">{t("progressHabitsNone")}</p>);
  }
  if (streaks.length === 0) {
    return block(<p className="text-helper text-fg-muted">{t("progressNoStreaks")}</p>);
  }
  return block(
    <ul className="flex flex-col gap-2.5">
      {streaks.map((habit) => {
        const fraction = streakFraction(habit);
        const text = t("progressStreak", {
          count: habit.streak.current,
          unit: habit.streak.unit ?? "occurrences",
        });
        return (
          <li key={habit.id} className="flex flex-col gap-1" data-testid="progress-streak">
            <div className="flex items-baseline justify-between gap-2">
              <Link
                href={habitsPath(homeId, habit.id)}
                className="min-w-0 truncate text-body text-fg underline-offset-4 hover:underline"
              >
                <bdi>{habit.name}</bdi>
              </Link>
              <span className="shrink-0 text-helper font-semibold text-fg">{text}</span>
            </div>
            <div
              role="img"
              aria-label={t("progressStreakBar", {
                habit: isolate(habit.name),
                percent: Math.round(fraction * 100),
              })}
              className="h-1.5 w-full overflow-hidden rounded-full bg-line"
            >
              <div
                className="bar-fill h-full rounded-full bg-accent ring-1 ring-inset ring-accent-edge"
                style={{ width: `${String(Math.round(fraction * 100))}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>,
  );
}

/**
 * The Progress widget (UX9): tasks done against open, measurable goals as rings, and the longest
 * running habit streaks, for one context (the Personal space, a Home, or a source Home). Only
 * totals and what the viewer already sees in the Tasks, Goals and Habits widgets are used, each read
 * with the viewer's own session; a part that cannot be read says so without hiding the others.
 */
export async function ProgressOverviewWidget({
  home,
  config,
}: {
  readonly home: WidgetHome;
  readonly config: WidgetConfigs["progress-overview"];
}) {
  const t = await getTranslations("Dashboard");
  if (!config.showTasks && !config.showGoals && !config.showHabits) {
    return <p className="text-body text-fg-muted">{t("progressNothingChosen")}</p>;
  }
  return (
    <div
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3"
      data-testid="progress-overview"
    >
      {config.showTasks ? <TasksBlock homeId={home?.id ?? null} /> : null}
      {config.showGoals ? <GoalsBlock home={home} count={config.count} /> : null}
      {config.showHabits ? <HabitsBlock home={home} count={config.count} /> : null}
    </div>
  );
}
