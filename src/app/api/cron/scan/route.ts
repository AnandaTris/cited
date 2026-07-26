import { Buffer } from "node:buffer";
import { timingSafeEqual } from "node:crypto";

import type { NextRequest } from "next/server";

import { isDatabaseConfigured } from "@/lib/db/client";
import { liveScanAvailable, unsupportedAssistants } from "@/lib/scan/provider";
import { listDueWorkspaces, runScan, type ScanSummary } from "@/lib/scan/runner";

/**
 * The scheduled trigger.
 *
 *   GET /api/cron/scan
 *   Authorization: Bearer <CRON_SECRET>
 *
 * Runs one live scan per entitled workspace whose plan cadence lands on today.
 * It refuses rather than degrades: with no CRON_SECRET, no database, or no
 * assistant it can actually query, it returns an error instead of writing
 * anything, because the only thing worse than a missed scan is a modelled one
 * filed as a measurement.
 *
 * Route Handlers are uncached by default and this one reads request headers,
 * so there is nothing to opt out of.
 */

export const runtime = "nodejs";
export const maxDuration = 300;

/** Leaves headroom under maxDuration to serialise and return the summary. */
const RUN_BUDGET_MS = 265_000;
/** Below this, starting another workspace only produces a truncated scan. */
const MIN_WORKSPACE_MS = 30_000;
const MAX_WORKSPACES = 250;

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return Response.json(
      { error: "unauthorized", detail: "Missing or invalid CRON_SECRET bearer token." },
      { status: 401 },
    );
  }

  if (!isDatabaseConfigured()) {
    return Response.json(
      {
        error: "database_not_configured",
        detail: "DATABASE_URL is not set. Demo mode has nothing to scan.",
      },
      { status: 503 },
    );
  }

  if (!liveScanAvailable()) {
    return Response.json(
      {
        error: "no_live_provider",
        detail: "No assistant can be queried live, so no scan was started.",
        unsupported: unsupportedAssistants(),
      },
      { status: 503 },
    );
  }

  const startedAt = Date.now();
  const deadline = startedAt + RUN_BUDGET_MS;
  // A scheduled job, not a render path: today has to come from the clock.
  const today = new Date().toISOString().slice(0, 10);

  let due;
  try {
    due = await listDueWorkspaces(today, MAX_WORKSPACES);
  } catch (error) {
    return Response.json(
      { error: "schedule_failed", detail: describe(error) },
      { status: 500 },
    );
  }

  const results: ScanSummary[] = [];
  let index = 0;
  for (; index < due.length; index++) {
    if (deadline - Date.now() < MIN_WORKSPACE_MS) break;
    try {
      results.push(
        await runScan({
          workspaceId: due[index].workspaceId,
          todayIso: today,
          budgetMs: deadline - Date.now(),
        }),
      );
    } catch (error) {
      // runScan is written not to throw; if it ever does, the remaining
      // workspaces still get their turn.
      results.push(failedSummary(due[index].workspaceId, today, describe(error)));
    }
  }

  const deferred = due.length - index;
  return Response.json({
    ok: true,
    date: today,
    due: due.length,
    scanned: results.length,
    deferred,
    /** True when the run hit its budget; the next trigger picks up the rest. */
    truncated: deferred > 0,
    completed: results.filter((r) => r.status === "complete").length,
    answers: results.reduce((sum, r) => sum + r.written, 0),
    duration_ms: Date.now() - startedAt,
    results,
  });
}

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  // Unset means nothing can authorise — an open scan endpoint spends money.
  if (!secret) return false;

  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  return safeEqual(presented, secret);
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function failedSummary(workspaceId: string, date: string, reason: string): ScanSummary {
  return {
    workspaceId,
    date,
    scanId: null,
    status: "failed",
    source: "live",
    assistants: [],
    unsupported: [],
    prompts: 0,
    attempted: 0,
    written: 0,
    failed: 0,
    truncated: false,
    errors: [reason],
    durationMs: 0,
    reason,
  };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
