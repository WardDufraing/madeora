// S52: the Spotify routes and token handling. The database decides what is whose
// (tests/db/rls/spotify.test.sql); these tests check the OAuth flow (state, person, scopes, refresh
// token), that the refresh token is only ever stored sealed, token refresh and rotation, and how each
// route answers.
import type { Mock } from "vitest";

import type * as ServerModule from "@/spotify/server";

import { SPOTIFY_SCOPES, SpotifyAuthorizationError } from "@/spotify/client";
import { forgetSpotifyAccess } from "@/spotify/data";
import {
  STATE_COOKIE,
  newConnectAttempt,
  openRefreshToken,
  sealConnectAttempt,
  sealRefreshToken,
  type SpotifyServer,
} from "@/spotify/server";

import { GET as callback } from "./callback/route";
import { POST as connect } from "./connect/route";
import { GET as readPlayer, POST as controlPlayer } from "./player/route";
import { DELETE as disconnect } from "./route";

const USER = "0c0a0000-0000-4000-8000-000000000001";
const OTHER_USER = "0c0a0000-0000-4000-8000-000000000002";
const KEY = Buffer.alloc(32, 7);

interface Client {
  authorizationUrl: Mock;
  exchangeCode: Mock;
  refresh: Mock;
  accountName: Mock;
  playback: Mock;
  control: Mock;
}
interface State {
  identity: { userId: string } | null;
  configured: boolean;
  cookies: Map<string, { value: string; options: Record<string, unknown> }>;
  rpc: Mock<(name: string, args?: Record<string, unknown>) => { data: unknown; error: unknown }>;
  client: Client;
}
const state = vi.hoisted((): State => ({
  identity: null,
  configured: true,
  cookies: new Map(),
  rpc: vi.fn(),
  client: {
    authorizationUrl: vi.fn(),
    exchangeCode: vi.fn(),
    refresh: vi.fn(),
    accountName: vi.fn(),
    playback: vi.fn(),
    control: vi.fn(),
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/auth/identity", () => ({
  getVerifiedIdentity: () => Promise.resolve(state.identity),
}));
vi.mock("@/auth/supabase-server", () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({
      rpc: (name: string, args?: Record<string, unknown>) => Promise.resolve(state.rpc(name, args)),
    }),
}));
vi.mock("@madeora/config/env/public", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_APP_URL: "https://madeora.example" }),
}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => {
        const entry = state.cookies.get(name);
        return entry ? { name, value: entry.value } : undefined;
      },
      set: (name: string, value: string, options: Record<string, unknown>) => {
        state.cookies.set(name, { value, options });
      },
    }),
}));
vi.mock("@/spotify/server", async (importOriginal) => {
  const actual = await importOriginal<typeof ServerModule>();
  return {
    ...actual,
    getSpotifyServer: (): SpotifyServer | null =>
      state.configured
        ? {
            client: state.client as unknown as SpotifyServer["client"],
            tokenKey: KEY,
            redirectUri: "https://madeora.example/api/v1/integrations/spotify/callback",
          }
        : null,
  };
});

const BASE = "https://madeora.example/api/v1/integrations/spotify";
const sameOrigin = { origin: "https://madeora.example", host: "madeora.example" };
const crossSite = { origin: "https://evil.example", host: "madeora.example" };

function jsonRequest(path: string, method: string, body: unknown, headers = sameOrigin): Request {
  return new Request(`${BASE}${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
function formPost(headers = sameOrigin): Request {
  return new Request(`${BASE}/connect`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
    body: "",
  });
}
function startAttempt(userId = USER) {
  const attempt = newConnectAttempt(userId, new Date());
  state.cookies.set(STATE_COOKIE, { value: sealConnectAttempt(attempt, KEY), options: {} });
  return attempt.state;
}
function back(params: Record<string, string>): Request {
  const url = new URL(`${BASE}/callback`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  return new Request(url);
}
function notice(response: Response): string | null {
  const location = response.headers.get("Location") ?? "";
  return new URL(location, "https://madeora.example").searchParams.get("spotify");
}
function answers(outcomes: Record<string, unknown>) {
  state.rpc.mockImplementation((name) =>
    name in outcomes
      ? { data: outcomes[name], error: null }
      : { data: null, error: { code: "XX000", message: "unexpected" } },
  );
}
const grant = {
  accessToken: "access-1",
  expiresIn: 3600,
  refreshToken: "refresh-1",
  scopes: [...SPOTIFY_SCOPES],
};
const playback = {
  isPlaying: true,
  title: "Song",
  byline: "Artist",
  imageUrl: null,
  deviceName: "Kitchen",
  progressMs: 0,
  durationMs: 1000,
};

beforeEach(() => {
  state.identity = { userId: USER };
  state.configured = true;
  state.cookies.clear();
  state.rpc.mockReset();
  for (const mock of Object.values<Mock>({ ...state.client })) mock.mockReset();
  state.client.authorizationUrl.mockReturnValue("https://accounts.spotify.com/authorize?x=1");
  forgetSpotifyAccess();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("connect", () => {
  it("refuses a cross-site form", async () => {
    expect((await connect(formPost(crossSite))).status).toBe(403);
    expect(state.cookies.has(STATE_COOKIE)).toBe(false);
  });

  it("sends a signed-out person to sign in", async () => {
    state.identity = null;
    const response = await connect(formPost());
    expect(response.headers.get("Location")).toContain("/sign-in");
  });

  it("says unavailable when Spotify is not configured", async () => {
    state.configured = false;
    expect(notice(await connect(formPost()))).toBe("unavailable");
  });

  it("keeps a sealed, httpOnly state cookie for the callback only, and goes to Spotify", async () => {
    const response = await connect(formPost());
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("https://accounts.spotify.com/authorize?x=1");
    const cookie = state.cookies.get(STATE_COOKIE);
    expect(cookie?.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/v1/integrations/spotify/callback",
    });
    const sentState = (state.client.authorizationUrl.mock.calls[0]?.[0] as { state: string }).state;
    expect(cookie?.value).not.toContain(sentState);
  });
});

describe("callback", () => {
  it("stores the refresh token sealed for this person and clears the cookie", async () => {
    const returned = startAttempt();
    state.client.exchangeCode.mockResolvedValue(grant);
    state.client.accountName.mockResolvedValue("Ward");
    answers({ save_spotify_connection: "connected" });
    const response = await callback(back({ state: returned, code: "code-1" }));
    expect(notice(response)).toBe("connected");
    expect(state.cookies.get(STATE_COOKIE)?.value).toBe("");
    const args = state.rpc.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(args.p_account).toBe("Ward");
    expect(args.p_scopes).toEqual([...SPOTIFY_SCOPES]);
    expect(String(args.p_token)).not.toContain("refresh-1");
    expect(openRefreshToken(String(args.p_token), KEY, USER)).toBe("refresh-1");
  });

  it("refuses a missing, foreign or mismatched state without calling Spotify", async () => {
    expect(notice(await callback(back({ state: "x".repeat(43), code: "c" })))).toBe("state");
    const otherPersons = startAttempt(OTHER_USER);
    expect(notice(await callback(back({ state: otherPersons, code: "c" })))).toBe("state");
    startAttempt();
    expect(notice(await callback(back({ state: "y".repeat(43), code: "c" })))).toBe("state");
    expect(state.client.exchangeCode).not.toHaveBeenCalled();
  });

  it("uses the cookie once", async () => {
    const returned = startAttempt();
    state.client.exchangeCode.mockRejectedValue(new Error("down"));
    await callback(back({ state: returned, code: "c" }));
    expect(notice(await callback(back({ state: returned, code: "c" })))).toBe("state");
  });

  it("treats a refusal on Spotify's screen as cancelled", async () => {
    const returned = startAttempt();
    expect(notice(await callback(back({ state: returned, error: "access_denied" })))).toBe(
      "cancelled",
    );
  });

  it("needs every scope and a refresh token", async () => {
    let returned = startAttempt();
    state.client.exchangeCode.mockResolvedValue({ ...grant, scopes: ["user-read-playback-state"] });
    expect(notice(await callback(back({ state: returned, code: "c" })))).toBe("missing_scope");
    returned = startAttempt();
    state.client.exchangeCode.mockResolvedValue({ ...grant, refreshToken: null });
    expect(notice(await callback(back({ state: returned, code: "c" })))).toBe("failed");
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("says not allowed when the database refuses a child or a display", async () => {
    const returned = startAttempt();
    state.client.exchangeCode.mockResolvedValue(grant);
    state.client.accountName.mockResolvedValue("Kid");
    state.rpc.mockReturnValue({ data: null, error: { code: "42501", message: "denied" } });
    expect(notice(await callback(back({ state: returned, code: "c" })))).toBe("not_allowed");
  });

  it("never logs tokens", async () => {
    const returned = startAttempt();
    state.client.exchangeCode.mockResolvedValue(grant);
    state.client.accountName.mockRejectedValue(new Error("refresh-1 access-1"));
    await callback(back({ state: returned, code: "c" }));
    const logged = JSON.stringify((console.error as Mock).mock.calls);
    expect(logged).not.toContain("refresh-1");
    expect(logged).not.toContain("access-1");
  });
});

describe("player", () => {
  it("needs a signed-in person", async () => {
    state.identity = null;
    expect((await readPlayer()).status).toBe(401);
  });

  it("refreshes once, caches the access token, and stores a rotated refresh token", async () => {
    const sealed = sealRefreshToken("refresh-1", KEY, USER);
    answers({ get_spotify_token: sealed, update_spotify_token: true });
    state.client.refresh.mockResolvedValue({ ...grant, refreshToken: "refresh-2" });
    state.client.playback.mockResolvedValue(playback);

    const first = await readPlayer();
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    expect(await first.json()).toEqual({ player: { status: "playing", playback } });
    expect(state.client.refresh).toHaveBeenCalledWith("refresh-1");
    const update = state.rpc.mock.calls.find(([name]) => name === "update_spotify_token")?.[1];
    expect(update?.p_previous).toBe(sealed);
    expect(update?.p_expired).toBe(false);
    expect(openRefreshToken(String(update?.p_token), KEY, USER)).toBe("refresh-2");

    // The database now holds the rotated token: the cached access token is used.
    answers({ get_spotify_token: update?.p_token, update_spotify_token: true });
    await readPlayer();
    expect(state.client.refresh).toHaveBeenCalledTimes(1);
  });

  it("never uses a cached access token after the stored connection changed elsewhere", async () => {
    answers({ get_spotify_token: sealRefreshToken("refresh-1", KEY, USER) });
    state.client.refresh.mockResolvedValue({ ...grant, refreshToken: null });
    state.client.playback.mockResolvedValue(playback);
    await readPlayer();
    // Another server instance replaced the account.
    answers({ get_spotify_token: sealRefreshToken("refresh-9", KEY, USER) });
    await readPlayer();
    expect(state.client.refresh).toHaveBeenLastCalledWith("refresh-9");
    // Another server instance disconnected.
    answers({ get_spotify_token: null, get_spotify_connection: null });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "not_connected" } });
    expect(state.client.playback).toHaveBeenCalledTimes(2);
  });

  it("marks the connection expired when Spotify refuses the grant", async () => {
    const sealed = sealRefreshToken("refresh-1", KEY, USER);
    answers({ get_spotify_token: sealed, update_spotify_token: true });
    state.client.refresh.mockRejectedValue(new SpotifyAuthorizationError());
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "expired" } });
    const update = state.rpc.mock.calls.find(([name]) => name === "update_spotify_token")?.[1];
    expect(update).toMatchObject({ p_previous: sealed, p_expired: true });
  });

  it("treats a token sealed for someone else as expired", async () => {
    answers({
      get_spotify_token: sealRefreshToken("refresh-1", KEY, OTHER_USER),
      update_spotify_token: true,
    });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "expired" } });
    expect(state.client.refresh).not.toHaveBeenCalled();
  });

  it("tells not connected, expired and not allowed apart", async () => {
    answers({ get_spotify_token: null, get_spotify_connection: null });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "not_connected" } });
    answers({
      get_spotify_token: null,
      get_spotify_connection: {
        account: "Ward",
        status: "authorization_expired",
        connectedAt: "2026-12-06T10:00:00Z",
      },
    });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "expired" } });
    state.rpc.mockReturnValue({ data: null, error: { code: "42501", message: "denied" } });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "not_allowed" } });
  });

  it("says unconfigured when Spotify is off", async () => {
    state.configured = false;
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "unconfigured" } });
  });

  it("controls playback for same-origin JSON only, with a known action", async () => {
    answers({ get_spotify_token: sealRefreshToken("refresh-1", KEY, USER) });
    state.client.refresh.mockResolvedValue({ ...grant, refreshToken: null });
    state.client.control.mockResolvedValue("ok");

    expect(
      (await controlPlayer(jsonRequest("/player", "POST", { action: "play" }, crossSite))).status,
    ).toBe(403);
    expect(
      (await controlPlayer(jsonRequest("/player", "POST", { action: "shuffle" }))).status,
    ).toBe(400);
    expect(
      (await controlPlayer(jsonRequest("/player", "POST", { action: "next", x: 1 }))).status,
    ).toBe(400);
    const ok = await controlPlayer(jsonRequest("/player", "POST", { action: "next" }));
    expect(ok.status).toBe(200);
    expect(state.client.control).toHaveBeenCalledWith("access-1", "next");

    state.client.control.mockResolvedValue("no_device");
    const noDevice = await controlPlayer(jsonRequest("/player", "POST", { action: "play" }));
    expect(noDevice.status).toBe(409);
    expect(await noDevice.json()).toEqual({ outcome: "no_device" });
  });
});

describe("disconnect", () => {
  it("removes the person's own connection and forgets the cached token", async () => {
    answers({
      get_spotify_token: sealRefreshToken("refresh-1", KEY, USER),
      disconnect_spotify: true,
    });
    state.client.refresh.mockResolvedValue({ ...grant, refreshToken: null });
    state.client.playback.mockResolvedValue(null);
    await readPlayer();

    const response = await disconnect(jsonRequest("", "DELETE", {}));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ outcome: "disconnected" });

    answers({ get_spotify_token: null, get_spotify_connection: null });
    expect(await (await readPlayer()).json()).toEqual({ player: { status: "not_connected" } });
  });

  it("refuses cross-site requests, extra fields and signed-out callers", async () => {
    expect((await disconnect(jsonRequest("", "DELETE", {}, crossSite))).status).toBe(403);
    expect((await disconnect(jsonRequest("", "DELETE", { all: true }))).status).toBe(400);
    state.identity = null;
    expect((await disconnect(jsonRequest("", "DELETE", {}))).status).toBe(401);
    expect(state.rpc).not.toHaveBeenCalled();
  });
});
