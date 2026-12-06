/** The notice Settings shows after a connect attempt (`?spotify=` on the Spotify settings page). */
export const connectNotices = [
  "connected",
  "reconnected",
  "replaced",
  "cancelled",
  "missing_scope",
  "not_allowed",
  "state",
  "failed",
  "unavailable",
] as const;
export type ConnectNotice = (typeof connectNotices)[number];

/** A known notice, or null for anything else (never echo an unknown value into the page). */
export function connectNotice(value: unknown): ConnectNotice | null {
  return connectNotices.find((notice) => notice === value) ?? null;
}
