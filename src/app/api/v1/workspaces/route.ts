import type { NextRequest } from "next/server";

import {
  apiErrorResponse,
  authenticateApiRequest,
  listPrincipalWorkspaces,
  rateLimitBucket,
} from "@/lib/api-auth";
import { checkRateLimit, DEFAULT_API_RATE_LIMIT, rateLimitHeaders } from "@/lib/rate-limit";
import { DEMO_WORKSPACE_ID } from "@/lib/workspace";

/**
 * GET /api/v1/workspaces — every workspace the presented key can read.
 *
 * The ids returned here are the only values /api/v1/visibility will accept for
 * `?workspace=`. In demo mode the list is the single modelled workspace, and
 * `demo: true` says so at the top level.
 */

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

  const principal = auth.principal;
  const workspaces = await listPrincipalWorkspaces(principal);
  const demo = principal.kind === "demo";

  return Response.json(
    {
      organization:
        principal.kind === "organization"
          ? {
              id: principal.organization.id,
              name: principal.organization.name,
              plan: principal.organization.plan,
            }
          : null,
      demo,
      note: principal.kind === "demo" ? principal.note : null,
      workspaces: workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        brand: w.brand,
        domain: w.domain,
        category: w.category,
        plan: w.plan,
        created_at: w.createdAt,
        // Numbers for this one are modelled; /visibility repeats it in data_source.
        is_demo: w.id === DEMO_WORKSPACE_ID,
      })),
    },
    { headers },
  );
}
