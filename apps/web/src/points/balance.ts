/**
 * The household balance widget's numbers (adults only): who completed how many chores in the
 * period. Pure and client-safe. Members are listed in a fixed order (by name, never by count), and
 * nothing here ranks, scores or compares: a share is the part of all completed chores one member
 * did, so the shares read as a split, not a league table.
 */

export const balancePeriods = ["week", "month"] as const;
export type BalancePeriod = (typeof balancePeriods)[number];

export interface BalanceMember {
  /** The membership id, never shown. */
  readonly member: string;
  readonly me: boolean;
  readonly completed: number;
}

export interface HouseholdBalance {
  /** False for a child viewer: the chart is for adults only and carries no numbers. */
  readonly visible: boolean;
  readonly period: BalancePeriod;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
  readonly members: readonly BalanceMember[];
}

export interface BalanceShare {
  readonly member: string;
  readonly completed: number;
  /** Whole percent of all completed chores; the shares of a non-empty split add up to 100. */
  readonly percent: number;
}

/**
 * Whole-percent shares that add up to 100 (largest remainder, ties by input order), all 0 when
 * nothing was completed. Input order is kept.
 */
export function balanceShares(
  members: readonly { readonly member: string; readonly completed: number }[],
): readonly BalanceShare[] {
  const total = members.reduce((sum, row) => sum + row.completed, 0);
  if (total <= 0) return members.map((row) => ({ ...row, percent: 0 }));
  const floors = members.map((row) => Math.floor((row.completed * 100) / total));
  let left = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = members
    .map((row, index) => ({ index, remainder: (row.completed * 100) % total }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    left -= 1;
  }
  return members.map((row, index) => ({ ...row, percent: floors[index] ?? 0 }));
}
