/**
 * True when this sign-in created the account: Supabase sets `created_at` and `last_sign_in_at` in
 * the same moment, whatever time the Google consent took. The window only absorbs clock rounding.
 */
export function isNewAccount(
  user: { created_at?: string; last_sign_in_at?: string } | null | undefined,
): boolean {
  if (!user?.created_at || !user.last_sign_in_at) return false;
  const gap = Date.parse(user.last_sign_in_at) - Date.parse(user.created_at);
  return Number.isFinite(gap) && Math.abs(gap) < 15_000;
}
