import { z } from "zod";

import { checkJsonMutation, readJsonBody } from "@/api/json-request";
import { getVerifiedIdentity } from "@/auth/identity";
import { controlPlayer, readPlayerState } from "@/spotify/data";

const BODY_BYTES = 256;
const actionSchema = z.strictObject({ action: z.enum(["play", "pause", "next", "previous"]) });

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** What plays now on the signed-in person's own Spotify (S52). Never cached: it is personal. */
export async function GET(): Promise<Response> {
  const identity = await getVerifiedIdentity();
  if (!identity) return json(401, { error: "unauthenticated" });
  return json(200, { player: await readPlayerState(identity.userId) });
}

/** Play, pause or skip on the person's own active Spotify device: same-origin JSON (CSRF). */
export async function POST(request: Request): Promise<Response> {
  const refused = checkJsonMutation(request, BODY_BYTES);
  if (refused) return json(refused.status, { error: refused.error });
  const identity = await getVerifiedIdentity();
  if (!identity) return json(401, { error: "unauthenticated" });
  const body = await readJsonBody(request, BODY_BYTES);
  if (!body.ok) return json(body.status, { error: body.error });
  const parsed = actionSchema.safeParse(body.body);
  if (!parsed.success) return json(400, { error: "invalid" });
  const outcome = await controlPlayer(identity.userId, parsed.data.action);
  const status =
    outcome === "ok"
      ? 200
      : outcome === "failed"
        ? 502
        : outcome === "unconfigured"
          ? 503
          : outcome === "not_allowed"
            ? 403
            : 409;
  return json(status, { outcome });
}
