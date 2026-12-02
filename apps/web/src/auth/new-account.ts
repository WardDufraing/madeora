/**
 * True when this Google sign-in created the account: Supabase sets `created_at` and
 * `last_sign_in_at` in the same moment, whatever time the Google consent took (the window only
 * absorbs clock rounding), and a Google-created account has no other sign-in method. An account
 * that had a password first and linked Google later is never new.
 */
export function isNewAccount(
  user:
    | {
        created_at?: string;
        last_sign_in_at?: string;
        identities?: readonly { provider: string }[] | null;
      }
    | null
    | undefined,
): boolean {
  if (!user?.created_at || !user.last_sign_in_at) return false;
  const identities = user.identities ?? [];
  if (identities.length === 0 || identities.some(({ provider }) => provider !== "google")) {
    return false;
  }
  const gap = Date.parse(user.last_sign_in_at) - Date.parse(user.created_at);
  return Number.isFinite(gap) && Math.abs(gap) < 15_000;
}
