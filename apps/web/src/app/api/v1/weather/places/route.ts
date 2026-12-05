import { getLocale } from "next-intl/server";
import { z } from "zod";

import { getVerifiedIdentity } from "@/auth/identity";
import { searchPlaces } from "@/weather/data";

const querySchema = z.object({ q: z.string().trim().min(2).max(60) });

// Best-effort per-person limit (kept per server instance): one account cannot use up the shared
// Open-Meteo allowance for everyone. Typing a place name takes a handful of searches.
const SEARCHES_PER_MINUTE = 12;
const WINDOW_MS = 60_000;
const recent = new Map<string, number[]>();

function tooMany(userId: string, now: number): boolean {
  const times = (recent.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= SEARCHES_PER_MINUTE) {
    recent.set(userId, times);
    return true;
  }
  times.push(now);
  recent.set(userId, times);
  if (recent.size > 5000) {
    for (const [key, value] of recent) {
      if (value.every((time) => now - time >= WINDOW_MS)) recent.delete(key);
    }
  }
  return false;
}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Places matching a name, for choosing a weather widget's location. Signed-in people only, so the
 * route is not an open proxy to the geocoding service; the name is the only thing sent on.
 */
export async function GET(request: Request): Promise<Response> {
  const identity = await getVerifiedIdentity();
  if (!identity) return json(401, { error: "unauthenticated" });
  if (tooMany(identity.userId, Date.now())) {
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "30" } },
    );
  }
  const parsed = querySchema.safeParse({ q: new URL(request.url).searchParams.get("q") ?? "" });
  if (!parsed.success) return json(400, { error: "invalid_query" });
  const places = await searchPlaces(parsed.data.q, await getLocale());
  return json(200, { places });
}
