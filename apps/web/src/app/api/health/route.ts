import { getPublicEnv } from "@madeora/config/env/public";

// A health check must answer quickly; a database that does not reply in this time counts as down.
const DATABASE_TIMEOUT_MS = 4000;

export const dynamic = "force-dynamic";

function answer(ok: boolean): Response {
  // Only up or down: no versions, hostnames, error text or timings that help an attacker.
  return Response.json(
    { status: ok ? "ok" : "unavailable" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Uptime check for external monitors (docs/release-readiness.md, monitoring plan). Public and
 * anonymous: it reads no household data. It asks the Supabase API with the public key, which also
 * counts as activity and so keeps a free-plan project from pausing for idleness.
 */
export async function GET(): Promise<Response> {
  const env = getPublicEnv();
  try {
    const response = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(DATABASE_TIMEOUT_MS),
    });
    return answer(response.ok);
  } catch {
    return answer(false);
  }
}

export const HEAD = GET;
