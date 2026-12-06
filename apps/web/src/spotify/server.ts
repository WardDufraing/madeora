import "server-only";

import { randomBytes, timingSafeEqual } from "node:crypto";

import { getPublicEnv } from "@madeora/config/env/public";
// The sealing helper (AES-256-GCM with a purpose as associated data) lives in the Google Calendar
// package; Spotify uses it with its own key and its own purposes.
import { open, seal } from "@madeora/google-calendar";
import { z } from "zod";

import { createSpotifyClient, type SpotifyClient } from "./client";
import { spotifyConfigFromEnv } from "./config";

/**
 * The web server's side of Spotify (S52): the OAuth client, the token key, and the short-lived state
 * of one connect attempt. Server-only: the client secret and the key never reach browser code.
 */
export interface SpotifyServer {
  readonly client: SpotifyClient;
  readonly tokenKey: Buffer;
  readonly redirectUri: string;
}

export const CALLBACK_PATH = "/api/v1/integrations/spotify/callback";
export const STATE_COOKIE = "madeora-spotify-oauth";
export const settingsPath = "/settings/spotify";
/** How long a connect attempt may take. */
export const STATE_MAX_AGE_SECONDS = 600;
const STATE_PURPOSE = "madeora:spotify:oauth-state";
const refreshPurpose = (userId: string) => `madeora:spotify:refresh-token:${userId}`;

let cached: SpotifyServer | null | undefined;

/** Null when Spotify is not configured in this environment. */
export function getSpotifyServer(): SpotifyServer | null {
  if (cached !== undefined) return cached;
  const config = spotifyConfigFromEnv(process.env);
  cached = config
    ? {
        client: createSpotifyClient(config),
        tokenKey: config.tokenKey,
        redirectUri: new URL(CALLBACK_PATH, getPublicEnv().NEXT_PUBLIC_APP_URL).toString(),
      }
    : null;
  return cached;
}

/** For tests: forget the cached settings. */
export function resetSpotifyServer(): void {
  cached = undefined;
}

/** A refresh token sealed for one person: a row copied to someone else does not open. */
export function sealRefreshToken(token: string, key: Buffer, userId: string): string {
  return seal(token, key, refreshPurpose(userId));
}

/** Throws SealError for a value tampered with, sealed with another key or for another person. */
export function openRefreshToken(sealed: string, key: Buffer, userId: string): string {
  return open(sealed, key, refreshPurpose(userId));
}

const stateSchema = z.strictObject({
  state: z.string().min(43).max(64),
  userId: z.uuid(),
  expiresAt: z.int(),
});
export type ConnectAttempt = z.output<typeof stateSchema>;

export function newConnectAttempt(userId: string, now: Date): ConnectAttempt {
  return {
    state: randomBytes(32).toString("base64url"),
    userId,
    expiresAt: Math.floor(now.getTime() / 1000) + STATE_MAX_AGE_SECONDS,
  };
}

/** The cookie value: the attempt sealed with the token key, so the browser can neither read nor change it. */
export function sealConnectAttempt(attempt: ConnectAttempt, key: Buffer): string {
  const { state, userId, expiresAt } = attempt;
  return seal(JSON.stringify({ state, userId, expiresAt }), key, STATE_PURPOSE);
}

/**
 * The attempt this callback belongs to: the cookie opens, has not expired, was started by the person
 * signed in now, and its state equals the one Spotify returned. Null otherwise.
 */
export function openConnectAttempt(input: {
  readonly cookie: string | undefined;
  readonly returnedState: string | null;
  readonly userId: string;
  readonly key: Buffer;
  readonly now: Date;
}): ConnectAttempt | null {
  if (!input.cookie || !input.returnedState) return null;
  let parsed: ConnectAttempt;
  try {
    const value = stateSchema.safeParse(JSON.parse(open(input.cookie, input.key, STATE_PURPOSE)));
    if (!value.success) return null;
    parsed = value.data;
  } catch {
    return null;
  }
  if (parsed.expiresAt < Math.floor(input.now.getTime() / 1000)) return null;
  if (parsed.userId !== input.userId) return null;
  const expected = Buffer.from(parsed.state);
  const returned = Buffer.from(input.returnedState);
  if (expected.length !== returned.length || !timingSafeEqual(expected, returned)) return null;
  return parsed;
}

/** Cookie options: httpOnly, only for the callback path, secure on https, sent on Spotify's redirect back (Lax). */
export function stateCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: getPublicEnv().NEXT_PUBLIC_APP_URL.startsWith("https://"),
    sameSite: "lax" as const,
    path: CALLBACK_PATH,
    maxAge,
  };
}
