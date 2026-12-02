import type { RewardGoal } from "@madeora/domain/points";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { ProgressRing } from "@/components/dashboard/progress-ring";

/**
 * The balance card's ring (U19; target design "a balance card with a ring towards the next
 * reward"): the available points inside a ring that fills towards the cheapest redeemable reward
 * not yet affordable, with the points still needed in words; full when every redeemable reward is
 * affordable. The ring is decorative: the numbers are always printed.
 */
export async function BalanceRing({
  available,
  goal,
  rewardsHref,
}: {
  readonly available: number;
  readonly goal: RewardGoal;
  readonly rewardsHref: string;
}) {
  const t = await getTranslations("Points");
  return (
    <div
      className="flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface p-4"
      data-testid="points-balance-ring"
    >
      <ProgressRing
        fraction={goal.ratio}
        size={72}
        tone={goal.kind === "ready" ? "success" : "accent"}
      >
        <span className="tabular-nums">{Math.max(available, 0)}</span>
      </ProgressRing>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-body font-semibold text-fg" data-testid="points-balance-goal">
          {goal.kind === "next"
            ? t("ringNext", { needed: goal.needed, reward: goal.reward.name })
            : t("ringReady", { count: goal.count })}
        </p>
        {goal.kind === "next" ? (
          <p className="text-helper text-fg-muted">
            {t("ringOf", { available: Math.max(available, 0), cost: goal.reward.cost })}
          </p>
        ) : null}
        <Link href={rewardsHref} className="text-body link-action">
          {t("ringRewardsLink")}
        </Link>
      </div>
    </div>
  );
}
