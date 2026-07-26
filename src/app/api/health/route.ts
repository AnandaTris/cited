import type { NextRequest } from "next/server";

import { isBillingConfigured } from "@/lib/billing/stripe";
import { healthcheck, isDatabaseConfigured } from "@/lib/db/client";
import { scanMode } from "@/lib/engine";
import { checkMemoryRateLimit, clientAddress, rateLimitHeaders } from "@/lib/rate-limit";

/**
 * GET /api/health — unauthenticated liveness probe.
 *
 * Booleans only. `healthcheck()` returns a driver error string on failure and
 * that string can contain the connection target, so it never leaves this file.
 *
 * Rate limited in-process rather than through the database: an endpoint whose
 * job is to run `SELECT 1` must not be usable to run it a thousand times a
 * second, and the limiter itself must not add load to the thing it is checking.
 */

const HEALTH_RATE_LIMIT = { limit: 60, windowSeconds: 60 };

export async function GET(request: NextRequest) {
  const limit = checkMemoryRateLimit(`health:${clientAddress(request)}`, HEALTH_RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited", code: "too_many_requests", detail: "Slow down." },
      { status: 429, headers: { ...rateLimitHeaders(limit), "Cache-Control": "no-store" } },
    );
  }

  const configured = isDatabaseConfigured();
  const database = configured ? (await healthcheck()).ok : false;

  // Asked of the same helpers the real code paths use, so this can't drift.
  // Presence of a credential, never its value.
  const billing = isBillingConfigured();
  const scanner = scanMode().kind === "live";

  // Demo mode has no database by design, so a missing one is only a failure
  // when the deployment asked for one.
  const ok = configured ? database : true;

  return Response.json(
    { ok, database, billing, scanner, mode: configured ? "live" : "demo" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
