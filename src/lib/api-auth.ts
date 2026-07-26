import { isDatabaseConfigured } from "./db/client";
import { findByHash, hashApiKey, touchLastUsed } from "./db/repositories/apiKeys";
import { getOrganization } from "./db/repositories/organizations";
import {
  getWorkspaceById,
  listWorkspaces as listOrganizationWorkspaces,
} from "./db/repositories/workspaces";
import type { ApiKeyRecord, Organization } from "./db/rows";
import { clientAddress } from "./rate-limit";
import type { Workspace } from "./types";
import { DEMO_WORKSPACE_ID, getWorkspace } from "./workspace";

/**
 * Bearer-token auth for /api/v1.
 *
 * A key is presented as `Authorization: Bearer ck_…`. Only its sha256 is ever
 * compared, because only the sha256 was ever stored — see
 * db/repositories/apiKeys.ts. Keys are scoped to an organization, so a caller
 * can only reach workspaces that organization owns.
 *
 * Without DATABASE_URL there are no keys to check against, so this returns a
 * demo principal instead of pretending to authenticate. That principal can
 * reach exactly one workspace — the modelled demo one — and every route it
 * touches labels the payload as modelled. It can never see customer data,
 * because in that mode there is none.
 */

export interface ApiOrganizationPrincipal {
  kind: "organization";
  organizationId: string;
  organization: Organization;
  apiKey: ApiKeyRecord;
}

export interface ApiDemoPrincipal {
  kind: "demo";
  organizationId: null;
  organization: null;
  apiKey: null;
  /** Surfaced in responses so a consumer cannot mistake this for an account. */
  note: string;
}

export type ApiPrincipal = ApiOrganizationPrincipal | ApiDemoPrincipal;

export interface ApiFailure {
  status: number;
  /** Coarse class, stable for consumers. */
  error: "unauthorized" | "forbidden" | "not_found" | "rate_limited";
  /** The specific reason, for humans debugging an integration. */
  code: string;
  detail: string;
}

export type ApiAuthResult =
  | { ok: true; principal: ApiPrincipal }
  | { ok: false; failure: ApiFailure };

export type WorkspaceResolution =
  | { ok: true; workspaceId: string }
  | { ok: false; failure: ApiFailure };

export const DEMO_PRINCIPAL: ApiDemoPrincipal = {
  kind: "demo",
  organizationId: null,
  organization: null,
  apiKey: null,
  note: "Demo principal — this deployment has no database, so there are no accounts and no measurements. Reads the modelled demo workspace only.",
};

/** last_used_at is observability, not authorization; one write a minute is plenty. */
const TOUCH_INTERVAL_MS = 60_000;

export async function authenticateApiRequest(request: Request): Promise<ApiAuthResult> {
  if (!isDatabaseConfigured()) return { ok: true, principal: DEMO_PRINCIPAL };

  const token = bearerToken(request.headers.get("authorization"));
  if (!token) {
    return {
      ok: false,
      failure: {
        status: 401,
        error: "unauthorized",
        code: "missing_token",
        detail: "Send your key as `Authorization: Bearer <key>`.",
      },
    };
  }

  // findByHash already excludes revoked keys, so a revoked key reads as invalid
  // — a probe should not be able to learn that it once existed.
  const apiKey = await findByHash(hashApiKey(token));
  if (!apiKey) return { ok: false, failure: invalidToken() };

  const organization = await getOrganization(apiKey.organizationId);
  if (!organization) return { ok: false, failure: invalidToken() };

  if (shouldTouch(apiKey.lastUsedAt)) await touchLastUsed(apiKey.id);

  return {
    ok: true,
    principal: {
      kind: "organization",
      organizationId: organization.id,
      organization,
      apiKey,
    },
  };
}

/**
 * Which workspace this request is allowed to read. `requested` comes straight
 * off the query string, so it is treated as hostile: 403 when it belongs to
 * another organization, 404 when it does not exist at all.
 */
export async function resolveWorkspaceForPrincipal(
  principal: ApiPrincipal,
  requested: string | null,
): Promise<WorkspaceResolution> {
  if (principal.kind === "demo") {
    if (!requested || requested === DEMO_WORKSPACE_ID) {
      return { ok: true, workspaceId: DEMO_WORKSPACE_ID };
    }
    return {
      ok: false,
      failure: {
        status: 403,
        error: "forbidden",
        code: "demo_scope",
        detail: `No database is configured, so this API can only read the demo workspace (${DEMO_WORKSPACE_ID}).`,
      },
    };
  }

  const workspaces = await listOrganizationWorkspaces(principal.organizationId);

  if (!requested) {
    const first = workspaces.at(0);
    if (!first) {
      return {
        ok: false,
        failure: {
          status: 404,
          error: "not_found",
          code: "no_workspaces",
          detail: "This organization has no workspaces yet.",
        },
      };
    }
    return { ok: true, workspaceId: first.id };
  }

  if (workspaces.some((w) => w.id === requested)) {
    return { ok: true, workspaceId: requested };
  }

  const exists = await getWorkspaceById(requested);
  return {
    ok: false,
    failure: exists
      ? {
          status: 403,
          error: "forbidden",
          code: "workspace_not_yours",
          detail: "That workspace belongs to another organization.",
        }
      : {
          status: 404,
          error: "not_found",
          code: "workspace_not_found",
          detail: "No such workspace.",
        },
  };
}

export async function listPrincipalWorkspaces(principal: ApiPrincipal): Promise<Workspace[]> {
  if (principal.kind === "demo") return [getWorkspace(DEMO_WORKSPACE_ID).workspace];
  return listOrganizationWorkspaces(principal.organizationId);
}

/** One allowance per paying organization; demo traffic is bucketed by address. */
export function rateLimitBucket(principal: ApiPrincipal, request: Request): string {
  if (principal.kind === "organization") return `api:org:${principal.organizationId}`;
  return `api:demo:${clientAddress(request)}`;
}

export function apiErrorResponse(
  failure: ApiFailure,
  headers: Record<string, string> = {},
): Response {
  const merged = { ...headers };
  if (failure.status === 401) merged["WWW-Authenticate"] = 'Bearer realm="cited"';
  return Response.json(
    { error: failure.error, code: failure.code, detail: failure.detail },
    { status: failure.status, headers: merged },
  );
}

function invalidToken(): ApiFailure {
  return {
    status: 401,
    error: "unauthorized",
    code: "invalid_token",
    detail: "That key is not valid. Keys are shown once, at creation; issue a new one if it was lost.",
  };
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function shouldTouch(lastUsedAt: string | null): boolean {
  if (!lastUsedAt) return true;
  const previous = Date.parse(lastUsedAt);
  return !Number.isFinite(previous) || Date.now() - previous > TOUCH_INTERVAL_MS;
}
