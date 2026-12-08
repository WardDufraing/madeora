import "server-only";

import { z } from "zod";

import { nullableArg } from "@/api/rpc-args";
import { createSupabaseServerClient } from "@/auth/supabase-server";

import {
  SpotifyAuthorizationError,
  type Playback,
  type PlayerAction,
  type SpotifyClient,
} from "./client";
import { getSpotifyServer, openRefreshToken, sealRefreshToken } from "./server";

/** Privacy-safe log line: an event name and a short code, never tokens, names or track titles. */
export function logSpotify(event: string, code?: string): void {
  console.error(JSON.stringify({ event, code: code ?? null }));
}

const connectionSchema = z.object({
  account: z.string(),
  status: z.enum(["connected", "authorization_expired"]),
  connectedAt: z.string(),
});
export type SpotifyConnection = z.output<typeof connectionSchema>;

export type ConnectionRead =
  | { readonly status: "ok"; readonly value: SpotifyConnection | null }
  | { readonly status: "unavailable" };

/** The person's connection (without its token), or null when they have none. */
export async function readSpotifyConnection(): Promise<ConnectionRead> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_spotify_connection");
  if (error) {
    logSpotify("spotify.connection_failed", error.code);
    return { status: "unavailable" };
  }
  if (data === null) return { status: "ok", value: null };
  const parsed = connectionSchema.safeParse(data);
  if (!parsed.success) {
    logSpotify("spotify.connection_failed", "shape");
    return { status: "unavailable" };
  }
  return { status: "ok", value: parsed.data };
}

// Access tokens live about an hour. Kept in this server instance's memory only (never stored, never
// sent to the browser), per person, so a dashboard refresh does not ask Spotify for a new one each time.
const EARLY_SECONDS = 60;
const MAX_CACHED = 2000;
// Each entry is tied to the sealed refresh token it came from, and the stored token is read on every
// use: after a disconnect, an account change or an expiry on any server instance, the entry no longer
// matches and is never used again.
const accessTokens = new Map<
  string,
  { readonly sealed: string; readonly token: string; readonly until: number }
>();

/** For tests and sign-out paths: forget a person's cached access token (all when no id). */
export function forgetSpotifyAccess(userId?: string): void {
  if (userId === undefined) accessTokens.clear();
  else accessTokens.delete(userId);
}

export type AccessResult =
  | { readonly status: "ok"; readonly token: string; readonly client: SpotifyClient }
  | { readonly status: "unconfigured" | "not_allowed" | "not_connected" | "expired" | "failed" };

/**
 * A usable access token for the signed-in person (their own session; the database answers only
 * their own sealed refresh token). Refreshes when needed, stores a rotated refresh token, and marks
 * the connection expired when Spotify refuses the grant.
 */
export async function spotifyAccess(userId: string, now = Date.now()): Promise<AccessResult> {
  const spotify = getSpotifyServer();
  if (!spotify) return { status: "unconfigured" };
  const supabase = await createSupabaseServerClient();
  const stored = await supabase.rpc("get_spotify_token");
  if (stored.error) {
    // Children and wall displays are refused by the database (42501): Spotify is for adults only.
    if (stored.error.code === "42501") return { status: "not_allowed" };
    logSpotify("spotify.token_read_failed", stored.error.code);
    return { status: "failed" };
  }
  if (typeof stored.data !== "string" || stored.data === "") {
    const connection = await readSpotifyConnection();
    return connection.status === "ok" && connection.value?.status === "authorization_expired"
      ? { status: "expired" }
      : { status: "not_connected" };
  }
  const sealed = stored.data;
  const cachedToken = accessTokens.get(userId);
  if (cachedToken && cachedToken.sealed === sealed && cachedToken.until > now) {
    return { status: "ok", token: cachedToken.token, client: spotify.client };
  }
  let refreshToken: string;
  try {
    refreshToken = openRefreshToken(sealed, spotify.tokenKey, userId);
  } catch {
    // Sealed with another key (the key changed) or for someone else: only a reconnect helps.
    logSpotify("spotify.token_unreadable");
    await markExpired(sealed);
    return { status: "expired" };
  }
  try {
    const grant = await spotify.client.refresh(refreshToken);
    let current = sealed;
    if (grant.refreshToken && grant.refreshToken !== refreshToken) {
      const next = sealRefreshToken(grant.refreshToken, spotify.tokenKey, userId);
      const rotated = await supabase.rpc("update_spotify_token", {
        p_previous: sealed,
        p_token: next,
        p_expired: false,
      });
      if (rotated.error) logSpotify("spotify.token_rotate_failed", rotated.error.code);
      else if (rotated.data) current = next;
    }
    if (accessTokens.size >= MAX_CACHED) accessTokens.clear();
    accessTokens.set(userId, {
      sealed: current,
      token: grant.accessToken,
      until: now + Math.max(0, grant.expiresIn - EARLY_SECONDS) * 1000,
    });
    return { status: "ok", token: grant.accessToken, client: spotify.client };
  } catch (error) {
    if (error instanceof SpotifyAuthorizationError) {
      await markExpired(sealed);
      return { status: "expired" };
    }
    logSpotify("spotify.refresh_failed", error instanceof Error ? error.name : "error");
    return { status: "failed" };
  }

  async function markExpired(previous: string): Promise<void> {
    forgetSpotifyAccess(userId);
    const result = await supabase.rpc("update_spotify_token", {
      p_previous: previous,
      p_token: nullableArg(null),
      p_expired: true,
    });
    if (result.error) logSpotify("spotify.mark_expired_failed", result.error.code);
  }
}

export type PlayerState =
  | { readonly status: "playing" | "paused"; readonly playback: Playback }
  | {
      readonly status:
        "idle" | "unconfigured" | "not_allowed" | "not_connected" | "expired" | "failed";
    };

/** What plays now for the signed-in person, or why nothing can be shown. */
export async function readPlayerState(userId: string): Promise<PlayerState> {
  const access = await spotifyAccess(userId);
  if (access.status !== "ok") return { status: access.status };
  try {
    const playback = await access.client.playback(access.token);
    if (!playback) return { status: "idle" };
    return { status: playback.isPlaying ? "playing" : "paused", playback };
  } catch (error) {
    if (error instanceof SpotifyAuthorizationError) {
      // An access token Spotify no longer accepts: drop it; the next read refreshes.
      forgetSpotifyAccess(userId);
    }
    logSpotify("spotify.playback_failed", error instanceof Error ? error.name : "error");
    return { status: "failed" };
  }
}

export type ControlOutcome =
  | "ok"
  | "no_device"
  | "premium_required"
  | "unconfigured"
  | "not_allowed"
  | "not_connected"
  | "expired"
  | "failed";

/** Play, pause or skip for the signed-in person. */
export async function controlPlayer(userId: string, action: PlayerAction): Promise<ControlOutcome> {
  const access = await spotifyAccess(userId);
  if (access.status !== "ok") return access.status;
  try {
    return await access.client.control(access.token, action);
  } catch (error) {
    if (error instanceof SpotifyAuthorizationError) forgetSpotifyAccess(userId);
    logSpotify("spotify.control_failed", error instanceof Error ? error.name : "error");
    return "failed";
  }
}
