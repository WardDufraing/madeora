/** The coarse buckets "last active" is shown in (U19); never a date or a duration. */
export const lastActiveBuckets = ["today", "week", "month", "earlier"] as const;
export type LastActive = (typeof lastActiveBuckets)[number];

export function isLastActive(value: unknown): value is LastActive {
  return typeof value === "string" && (lastActiveBuckets as readonly string[]).includes(value);
}
