import "server-only";

import { cookies } from "next/headers";

import { listWorkspaces } from "@/lib/db/repositories/workspaces";
import type { Workspace } from "@/lib/types";

/**
 * Which workspace the signed-in app is currently pointed at.
 *
 * The cookie is a preference, not a grant: the id in it is only honoured when
 * it names a workspace in the organization the request already resolved to. A
 * forged cookie therefore falls back to the user's first workspace instead of
 * reaching another tenant's data.
 */

export const WORKSPACE_COOKIE = "cited_workspace";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export function workspaceCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  } as const;
}

export interface WorkspaceScope {
  workspaces: Workspace[];
  /** Null only when the organization has no workspaces yet. */
  active: Workspace | null;
}

export async function resolveWorkspaceScope(organizationId: string): Promise<WorkspaceScope> {
  const workspaces = await listWorkspaces(organizationId);
  const requested = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  return {
    workspaces,
    active: workspaces.find((w) => w.id === requested) ?? workspaces.at(0) ?? null,
  };
}
