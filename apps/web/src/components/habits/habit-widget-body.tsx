"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";

import {
  HABITS_ENDPOINT,
  habitEndpoint,
  sendHabitRequest,
  type HabitDetail,
  type HabitInsights,
  type HabitList,
} from "@/habits/api";
import { completionRate, habitKeys, habitsPath } from "@/habits/format";
import { habitLook } from "@/habits/looks";
import { memberNames, type MemberOption } from "@/tasks/format";

import { HabitLookWidget } from "./habit-look-widget";
import { HabitCheckControl, HabitStateGlyph } from "./habit-check";
import { OnceStatus } from "./habit-row";
import { isNumeric, NumericToday, ProgressMeter, QuickAddButtons } from "./habit-progress";
import { WidgetLayout, WidgetPinned, WidgetScroll } from "@/components/dashboard/widget-layout";
import { HabitWeekProgress } from "./habit-today";
import { useNumericTexts } from "./use-numeric-texts";
import { useHabitTexts } from "./use-habit-texts";

const REFRESH_INTERVAL_MS = 60_000;

/** Today's habits, read again on focus, every minute and after each change. */
export function HabitsWidgetBody({
  homeId,
  initialList,
  count,
  members,
}: {
  readonly homeId: string | null;
  readonly initialList: HabitList;
  readonly count: number;
  readonly members: readonly MemberOption[];
}) {
  const t = useTranslations("Habits");
  const texts = useHabitTexts();
  const query = useQuery<{ list: HabitList }>({
    queryKey: [...habitKeys.all, "list", homeId ?? "personal", "active", ""],
    queryFn: () =>
      sendHabitRequest(
        "GET",
        homeId ? `${HABITS_ENDPOINT}?homeId=${encodeURIComponent(homeId)}` : HABITS_ENDPOINT,
      ),
    initialData: { list: initialList },
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchOnWindowFocus: true,
  });
  const names = memberNames(members);
  const habits = query.data.list.habits.filter(
    (habit) => habit.status === "active" || habit.status === "paused",
  );
  const shown = habits.slice(0, count);
  const due = shown.filter((habit) => habit.status === "active");
  const doneCount = due.filter((habit) =>
    isNumeric(habit) ? (habit.progress?.met ?? false) : habit.todayCheckin?.status === "active",
  ).length;
  return (
    <WidgetLayout data-testid="habits-widget">
      {due.length > 0 ? (
        <WidgetPinned>
          <p className="text-end text-helper text-fg-muted" data-testid="habits-widget-count">
            {t("widgetDoneCount", { done: doneCount, total: due.length })}
          </p>
        </WidgetPinned>
      ) : null}
      <WidgetScroll>
        {shown.length === 0 ? (
          <p className="text-body text-fg-muted">{t("widgetNoHabits")}</p>
        ) : (
          <ul className="flex flex-col">
            {shown.map((habit) => {
              const numeric = isNumeric(habit);
              const live = habit.status === "active" || habit.status === "paused";
              const done = numeric
                ? (habit.progress?.met ?? false)
                : habit.todayCheckin?.status === "active";
              return (
                <li
                  key={habit.id}
                  className="flex items-start gap-3 border-b border-line py-2 last:border-0"
                  data-done={done ? "true" : "false"}
                >
                  {live && !numeric ? (
                    <HabitCheckControl habit={habit} />
                  ) : (
                    <HabitStateGlyph done={done} />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <Link
                        href={habitsPath(homeId, habit.id)}
                        className="min-w-0 text-body font-medium text-fg [overflow-wrap:anywhere] underline-offset-4 hover:underline"
                      >
                        <bdi>{habit.name}</bdi>
                      </Link>
                      <span className="flex shrink-0 items-center gap-2 text-helper text-fg-muted">
                        <HabitWeekProgress habit={habit} dots />
                        <span title={texts.streak(habit.streak)}>
                          <span className="sr-only">{texts.streak(habit.streak)}</span>
                          <span aria-hidden="true">
                            {t("widgetStreakShort", {
                              count: habit.streak.current,
                              unit: habit.streak.unit ?? "occurrences",
                            })}
                          </span>
                        </span>
                      </span>
                    </div>
                    {habit.status === "paused" ? (
                      <p className="text-helper text-fg-muted">{texts.status(habit)}</p>
                    ) : null}
                    {live && numeric ? (
                      <NumericToday habit={habit} source="widget" compact />
                    ) : live ? (
                      <OnceStatus habit={habit} names={names} />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </WidgetScroll>
      {habits.length > shown.length ? (
        <WidgetPinned>
          <Link href={habitsPath(homeId)} className="text-body widget-link">
            {t("widgetMore", { count: habits.length - shown.length })}
          </Link>
        </WidgetPinned>
      ) : null}
    </WidgetLayout>
  );
}

/** One habit's last 30 days: rate, streak and a 12-week mini trend with its values as text. */
export function HabitInsightsWidgetBody({ insights }: { readonly insights: HabitInsights }) {
  const t = useTranslations("Habits");
  const texts = useHabitTexts();
  const habit = insights.habit;
  const rate = completionRate(insights.completed, insights.eligible);
  const trend = insights.trend.map((week) => completionRate(week.completed, week.eligible));
  return (
    <div className="flex flex-col gap-2" data-testid="habit-insights-widget">
      <p className="text-body font-medium text-fg">
        <bdi>{habit.name}</bdi>
        {habit.status === "ended" ? ` · ${t("statusEnded")}` : ""}
        {habit.status === "archived" ? ` · ${t("statusArchived")}` : ""}
      </p>
      <p className="text-section-title font-semibold text-fg">
        {rate === null ? t("insightsNoEligible") : t("widgetRate30", { rate })}
      </p>
      <p className="text-body text-fg">{texts.streak(insights.streak)}</p>
      <div className="flex h-10 items-end gap-0.5" aria-hidden="true">
        {trend.map((value, index) => (
          <div key={index} className="flex h-full flex-1 items-end rounded-sm bg-surface-sunken">
            <div
              className="w-full rounded-sm bg-accent"
              style={{ height: `${String(value ?? 0)}%` }}
            />
          </div>
        ))}
      </div>
      <p className="text-helper text-fg-muted">
        {t("widgetTrendText", {
          values: trend.map((value) => (value === null ? "–" : `${String(value)}%`)).join(", "),
        })}
      </p>
      <Link href={habitsPath(habit.homeId, habit.id)} className="text-body link-action">
        {t("viewInsights")}
      </Link>
    </div>
  );
}

/**
 * One numeric habit's day in the widget: the amount against the target, and quick-add buttons while
 * progress can be added today. Read again on focus, every minute and after each change.
 */
export function HabitProgressWidgetBody({ initialHabit }: { readonly initialHabit: HabitDetail }) {
  const tn = useTranslations("HabitsNumeric");
  const texts = useNumericTexts();
  const habitTexts = useHabitTexts();
  const query = useQuery<{ habit: HabitDetail }>({
    queryKey: [...habitKeys.all, "detail", initialHabit.id],
    queryFn: () => sendHabitRequest("GET", habitEndpoint(initialHabit.id)),
    initialData: { habit: initialHabit },
    staleTime: 30_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchOnWindowFocus: true,
  });
  const habit = query.data.habit;
  const may = habit.access !== "view" && habit.contributionBlock === null;
  const look = habitLook(habit.tracking);
  // Water and reading have their own picture; the rest keep the plain meter.
  if (look !== "plain" && habit.status !== "ended" && habit.status !== "archived") {
    return <HabitLookWidget habit={habit} look={look} />;
  }
  return (
    <div className="flex flex-col gap-2" data-testid="habit-progress-widget">
      <p className="text-body font-medium text-fg">
        <Link
          href={habitsPath(habit.homeId, habit.id)}
          className="underline-offset-4 hover:underline"
        >
          <bdi>{habit.name}</bdi>
        </Link>
        {habit.status === "ended" || habit.status === "archived"
          ? ` · ${habitTexts.status(habit)}`
          : ""}
      </p>
      {habit.progress ? (
        <ProgressMeter habit={habit} progress={habit.progress} />
      ) : (
        <p className="text-body text-fg-muted" data-testid="habit-today-state">
          {habit.contributionBlock ? texts.block(habit.contributionBlock) : tn("noProgressToday")}
        </p>
      )}
      {may ? <QuickAddButtons habit={habit} source="widget" compact /> : null}
      {may ? (
        <Link href={habitsPath(habit.homeId, habit.id)} className="text-body link-action">
          {tn("widgetAddOther")}
        </Link>
      ) : null}
    </div>
  );
}
