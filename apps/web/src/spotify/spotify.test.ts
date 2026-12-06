// S52: Spotify settings, the Web API client (with a fake fetch), and one connect attempt's sealed state.
import {
  SPOTIFY_SCOPES,
  SpotifyAuthorizationError,
  SpotifyRequestError,
  createSpotifyClient,
  type FetchLike,
} from "./client";
import { spotifyConfigFromEnv } from "./config";
import { connectNotice } from "./notices";
import {
  STATE_MAX_AGE_SECONDS,
  newConnectAttempt,
  openConnectAttempt,
  openRefreshToken,
  sealConnectAttempt,
  sealRefreshToken,
} from "./server";

vi.mock("server-only", () => ({}));

const USER = "0c0a0000-0000-4000-8000-000000000001";
const OTHER = "0c0a0000-0000-4000-8000-000000000002";
const KEY = Buffer.alloc(32, 1);
const CLIENT_ID = "a".repeat(32);
const CLIENT_SECRET = "b".repeat(32);
const now = new Date("2026-12-06T10:00:00Z");

describe("spotifyConfigFromEnv", () => {
  const valid = {
    SPOTIFY_CLIENT_ID: CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: CLIENT_SECRET,
    SPOTIFY_TOKEN_KEY: KEY.toString("base64"),
  };

  it("is off when nothing (or only empty values) is set", () => {
    expect(spotifyConfigFromEnv({})).toBeNull();
    expect(
      spotifyConfigFromEnv({
        SPOTIFY_CLIENT_ID: "",
        SPOTIFY_CLIENT_SECRET: "",
        SPOTIFY_TOKEN_KEY: "",
      }),
    ).toBeNull();
  });

  it("reads all three", () => {
    const config = spotifyConfigFromEnv(valid);
    expect(config?.clientId).toBe(CLIENT_ID);
    expect(config?.tokenKey.equals(KEY)).toBe(true);
  });

  it("refuses a partial or malformed set, naming variables but never values", () => {
    expect(() => spotifyConfigFromEnv({ SPOTIFY_CLIENT_ID: CLIENT_ID })).toThrow();
    let message = "";
    try {
      spotifyConfigFromEnv({ ...valid, SPOTIFY_TOKEN_KEY: "c2hvcnQ=" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("SPOTIFY_TOKEN_KEY");
    expect(message).not.toContain("c2hvcnQ=");
    expect(() => spotifyConfigFromEnv({ ...valid, SPOTIFY_CLIENT_ID: "not-hex" })).toThrow();
  });
});

describe("connectNotice", () => {
  it("accepts only known notices", () => {
    expect(connectNotice("connected")).toBe("connected");
    expect(connectNotice("<script>")).toBeNull();
    expect(connectNotice(undefined)).toBeNull();
  });
});

function fakeFetch(...answers: Response[]) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetch: FetchLike = (url, init) => {
    calls.push({ url, init });
    const answer = answers.shift();
    return answer ? Promise.resolve(answer) : Promise.reject(new Error("offline"));
  };
  return { fetch, calls };
}
const json = (body: unknown, status = 200) => Response.json(body, { status });

describe("Spotify client", () => {
  it("builds the consent address with the three scopes and the state", () => {
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    const url = new URL(
      client.authorizationUrl({ redirectUri: "https://madeora.example/cb", state: "s" }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.spotify.com/authorize");
    expect(url.searchParams.get("scope")).toBe(SPOTIFY_SCOPES.join(" "));
    expect(url.searchParams.get("state")).toBe("s");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("client_id")).toBe(CLIENT_ID);
  });

  it("exchanges a code with the client secret as Basic auth", async () => {
    const { fetch, calls } = fakeFetch(
      json({
        access_token: "at",
        expires_in: 3600,
        refresh_token: "rt",
        scope: SPOTIFY_SCOPES.join(" "),
      }),
    );
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, fetch });
    const grant = await client.exchangeCode({
      code: "c",
      redirectUri: "https://madeora.example/cb",
    });
    expect(grant).toEqual({
      accessToken: "at",
      expiresIn: 3600,
      refreshToken: "rt",
      scopes: [...SPOTIFY_SCOPES],
    });
    const headers = new Headers(calls[0]?.init?.headers);
    expect(headers.get("Authorization")).toBe(
      `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`,
    );
    expect(calls[0]?.init?.body).toContain("grant_type=authorization_code");
  });

  it("reports a refused grant apart from other failures", async () => {
    const { fetch } = fakeFetch(
      json({ error: "invalid_grant" }, 400),
      json({ error: "invalid_request" }, 400),
      json({}, 500),
    );
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, fetch });
    await expect(client.refresh("old")).rejects.toBeInstanceOf(SpotifyAuthorizationError);
    await expect(client.refresh("old")).rejects.toBeInstanceOf(SpotifyRequestError);
    await expect(client.refresh("old")).rejects.toBeInstanceOf(SpotifyRequestError);
    // No answer at all.
    await expect(client.refresh("old")).rejects.toMatchObject({ status: 0 });
  });

  it("names the account by display name, or by id when it has none", async () => {
    const { fetch } = fakeFetch(
      json({ id: "ward", display_name: "  Ward \n D " }),
      json({ id: "ward", display_name: null }),
    );
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, fetch });
    expect(await client.accountName("at")).toBe("Ward D");
    expect(await client.accountName("at")).toBe("ward");
  });

  it("reads playback, with cover art only from Spotify's image host", async () => {
    const track = (imageUrl: string) => ({
      is_playing: true,
      progress_ms: 1000,
      device: { name: "Kitchen" },
      item: {
        name: "Song",
        duration_ms: 200000,
        artists: [{ name: "A" }, { name: "B" }],
        album: { name: "Album", images: [{ url: imageUrl, width: 300 }] },
      },
    });
    const { fetch } = fakeFetch(
      json(track("https://i.scdn.co/image/abc")),
      json(track("https://evil.example/pixel.png")),
      new Response(null, { status: 204 }),
      new Response(null, { status: 401 }),
    );
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, fetch });
    expect(await client.playback("at")).toEqual({
      isPlaying: true,
      title: "Song",
      byline: "A, B",
      imageUrl: "https://i.scdn.co/image/abc",
      deviceName: "Kitchen",
      progressMs: 1000,
      durationMs: 200000,
    });
    expect((await client.playback("at"))?.imageUrl).toBeNull();
    expect(await client.playback("at")).toBeNull();
    await expect(client.playback("at")).rejects.toBeInstanceOf(SpotifyAuthorizationError);
  });

  it("controls playback and explains no device and no Premium", async () => {
    const { fetch, calls } = fakeFetch(
      new Response(null, { status: 204 }),
      new Response(null, { status: 404 }),
      new Response(null, { status: 403 }),
      new Response(null, { status: 500 }),
    );
    const client = createSpotifyClient({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, fetch });
    expect(await client.control("at", "next")).toBe("ok");
    expect(calls[0]?.url).toBe("https://api.spotify.com/v1/me/player/next");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(await client.control("at", "play")).toBe("no_device");
    expect(calls[1]?.init?.method).toBe("PUT");
    expect(await client.control("at", "pause")).toBe("premium_required");
    await expect(client.control("at", "previous")).rejects.toBeInstanceOf(SpotifyRequestError);
  });
});

describe("sealed values", () => {
  it("refresh tokens open only for the person they were sealed for", () => {
    const sealed = sealRefreshToken("rt", KEY, USER);
    expect(sealed).not.toContain("rt");
    expect(openRefreshToken(sealed, KEY, USER)).toBe("rt");
    expect(() => openRefreshToken(sealed, KEY, OTHER)).toThrow();
    expect(() => openRefreshToken(sealed, Buffer.alloc(32, 2), USER)).toThrow();
  });

  it("connect attempts open for the same person and state within ten minutes", () => {
    const attempt = newConnectAttempt(USER, now);
    const cookie = sealConnectAttempt(attempt, KEY);
    const open = (extra: Partial<Parameters<typeof openConnectAttempt>[0]> = {}) =>
      openConnectAttempt({
        cookie,
        returnedState: attempt.state,
        userId: USER,
        key: KEY,
        now,
        ...extra,
      });
    expect(open()?.state).toBe(attempt.state);
    const later = new Date(now.getTime() + STATE_MAX_AGE_SECONDS * 1000);
    expect(open({ now: later })).not.toBeNull();
    expect(open({ now: new Date(later.getTime() + 1000) })).toBeNull();
    expect(open({ userId: OTHER })).toBeNull();
    expect(open({ returnedState: `${attempt.state.slice(0, -1)}x` })).toBeNull();
    expect(open({ returnedState: null })).toBeNull();
    expect(open({ cookie: undefined })).toBeNull();
    expect(open({ cookie: `${cookie}x` })).toBeNull();
    expect(open({ key: Buffer.alloc(32, 2) })).toBeNull();
  });
});
