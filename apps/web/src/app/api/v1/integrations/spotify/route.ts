import { z } from "zod";

import { checkJsonMutation, readJsonBody } from "@/api/json-request";
import { getVerifiedIdentity } from "@/auth/identity";
import { createSupabaseServerClient } from "@/auth/supabase-server";
import { forgetSpotifyAccess, logSpotify } from "@/spotify/data";

const BODY_BYTES = 256;

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Disconnects the signed-in person's Spotify (S52): same-origin JSON (CSRF), their own connection
 * only. Spotify has no endpoint to revoke a grant; the answer says so, and Settings links to
 * Spotify's own page where the person can remove Madeora's access.
 */
export async function DELETE(request: Request): Promise<Response> {
  const refused = checkJsonMutation(request, BODY_BYTES);
  if (refused) return json(refused.status, { error: refused.error });
  const identity = await getVerifiedIdentity();
  if (!identity) return json(401, { error: "unauthenticated" });
  const body = await readJsonBody(request, BODY_BYTES);
  if (!body.ok) return json(body.status, { error: body.error });
  if (!z.strictObject({}).safeParse(body.body).success) return json(400, { error: "invalid" });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("disconnect_spotify");
  if (error) {
    if (error.code === "42501") return json(403, { error: "forbidden" });
    logSpotify("spotify.disconnect_failed", error.code);
    return json(500, { error: "failed" });
  }
  forgetSpotifyAccess(identity.userId);
  return json(200, { outcome: data ? "disconnected" : "not_connected" });
}
