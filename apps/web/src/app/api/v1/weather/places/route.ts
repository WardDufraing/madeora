import { getLocale } from "next-intl/server";
import { z } from "zod";

import { getVerifiedIdentity } from "@/auth/identity";
import { searchPlaces } from "@/weather/data";

const querySchema = z.object({ q: z.string().trim().min(2).max(60) });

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
  const parsed = querySchema.safeParse({ q: new URL(request.url).searchParams.get("q") ?? "" });
  if (!parsed.success) return json(400, { error: "invalid_query" });
  const places = await searchPlaces(parsed.data.q, await getLocale());
  return json(200, { places });
}
