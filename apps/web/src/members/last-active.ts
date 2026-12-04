import "server-only";

import { cache } from "react";

import { createSupabaseServerClient } from "@/auth/supabase-server";
import { homeIdSchema } from "@/homes/schema";

import { isLastActive, type LastActive } from "./last-active-view";

/**
 * Members' "last active" (U19). Privacy rule (plans/steps/U19-brief.md): a per-Home day recorded
 * when an adult member opens a page of that Home, never their sign-in time; shown only to the
 * Home's member managers (the Owner, and Administrators granted removeMembers), only as a coarse
 * bucket, never for children or deactivated accounts. The database enforces all of it.
 */

function logFailure(event: string, code: string | undefined): void {
  // Privacy-safe: the error code only, no ids.
  console.error(JSON.stringify({ event, code: code ?? null }));
}

/**
 * Records that the signed-in person opened a page of `homeId` today. Best effort: a failure is
 * logged and never stops the page. The database ignores non-members, children and deactivated
 * accounts, and writes at most once a day.
 */
export async function recordHomeVisit(homeId: string): Promise<void> {
  const parsed = homeIdSchema.safeParse(homeId);
  if (!parsed.success) return;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("record_home_visit", { p_home_id: parsed.data });
    if (error) logFailure("members.visit_record_failed", error.code);
  } catch {
    logFailure("members.visit_record_failed", "exception");
  }
}

/**
 * The other adult members' last activity by membership id, for a member manager; an empty map for
 * anyone else (the database answers no rows) and when it cannot be read. Cached for this request.
 */
export const getMemberLastActive = cache(
  async (homeId: string): Promise<ReadonlyMap<string, LastActive>> => {
    const parsed = homeIdSchema.safeParse(homeId);
    if (!parsed.success) return new Map();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("home_member_last_active", {
      p_home_id: parsed.data,
    });
    if (error) {
      if (error.code !== "42501") logFailure("members.last_active_read_failed", error.code);
      return new Map();
    }
    return new Map(
      data.flatMap((row) =>
        isLastActive(row.last_active) ? [[row.membership_id, row.last_active] as const] : [],
      ),
    );
  },
);
