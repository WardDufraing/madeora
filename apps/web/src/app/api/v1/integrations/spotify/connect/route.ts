import { getPublicEnv } from "@madeora/config/env/public";
import { cookies } from "next/headers";

import { getVerifiedIdentity } from "@/auth/identity";
import { signInPath } from "@/auth/redirects";
import { isSameOriginRequest } from "@/auth/same-origin";
import {
  STATE_COOKIE,
  STATE_MAX_AGE_SECONDS,
  getSpotifyServer,
  newConnectAttempt,
  sealConnectAttempt,
  settingsPath,
  stateCookieOptions,
} from "@/spotify/server";

const noStore = { "Cache-Control": "no-store" };

function redirect(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location, ...noStore } });
}

/**
 * Starts connecting Spotify (S52): a same-origin form POST by a signed-in person (CSRF,
 * architecture.md §7). Creates a fresh state, keeps it sealed in an httpOnly cookie bound to this
 * person for 10 minutes, and sends the browser to Spotify's consent screen.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request.headers, getPublicEnv().NEXT_PUBLIC_APP_URL)) {
    return new Response(null, { status: 403, headers: noStore });
  }
  const identity = await getVerifiedIdentity();
  if (!identity) return redirect(signInPath(settingsPath));
  const spotify = getSpotifyServer();
  if (!spotify) return redirect(`${settingsPath}?spotify=unavailable`);
  const attempt = newConnectAttempt(identity.userId, new Date());
  (await cookies()).set(
    STATE_COOKIE,
    sealConnectAttempt(attempt, spotify.tokenKey),
    stateCookieOptions(STATE_MAX_AGE_SECONDS),
  );
  return redirect(
    spotify.client.authorizationUrl({ redirectUri: spotify.redirectUri, state: attempt.state }),
  );
}
