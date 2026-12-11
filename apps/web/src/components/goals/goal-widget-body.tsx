"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { WidgetLayout, WidgetPinned, WidgetScroll } from "@/components/dashboard/widget-layout";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  goalEndpoint,
  GOALS_ENDPOINT,
  sendGoalRequest,
  type GoalDetail,
  type GoalList,
  type GoalSummary,
} from "@/goals/api";
import { goalKeys, goalsPath } from "@/goals/format";
import { goalProgress } from "@madeora/domain/goals";
import { toThousandths } from "@madeora/domain/habits";

import { ProgressRing } from "@/components/dashboard/progress-ring";

import { Failure } from "./goal-dialogs";
import { GoalProgressMeter, GoalStatusLabel, ProgressForm } from "./goal-progress";
import { useGoalMutation } from "./use-goal-mutation";

/** Read again this often while the dashboard is visible (no Realtime for goals). */
const REFRESH_INTERVAL_MS = 60_000;

type WidgetHome = { readonly id: string; readonly name: string } | null;

/**
 * One goal in a widget: its progress and status, the compact Add progress editor (current value,
 * target, unit, amount, resulting total and the Home) and Mark achieved for a completion goal, each
 * only where the database says the viewer may; read-only otherwise.
 */
function GoalWidgetItem({ goal, home }: { readonly goal: GoalSummary; readonly home: WidgetHome }) {
  const t = useTranslations("Goals");
  const [adding, setAdding] = useState(false);
  const achieve = useGoalMutation(`goal:${goal.id}`, () =>
    sendGoalRequest("POST", goalEndpoint(goal.id, "achievement"), {
      revision: goal.revision,
      achieved: true,
    }),
  );
  return (
    <div className="flex flex-col gap-2" data-testid="goal-widget-item">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={goalsPath(goal.homeId, goal.id)}
          className="text-body font-medium text-fg underline-offset-4 hover:underline"
        >
          <bdi>{goal.title}</bdi>
        </Link>
        <GoalStatusLabel goal={goal} />
      </div>
      {goal.kind === "measurable" ? <GoalProgressMeter goal={goal} compact /> : null}
      {goal.actions.contribute && !adding ? (
        <div>
          <Button
            size="sm"
            variant="secondary"
            aria-label={t("addProgressTo", { goal: goal.title })}
            onClick={() => {
              setAdding(true);
            }}
            data-testid="goal-widget-add"
          >
            {t("addProgress")}
          </Button>
        </div>
      ) : null}
      {adding ? (
        <ProgressForm
          goal={goal}
          mode="add"
          source="widget"
          homeName={home?.name ?? null}
          compact
          onDone={() => {
            setAdding(false);
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      ) : null}
      {goal.kind === "completion" && goal.actions.achieve ? (
        <div>
          <Button
            size="sm"
            loading={achieve.busy}
            aria-label={t("markAchievedGoal", { goal: goal.title })}
            onClick={() => {
              achieve.mutate(undefined);
            }}
            data-testid="goal-widget-achieve"
          >
            {t("markAchieved")}
          </Button>
        </div>
      ) : null}
      <Failure error={achieve.error} />
    </div>
  );
}

/** A measurable goal's progress as a whole percent and a 0-1 fraction; null for a completion goal. */
function progressOf(goal: GoalSummary): { percent: number; fraction: number } | null {
  if (goal.kind !== "measurable" || goal.target === null) return null;
  const progress = goalProgress(toThousandths(goal.total), toThousandths(goal.target));
  return { percent: progress.percent, fraction: progress.fraction };
}

/** One goal as a ring with its title (the "rings" layout). Read-only: the goal's page has the actions. */
function GoalRingItem({ goal }: { readonly goal: GoalSummary }) {
  const t = useTranslations("Goals");
  const progress = progressOf(goal);
  return (
    <Link
      href={goalsPath(goal.homeId, goal.id)}
      className="flex flex-col items-center gap-1.5 rounded-control p-1 text-center hover:bg-accent-subtle"
      data-testid="goal-widget-ring"
    >
      {progress ? (
        <ProgressRing fraction={progress.fraction} size={64}>
          <span className="text-helper">{t("percent", { percent: progress.percent })}</span>
        </ProgressRing>
      ) : (
        <ProgressRing fraction={0} size={64} />
      )}
      <bdi className="line-clamp-2 text-helper font-medium text-fg">{goal.title}</bdi>
      {progress ? null : <GoalStatusLabel goal={goal} />}
    </Link>
  );
}

/** One goal as a single line with a thin bar (the "compact" layout). */
function GoalCompactRow({ goal }: { readonly goal: GoalSummary }) {
  const t = useTranslations("Goals");
  const progress = progressOf(goal);
  return (
    <Link
      href={goalsPath(goal.homeId, goal.id)}
      className="flex flex-col gap-1 rounded-control py-1 hover:bg-accent-subtle"
      data-testid="goal-widget-row"
    >
      <span className="flex items-baseline justify-between gap-3">
        <bdi className="min-w-0 truncate text-body font-medium text-fg">{goal.title}</bdi>
        <span className="shrink-0 text-helper text-fg-muted tabular-nums">
          {progress ? t("percent", { percent: progress.percent }) : <GoalStatusLabel goal={goal} />}
        </span>
      </span>
      {progress ? (
        <span
          aria-hidden="true"
          className="h-1.5 w-full overflow-hidden rounded-full border border-line-control bg-track"
        >
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${String(Math.round(progress.fraction * 100))}%` }}
          />
        </span>
      ) : null}
    </Link>
  );
}

/** The Goals widget's body: the context's active goals, read again every minute. */
export function GoalsWidgetBody({
  home,
  initialList,
  count,
  layout = "list",
}: {
  readonly home: WidgetHome;
  readonly initialList: GoalList;
  readonly count: number;
  readonly layout?: "list" | "rings" | "compact";
}) {
  const t = useTranslations("Goals");
  const homeId = home?.id ?? null;
  const query = useQuery<{ list: GoalList }>({
    queryKey: [...goalKeys.list(homeId, "active"), "widget"],
    queryFn: () => {
      const search = new URLSearchParams({ view: "active" });
      if (homeId) search.set("homeId", homeId);
      return sendGoalRequest("GET", `${GOALS_ENDPOINT}?${search.toString()}`);
    },
    initialData: { list: initialList },
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
  });
  const goals = query.data.list.goals.slice(0, count);
  if (goals.length === 0) {
    return <p className="text-body text-fg-muted">{t("widgetEmpty")}</p>;
  }
  return (
    <WidgetLayout>
      <WidgetScroll>
        <ul
          className={
            layout === "rings"
              ? "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2"
              : layout === "compact"
                ? "flex flex-col gap-1"
                : "flex flex-col gap-4"
          }
          data-testid="goals-widget"
        >
          {goals.map((goal) => (
            <li key={goal.id}>
              {layout === "rings" ? (
                <GoalRingItem goal={goal} />
              ) : layout === "compact" ? (
                <GoalCompactRow goal={goal} />
              ) : (
                <GoalWidgetItem goal={goal} home={home} />
              )}
            </li>
          ))}
        </ul>
      </WidgetScroll>
      <WidgetPinned>
        <Link href={goalsPath(homeId)} className="text-helper widget-link">
          {t("widgetAll")}
        </Link>
      </WidgetPinned>
    </WidgetLayout>
  );
}

/** The Goal progress widget's body: one goal, kept showing with "Achieved" once it is achieved. */
export function GoalProgressWidgetBody({
  home,
  initialGoal,
}: {
  readonly home: WidgetHome;
  readonly initialGoal: GoalDetail;
}) {
  const query = useQuery<{ goal: GoalDetail }>({
    queryKey: [...goalKeys.detail(initialGoal.id), "widget"],
    queryFn: () => sendGoalRequest("GET", goalEndpoint(initialGoal.id)),
    initialData: { goal: initialGoal },
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
  });
  return (
    <div data-testid="goal-progress-widget">
      <GoalWidgetItem goal={query.data.goal} home={home} />
    </div>
  );
}
