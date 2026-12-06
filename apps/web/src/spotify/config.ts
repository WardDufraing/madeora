import { parseEnv, type EnvSource } from "@madeora/config/env";
import { z } from "zod";

/**
 * Spotify settings (S52, docs/spotify-setup.md): the app's client id and secret from the Spotify
 * developer dashboard, and the key that encrypts stored refresh tokens. All three set: on. None
 * set: off (the widget and Settings say Spotify is not available here). Anything in between is
 * refused. Validation names a variable, never its value. Server-only.
 */
const VARIABLES = ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "SPOTIFY_TOKEN_KEY"] as const;

export const spotifyEnvSchema = z
  .object({
    /** The app's client id: 32 hexadecimal characters. Not secret, but server-only here. */
    SPOTIFY_CLIENT_ID: z
      .string()
      .regex(/^[0-9a-f]{32}$/)
      .optional(),
    /** Secret: the app's client secret, 32 hexadecimal characters. */
    SPOTIFY_CLIENT_SECRET: z
      .string()
      .regex(/^[0-9a-f]{32}$/)
      .optional(),
    /** Secret: 32 random bytes, base64 (`openssl rand -base64 32`). Encrypts the refresh tokens. */
    SPOTIFY_TOKEN_KEY: z
      .string()
      .regex(/^[A-Za-z0-9+/]{43}=$/)
      .refine((value) => Buffer.from(value, "base64").length === 32)
      .optional(),
  })
  .superRefine((env, context) => {
    const set = VARIABLES.filter((name) => env[name] !== undefined);
    if (set.length === 0 || set.length === VARIABLES.length) return;
    for (const name of VARIABLES) {
      if (env[name] === undefined) {
        context.addIssue({ code: "custom", path: [name], message: `${name} is required` });
      }
    }
  });

export interface SpotifyConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  /** The 32-byte AES-256-GCM key. */
  readonly tokenKey: Buffer;
}

/** Null when Spotify is off. Throws EnvValidationError naming bad variables, never their values. */
export function spotifyConfigFromEnv(source: EnvSource): SpotifyConfig | null {
  const env = parseEnv(spotifyEnvSchema, {
    SPOTIFY_CLIENT_ID: source.SPOTIFY_CLIENT_ID || undefined,
    SPOTIFY_CLIENT_SECRET: source.SPOTIFY_CLIENT_SECRET || undefined,
    SPOTIFY_TOKEN_KEY: source.SPOTIFY_TOKEN_KEY || undefined,
  });
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET || !env.SPOTIFY_TOKEN_KEY) return null;
  return {
    clientId: env.SPOTIFY_CLIENT_ID,
    clientSecret: env.SPOTIFY_CLIENT_SECRET,
    tokenKey: Buffer.from(env.SPOTIFY_TOKEN_KEY, "base64"),
  };
}
