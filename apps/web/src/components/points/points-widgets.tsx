import { targetProgress, type LeaderboardPeriod } from "@madeora/domain/points";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { WidgetDetail } from "@/components/dashboard/widget-empty";
import { WidgetStat } from "@/components/dashboard/widget-stat";
import { MiniBars } from "@/components/ui/mini-visual";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { serverPerson } from "@/components/vacations/vacations-page";
import type { DateTimeFormats } from "@/invitations/format";
import { balanceShares, type BalancePeriod } from "@/points/balance";
import {
  getHouseholdBalance,
  getLeaderboard,
  getMyChoreActivity,
  getPointSummary,
  getWeeklyPoints,
  listRewards,
} from "@/points/data";
import { pointsPath, rewardsPath } from "@/points/format";
import { listTaskMembers } from "@/tasks/data";
import { formatTaskDate, memberNames } from "@/tasks/format";

import { LeaderboardRows } from "./leaderboard-page";

function Target({
  earned,
  target,
  label,
}: {
  readonly earned: number;
  readonly target: number | null;
  readonly label: string;
}) {
  const progress = targetProgress(earned, target);
  if (!progress) return null;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={progress.target}
      aria-valuenow={Math.max(Math.min(progress.earned, progress.target), 0)}
      className="h-2 w-full overflow-hidden rounded-full border border-line-control bg-track"
    >
      <div
        className="bar-fill h-full rounded-full bg-accent ring-1 ring-inset ring-accent-edge"
        style={{ width: `${String(Math.round(progress.ratio * 100))}%` }}
      />
    </div>
  );
}

/**
 * The Weekly points widget (S23; spec "Confirmed weekly points dashboard widget"): the viewer's own
 * week (earned, waiting for approval, still possible from their open chores, target progress), or
 * the shared overview of every participating member (shared targets only) with the unassigned
 * chores' possible points as a separate total. Never a ranking.
 */
export async function WeeklyPointsWidget({
  homeId,
  view,
  formats,
}: {
  readonly homeId: string;
  readonly view: "mine" | "shared";
  readonly formats: DateTimeFormats;
}) {
  const [t, data, members, activity] = await Promise.all([
    getTranslations("Points"),
    getWeeklyPoints(homeId, view === "shared"),
    view === "shared" ? listTaskMembers(homeId) : null,
    view === "shared" ? Promise.resolve(null) : getMyChoreActivity(homeId),
  ]);
  if (
    data.status !== "ok" ||
    members?.status === "unavailable" ||
    members?.status === "not-found"
  ) {
    return <ErrorState title={t("widgetFailedTitle")} description={t("widgetFailed")} />;
  }
  const week = data.value;
  const range = t("widgetWeekRange", {
    from: formatTaskDate(week.startsOn, formats),
    to: formatTaskDate(week.endsOn, formats),
  });
  if (view === "mine" || !week.members || members?.status !== "ok") {
    return (
      <div className="flex flex-col gap-2 text-body text-fg" data-testid="weekly-points-widget">
        <p className="text-helper text-fg-muted">{range}</p>
        <WidgetStat
          value={week.me.earned}
          label={t("widgetEarnedLabel", { points: week.me.earned })}
          href={pointsPath(homeId)}
          data-testid="weekly-points-earned"
        />
        {activity?.status === "ok" && activity.value.points.some((count) => count > 0) ? (
          <WidgetDetail minSize="m">
            <MiniBars
              values={activity.value.points}
              label={t("widgetPointsByDay", { counts: activity.value.points.join(", ") })}
            />
          </WidgetDetail>
        ) : null}
        <p>
          {t("widgetPendingPossible", { pending: week.me.pending, possible: week.me.possible })}
        </p>
        {week.me.target !== null ? (
          <>
            <p>{t("targetLine", { earned: week.me.earned, target: week.me.target })}</p>
            <Target
              earned={week.me.earned}
              target={week.me.target}
              label={t("targetProgressLabel")}
            />
          </>
        ) : null}
      </div>
    );
  }
  const who = await serverPerson(memberNames(members.value));
  const rows = week.members
    .map((row) => ({ ...row, name: who({ me: row.me, member: row.member }) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-2 text-body text-fg" data-testid="weekly-points-widget">
      <p className="text-helper text-fg-muted">{range}</p>
      {rows.length === 0 ? (
        <p className="text-fg-muted">{t("widgetNobodyShares")}</p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="weekly-points-members">
          {rows.map((row) => (
            <li key={row.member} className="flex flex-col gap-1">
              <span className="font-semibold">
                <bdi>{row.name}</bdi>
              </span>
              <span className="text-helper text-fg-muted">
                {t("widgetMemberWeek", {
                  earned: row.earned,
                  pending: row.pending,
                  possible: row.possible,
                })}
              </span>
              <Target
                earned={row.earned}
                target={row.target}
                label={t("targetProgressOf", { person: row.name })}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="text-helper text-fg-muted" data-testid="weekly-points-unassigned">
        {t("widgetUnassigned", { points: week.unassignedPossible ?? 0 })}
      </p>
    </div>
  );
}

/** The Leaderboard widget (S23): the top members of a period; calm when the Home turned it off. */
export async function LeaderboardWidget({
  homeId,
  period,
  count,
}: {
  readonly homeId: string;
  readonly period: LeaderboardPeriod | null;
  readonly count: number;
}) {
  const [t, board, members] = await Promise.all([
    getTranslations("Points"),
    getLeaderboard(homeId, period),
    listTaskMembers(homeId),
  ]);
  if (board.status !== "ok" || members.status !== "ok") {
    return <ErrorState title={t("widgetFailedTitle")} description={t("widgetFailed")} />;
  }
  if (!board.value.enabled) {
    return (
      <div data-testid="leaderboard-widget">
        <EmptyState title={t("leaderboardOffTitle")} description={t("leaderboardOff")} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2" data-testid="leaderboard-widget">
      <p className="text-helper text-fg-muted">{t(`period_${board.value.period}`)}</p>
      <LeaderboardRows
        board={board.value}
        names={memberNames(members.value)}
        limit={count}
        testId="leaderboard-widget-rows"
      />
    </div>
  );
}

/** The My points widget (S23): the viewer's own available and reserved points and what they can afford. */
export async function MyPointsWidget({ homeId }: { readonly homeId: string }) {
  const [t, summary, rewards] = await Promise.all([
    getTranslations("Points"),
    getPointSummary(homeId),
    listRewards(homeId),
  ]);
  if (summary.status !== "ok") {
    return <ErrorState title={t("widgetFailedTitle")} description={t("widgetFailed")} />;
  }
  const totals = summary.value.totals;
  const affordable =
    rewards.status === "ok"
      ? rewards.value.filter((reward) => reward.block === null && reward.canAfford).slice(0, 3)
      : [];
  return (
    <div className="flex flex-col gap-2 text-body text-fg" data-testid="my-points-widget">
      <p
        className={
          totals.available < 0
            ? "text-section-title font-semibold text-danger"
            : "text-section-title font-semibold"
        }
        data-testid="my-points-available"
      >
        {t("widgetAvailable", { points: totals.available })}
      </p>
      {totals.reserved > 0 ? <p>{t("widgetReserved", { points: totals.reserved })}</p> : null}
      {totals.owed ? <p className="font-semibold text-danger">{t("owedShort")}</p> : null}
      {affordable.length > 0 ? (
        <>
          <p className="text-helper text-fg-muted">{t("widgetAffordable")}</p>
          <ul className="flex flex-col gap-1">
            {affordable.map((reward) => (
              <li key={reward.id} className="flex justify-between gap-2">
                <bdi>{reward.name}</bdi>
                <span className="text-fg-muted">{reward.cost}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Link href={rewardsPath(homeId)} className="text-helper widget-link">
        {t("widgetOpenRewards")}
      </Link>
    </div>
  );
}

/**
 * The Household balance widget: how the chores completed in the Home's current week or month were
 * split between its adult members, so adults can see whether the work is shared. Adults only (a
 * child sees a calm notice and no numbers); only completed chores are counted, never points; the
 * members are listed by name, not by count, and the bars show each one's share of the whole, not a
 * score. Zero is shown as zero.
 */
export async function HouseholdBalanceWidget({
  homeId,
  period,
  formats,
}: {
  readonly homeId: string;
  readonly period: BalancePeriod;
  readonly formats: DateTimeFormats;
}) {
  const [t, balance, members] = await Promise.all([
    getTranslations("Points"),
    getHouseholdBalance(homeId, period),
    listTaskMembers(homeId),
  ]);
  if (balance.status !== "ok" || members.status !== "ok") {
    return <ErrorState title={t("widgetFailedTitle")} description={t("widgetFailed")} />;
  }
  if (!balance.value.visible) {
    return (
      <div data-testid="household-balance-widget">
        <EmptyState title={t("balanceAdultsOnlyTitle")} description={t("balanceAdultsOnly")} />
      </div>
    );
  }
  const who = await serverPerson(memberNames(members.value));
  const named = balance.value.members
    .map((row) => ({ ...row, name: who({ me: row.me, member: row.member }) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shares = balanceShares(named);
  const total = named.reduce((sum, row) => sum + row.completed, 0);
  const { startsOn, endsOn } = balance.value;
  return (
    <div className="flex flex-col gap-2 text-body text-fg" data-testid="household-balance-widget">
      <p className="text-helper text-fg-muted">
        {startsOn && endsOn
          ? t("widgetWeekRange", {
              from: formatTaskDate(startsOn, formats),
              to: formatTaskDate(endsOn, formats),
            })
          : t(`balancePeriod_${period}`)}
      </p>
      {named.length === 0 ? (
        <p className="text-fg-muted">{t("balanceNoAdults")}</p>
      ) : (
        <>
          {total === 0 ? <p className="text-fg-muted">{t("balanceNothingYet")}</p> : null}
          <ul
            aria-label={t("balanceListLabel")}
            className="flex flex-col gap-2"
            data-testid="household-balance-members"
          >
            {shares.map((share, index) => {
              const row = named[index];
              if (!row) return null;
              return (
                <li key={share.member} className="flex flex-col gap-1">
                  <span className="flex justify-between gap-2">
                    <span className="font-semibold">
                      <bdi>{row.name}</bdi>
                    </span>
                    <span className="text-helper text-fg-muted">
                      {t("balanceRow", { count: share.completed, percent: share.percent })}
                    </span>
                  </span>
                  <div
                    role="progressbar"
                    aria-label={t("balanceShareLabel", { person: row.name })}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={share.percent}
                    className="h-2 w-full overflow-hidden rounded-full border border-line-control bg-track"
                  >
                    <div
                      className="bar-fill h-full rounded-full bg-accent ring-1 ring-inset ring-accent-edge"
                      style={{ width: `${String(share.percent)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-helper text-fg-muted">{t("balanceNote")}</p>
        </>
      )}
    </div>
  );
}
