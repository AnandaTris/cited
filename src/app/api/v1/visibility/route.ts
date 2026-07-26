import type { NextRequest } from "next/server";

import {
  apiErrorResponse,
  authenticateApiRequest,
  rateLimitBucket,
  resolveWorkspaceForPrincipal,
} from "@/lib/api-auth";
import {
  coverageWarning,
  missingAssistants,
  unmeasuredReason,
  type Coverage,
} from "@/lib/coverage";
import {
  latestCoverage,
  loadWorkspaceBundleOrNull,
  type BundleSource,
  type LoadedBundle,
} from "@/lib/data";
import { checkRateLimit, DEFAULT_API_RATE_LIMIT, rateLimitHeaders } from "@/lib/rate-limit";
import {
  averageRank,
  citationRate,
  presenceRate,
  promptRollups,
  recommendations,
  shareOfVoice,
  topSources,
  trend,
  visibilityScore,
} from "@/lib/scoring";

/**
 * The Agency-tier API. Returns the same numbers the dashboard renders, so a
 * customer can drop them straight into a client report.
 *
 *   GET /api/v1/visibility?workspace=<id>&window=<days>
 *   Authorization: Bearer <organization API key>
 *
 * The key identifies an organization; `?workspace=` must name one of that
 * organization's workspaces. Every response carries `data_source`, because a
 * consumer must always be able to tell a measurement from a model.
 */

interface DataSource {
  kind: "live" | "modelled";
  source: BundleSource;
  /** True only when these numbers came from real assistant queries. */
  measured: boolean;
  reason: string;
}

interface AssistantSummary {
  id: string;
  label: string;
  weight: number;
}

/**
 * `data_source` answers "was this measured?". This answers "how much of the
 * market was?" — the other half of the same question, and the one a consumer
 * dropping `visibility_score` into a client report most needs. `fraction` is
 * the summed weight of the assistants actually present over the weight of all
 * six, so a Claude-only scan reports 0.08 rather than looking cross-engine.
 */
interface CoverageBlock {
  assistants: AssistantSummary[];
  weight: number;
  fraction: number;
  complete: boolean;
  label: string;
  missing: (AssistantSummary & { reason: string })[];
  /** Non-null when coverage is thin enough that the score must not stand alone. */
  warning: string | null;
}

export async function GET(request: NextRequest) {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return apiErrorResponse(auth.failure);

  const limit = await checkRateLimit(rateLimitBucket(auth.principal, request));
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) {
    return apiErrorResponse(
      {
        status: 429,
        error: "rate_limited",
        code: "too_many_requests",
        detail: `Rate limit of ${limit.limit} requests per ${DEFAULT_API_RATE_LIMIT.windowSeconds}s exceeded. Retry in ${limit.retryAfterSeconds}s.`,
      },
      headers,
    );
  }

  const params = request.nextUrl.searchParams;
  const resolved = await resolveWorkspaceForPrincipal(auth.principal, params.get("workspace"));
  if (!resolved.ok) return apiErrorResponse(resolved.failure, headers);

  // OrNull rather than the falling-back loader: an API that quietly answers
  // with the demo brand's numbers is worse than a 404.
  const bundle = await loadWorkspaceBundleOrNull(resolved.workspaceId);
  if (!bundle) {
    return apiErrorResponse(
      {
        status: 404,
        error: "not_found",
        code: "workspace_unavailable",
        detail: "That workspace could not be read.",
      },
      headers,
    );
  }

  const requested = Number(params.get("window") ?? "30");
  const windowDays = clampWindow(requested, bundle.days.length);

  // A workspace whose first scan has not run yet has no days. That is an empty
  // report, not an error.
  const days = bundle.days.slice(-windowDays);
  const latest = days.at(-1)?.results ?? [];
  const first = days.at(0)?.results ?? [];
  const promptById = new Map(bundle.prompts.map((p) => [p.id, p]));
  const score = visibilityScore(latest);

  return Response.json(
    {
      workspace: {
        id: bundle.workspace.id,
        name: bundle.workspace.name,
        brand: bundle.workspace.brand,
        domain: bundle.workspace.domain,
        category: bundle.workspace.category,
        plan: bundle.workspace.plan,
      },
      window: {
        days: days.length,
        from: days.at(0)?.date ?? null,
        to: days.at(-1)?.date ?? null,
      },
      // Never let a consumer mistake modelled data for a measurement.
      data_source: describeSource(bundle),
      // …nor a one-surface score for a cross-engine one.
      coverage: describeCoverage(latestCoverage(days)),
      authenticated: auth.principal.kind === "organization",
      summary: {
        visibility_score: score,
        visibility_score_delta: round1(score - visibilityScore(first)),
        presence_rate: presenceRate(latest),
        citation_rate: citationRate(latest),
        average_rank: averageRank(latest),
        answers_sampled: latest.length,
      },
      trend: trend(days),
      share_of_voice: shareOfVoice(latest, bundle.workspace.brand, bundle.competitors),
      top_sources: topSources(latest),
      prompts: promptRollups(days).map((r) => ({
        ...r,
        text: promptById.get(r.promptId)?.text ?? null,
        intent: promptById.get(r.promptId)?.intent ?? null,
      })),
      recommendations: recommendations(
        days,
        bundle.prompts.map((p) => ({ id: p.id, text: p.text, intent: p.intent })),
        bundle.workspace.brand,
      ),
    },
    { headers },
  );
}

/**
 * `bundle.mode` describes what the *next* scan would be, which is not the same
 * question. Only a bundle whose scans are recorded as live may claim to have
 * been measured.
 */
function describeSource(bundle: LoadedBundle): DataSource {
  if (bundle.source === "live") {
    return { kind: "live", source: "live", measured: true, reason: bundle.mode.reason };
  }
  if (bundle.source === "demo") {
    return {
      kind: "modelled",
      source: "demo",
      measured: false,
      reason:
        "Demo workspace. Every number here is simulated from a deterministic model — none of it is a measurement.",
    };
  }
  return {
    kind: "modelled",
    source: "modelled",
    measured: false,
    reason: bundle.days.length
      ? bundle.mode.reason
      : "No scans have been recorded for this workspace yet, so nothing here has been measured.",
  };
}

/** `accent` is a UI concern; the API carries only what a report needs. */
function describeCoverage(coverage: Coverage): CoverageBlock {
  return {
    assistants: coverage.assistants.map(summarise),
    weight: coverage.weight,
    fraction: coverage.fraction,
    complete: coverage.complete,
    label: coverage.label,
    missing: missingAssistants(coverage).map((a) => ({
      ...summarise(a),
      reason: unmeasuredReason(a),
    })),
    warning: coverageWarning(coverage),
  };
}

function summarise(a: { id: string; label: string; weight: number }): AssistantSummary {
  return { id: a.id, label: a.label, weight: a.weight };
}

function clampWindow(requested: number, available: number): number {
  if (available === 0) return 0;
  if (!Number.isFinite(requested)) return Math.min(30, available);
  return Math.min(Math.max(Math.trunc(requested), 1), available);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
