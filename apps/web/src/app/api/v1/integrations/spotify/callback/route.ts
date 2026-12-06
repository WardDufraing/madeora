import { cookies } from "next/headers";

import { getVerifiedIdentity } from "@/auth/identity";
import { createSupabaseServerClient } from "@/auth/supabase-server";
import { SPOTIFY_SCOPES, SpotifyAuthorizationError } from "@/spotify/client";
import { forgetSpotifyAccess, logSpotify } from "@/spotify/data";
import { connectNotice, type ConnectNotice } from "@/spotify/notices";
import {
  STATE_COOKIE,
  getSpotifyServer,
  openConnectAttempt,
  sealRefreshToken,
  settingsPath,
  stateCookieOptions,
} from "@/spotify/server";

function back(notice: ConnectNotice): Response {
  // A relative address keeps the browser on the origin it used.
  return new Response(null, {
    status: 303,
    headers: { Location: `${settingsPath}?spotify=${notice}`, "Cache-Control": "no-store" },
  });
}

/**
 * Spotify's answer to a connect attempt (S52). Accepted only for the attempt this browser started
 * (the sealed state cookie), by the same signed-in person, within 10 minutes; the cookie is used
 * once. Every scope the widget needs must have been granted. The refresh token is sealed (AES-256-GCM,
 * bound to the person) and stored with the person's own session; it never reaches the browser or a log.
 * Spotify has no revoke endpoint: a refused attempt simply stores nothing.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const sealed = cookieStore.get(STATE_COOKIE)?.value;
  // One use only, whatever happens next.
  cookieStore.set(STATE_COOKIE, "", stateCookieOptions(0));

  const spotify = getSpotifyServer();
  if (!spotify) return back("unavailable");
  const identity = await getVerifiedIdentity();
  if (!identity) return back("state");
  const attempt = openConnectAttempt({
    cookie: sealed,
    returnedState: url.searchParams.get("state"),
    userId: identity.userId,
    key: spotify.tokenKey,
    now: new Date(),
  });
  if (!attempt) return back("state");
  if (url.searchParams.get("error")) return back("cancelled");
  const code = url.searchParams.get("code");
  if (!code || code.length > 2048) return back("failed");

  let grant;
  try {
    grant = await spotify.client.exchangeCode({ code, redirectUri: spotify.redirectUri });
  } catch (error) {
    logSpotify(
      "spotify.exchange_failed",
      error instanceof SpotifyAuthorizationError ? "invalid_grant" : "error",
    );
    return back("failed");
  }
  if (!SPOTIFY_SCOPES.every((scope) => grant.scopes.includes(scope))) return back("missing_scope");
  if (!grant.refreshToken) return back("failed");

  let account: string;
  try {
    account = await spotify.client.accountName(grant.accessToken);
  } catch {
    logSpotify("spotify.account_failed");
    return back("failed");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("save_spotify_connection", {
    p_account: account,
    p_token: sealRefreshToken(grant.refreshToken, spotify.tokenKey, identity.userId),
    p_scopes: grant.scopes.filter((scope) => /^[a-z0-9:._-]{1,100}$/.test(scope)).slice(0, 10),
  });
  if (error) {
    // 42501: a child account or a Household Display (only adults connect Spotify).
    logSpotify("spotify.save_failed", error.code);
    return back(error.code === "42501" ? "not_allowed" : "failed");
  }
  const notice = connectNotice(data);
  if (notice !== "connected" && notice !== "reconnected" && notice !== "replaced") {
    logSpotify("spotify.save_failed", "unexpected_outcome");
    return back("failed");
  }
  forgetSpotifyAccess(identity.userId);
  return back(notice);
}
