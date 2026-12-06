import { z } from "zod";

/**
 * The Spotify Web API calls Madeora makes (S52): OAuth (authorization code flow with the client
 * secret, from the server only), the account's name, the playback state and four controls. Only the
 * fixed Spotify hosts below are called. Answers are validated; tokens never appear in errors.
 */
const AUTHORIZE_URL = "https://accounts.spotify.com/authorize";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_URL = "https://api.spotify.com/v1";
const TIMEOUT_MS = 5000;

/** What the widget needs: see what plays, and play, pause and skip. Nothing about playlists or the library. */
export const SPOTIFY_SCOPES = [
  "user-read-playback-state",
  "user-read-currently-playing",
  "user-modify-playback-state",
] as const;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Spotify refused the grant (`invalid_grant`): the person revoked access or the token is gone. */
export class SpotifyAuthorizationError extends Error {
  constructor() {
    super("spotify authorization refused");
    this.name = "SpotifyAuthorizationError";
  }
}

/** Any other failure: network, timeout, an unexpected status or answer. `status` 0 for no answer. */
export class SpotifyRequestError extends Error {
  constructor(readonly status: number) {
    super(`spotify request failed (${String(status)})`);
    this.name = "SpotifyRequestError";
  }
}

export interface TokenGrant {
  readonly accessToken: string;
  readonly expiresIn: number;
  /** Present on the first exchange, and when Spotify rotates it on a refresh. */
  readonly refreshToken: string | null;
  readonly scopes: readonly string[];
}

const tokenSchema = z.object({
  access_token: z.string().min(1).max(4096),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().min(1).max(4096).optional(),
  scope: z.string().max(2000).optional(),
});

const meSchema = z.object({
  id: z.string().min(1).max(200),
  display_name: z.string().max(200).nullable().optional(),
});

const imageSchema = z.object({ url: z.url(), width: z.number().nullable().optional() });

const playbackSchema = z.object({
  is_playing: z.boolean(),
  progress_ms: z.number().nullable().optional(),
  device: z
    .object({ name: z.string().max(200), type: z.string().max(50).optional() })
    .nullable()
    .optional(),
  currently_playing_type: z.string().optional(),
  item: z
    .object({
      name: z.string().max(500),
      duration_ms: z.number(),
      artists: z.array(z.object({ name: z.string().max(200) })).optional(),
      album: z
        .object({ name: z.string().max(500), images: z.array(imageSchema).optional() })
        .optional(),
      show: z.object({ name: z.string().max(500) }).optional(),
      images: z.array(imageSchema).optional(),
    })
    .nullable()
    .optional(),
});

export interface Playback {
  readonly isPlaying: boolean;
  readonly title: string;
  /** Artists, or the podcast's name for an episode. */
  readonly byline: string;
  readonly imageUrl: string | null;
  readonly deviceName: string | null;
  readonly progressMs: number;
  readonly durationMs: number;
}

export type PlayerAction = "play" | "pause" | "next" | "previous";

/** Album art only from Spotify's own image host, so a crafted answer cannot point the page elsewhere. */
function spotifyImage(images: readonly z.infer<typeof imageSchema>[] | undefined): string | null {
  const url = images?.find((image) => (image.width ?? 300) <= 320)?.url ?? images?.[0]?.url;
  if (!url) return null;
  try {
    return new URL(url).hostname === "i.scdn.co" ? url : null;
  } catch {
    return null;
  }
}

export function createSpotifyClient(config: {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly fetch?: FetchLike;
}) {
  const request: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");

  async function call(url: string, init: RequestInit): Promise<Response> {
    try {
      return await request(url, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new SpotifyRequestError(0);
    }
  }

  async function token(body: URLSearchParams): Promise<TokenGrant> {
    const response = await call(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });
    if (response.status === 400) {
      const error = z
        .object({ error: z.string() })
        .safeParse(await response.json().catch(() => null));
      if (error.success && error.data.error === "invalid_grant")
        throw new SpotifyAuthorizationError();
      throw new SpotifyRequestError(400);
    }
    if (!response.ok) throw new SpotifyRequestError(response.status);
    const parsed = tokenSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new SpotifyRequestError(response.status);
    return {
      accessToken: parsed.data.access_token,
      expiresIn: parsed.data.expires_in,
      refreshToken: parsed.data.refresh_token ?? null,
      scopes: (parsed.data.scope ?? "").split(" ").filter((scope) => scope !== ""),
    };
  }

  return {
    authorizationUrl(input: { readonly redirectUri: string; readonly state: string }): string {
      const query = new URLSearchParams({
        client_id: config.clientId,
        response_type: "code",
        redirect_uri: input.redirectUri,
        scope: SPOTIFY_SCOPES.join(" "),
        state: input.state,
        // Ask again each time, so the person sees exactly what is granted.
        show_dialog: "true",
      });
      return `${AUTHORIZE_URL}?${query.toString()}`;
    },

    exchangeCode(input: {
      readonly code: string;
      readonly redirectUri: string;
    }): Promise<TokenGrant> {
      return token(
        new URLSearchParams({
          grant_type: "authorization_code",
          code: input.code,
          redirect_uri: input.redirectUri,
        }),
      );
    },

    refresh(refreshToken: string): Promise<TokenGrant> {
      return token(
        new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
      );
    },

    /** The account's display name, or its id when it has none. */
    async accountName(accessToken: string): Promise<string> {
      const response = await call(`${API_URL}/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new SpotifyRequestError(response.status);
      const parsed = meSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new SpotifyRequestError(response.status);
      const name = (parsed.data.display_name ?? "").replace(/\s+/g, " ").trim();
      return (name === "" ? parsed.data.id : name).slice(0, 200);
    },

    /** What plays now; null when nothing is playing or no device is active. */
    async playback(accessToken: string): Promise<Playback | null> {
      const response = await call(`${API_URL}/me/player?additional_types=episode`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.status === 204) return null;
      if (response.status === 401) throw new SpotifyAuthorizationError();
      if (!response.ok) throw new SpotifyRequestError(response.status);
      const parsed = playbackSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new SpotifyRequestError(response.status);
      const { item } = parsed.data;
      if (!item) return null;
      const byline = item.artists?.map((artist) => artist.name).join(", ") ?? item.show?.name ?? "";
      return {
        isPlaying: parsed.data.is_playing,
        title: item.name,
        byline,
        imageUrl: spotifyImage(item.album?.images ?? item.images),
        deviceName: parsed.data.device?.name ?? null,
        progressMs: Math.max(0, parsed.data.progress_ms ?? 0),
        durationMs: Math.max(0, item.duration_ms),
      };
    },

    /**
     * Play, pause or skip on the active device. 'no_device' when nothing is active (404),
     * 'premium_required' when the account cannot be controlled (403).
     */
    async control(
      accessToken: string,
      action: PlayerAction,
    ): Promise<"ok" | "no_device" | "premium_required"> {
      const target =
        action === "play"
          ? { method: "PUT", path: "/me/player/play" }
          : action === "pause"
            ? { method: "PUT", path: "/me/player/pause" }
            : action === "next"
              ? { method: "POST", path: "/me/player/next" }
              : { method: "POST", path: "/me/player/previous" };
      const response = await call(`${API_URL}${target.path}`, {
        method: target.method,
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.status === 404) return "no_device";
      if (response.status === 403) return "premium_required";
      if (response.status === 401) throw new SpotifyAuthorizationError();
      if (!response.ok) throw new SpotifyRequestError(response.status);
      return "ok";
    },
  };
}

export type SpotifyClient = ReturnType<typeof createSpotifyClient>;
