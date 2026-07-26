import type { Workspace } from "../../types";
import { db } from "../client";
import { isUuid, workspaceRowToWorkspace, type WorkspaceWithPlanRow } from "../rows";

/**
 * A workspace is one brand being measured. `Workspace.plan` is the owning
 * organization's plan, so every read joins it — the UI gates features off the
 * workspace it is rendering and should never have to fetch the org separately.
 */

export interface CreateWorkspaceInput {
  organizationId: string;
  name: string;
  brand: string;
  domain: string;
  category?: string;
}

export async function createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
  const rows = await db()<WorkspaceWithPlanRow[]>`
    WITH inserted AS (
      INSERT INTO workspaces (organization_id, name, brand, domain, category)
      VALUES (
        ${input.organizationId},
        ${input.name},
        ${input.brand},
        ${input.domain},
        ${input.category ?? ""}
      )
      RETURNING *
    )
    SELECT i.*, o.plan FROM inserted i
    JOIN organizations o ON o.id = i.organization_id
  `;
  return workspaceRowToWorkspace(rows[0]);
}

export async function getWorkspaceById(id: string): Promise<Workspace | null> {
  if (!isUuid(id)) return null;
  const rows = await db()<WorkspaceWithPlanRow[]>`
    SELECT w.*, o.plan FROM workspaces w
    JOIN organizations o ON o.id = w.organization_id
    WHERE w.id = ${id}
  `;
  return rows.length ? workspaceRowToWorkspace(rows[0]) : null;
}

export async function listWorkspaces(organizationId: string): Promise<Workspace[]> {
  if (!isUuid(organizationId)) return [];
  const rows = await db()<WorkspaceWithPlanRow[]>`
    SELECT w.*, o.plan FROM workspaces w
    JOIN organizations o ON o.id = w.organization_id
    WHERE w.organization_id = ${organizationId}
    ORDER BY w.created_at ASC, w.name ASC
  `;
  return rows.map(workspaceRowToWorkspace);
}

/** Every workspace the user can reach, across all of their organizations. */
export async function listWorkspacesForUser(userId: string): Promise<Workspace[]> {
  if (!isUuid(userId)) return [];
  const rows = await db()<WorkspaceWithPlanRow[]>`
    SELECT w.*, o.plan FROM workspaces w
    JOIN organizations o ON o.id = w.organization_id
    JOIN memberships m ON m.organization_id = w.organization_id
    WHERE m.user_id = ${userId}
    ORDER BY w.created_at ASC, w.name ASC
  `;
  return rows.map(workspaceRowToWorkspace);
}

export interface UpdateWorkspaceInput {
  name?: string;
  brand?: string;
  domain?: string;
  category?: string;
}

export async function updateWorkspace(
  id: string,
  patch: UpdateWorkspaceInput,
): Promise<Workspace | null> {
  if (!isUuid(id)) return null;
  // COALESCE rather than a dynamic column list: none of these columns are
  // nullable, so "leave it alone" and "set it to null" can't be confused.
  const rows = await db()<WorkspaceWithPlanRow[]>`
    WITH updated AS (
      UPDATE workspaces SET
        name     = COALESCE(${patch.name ?? null}, name),
        brand    = COALESCE(${patch.brand ?? null}, brand),
        domain   = COALESCE(${patch.domain ?? null}, domain),
        category = COALESCE(${patch.category ?? null}, category)
      WHERE id = ${id}
      RETURNING *
    )
    SELECT u.*, o.plan FROM updated u
    JOIN organizations o ON o.id = u.organization_id
  `;
  return rows.length ? workspaceRowToWorkspace(rows[0]) : null;
}

export async function deleteWorkspace(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const result = await db()`DELETE FROM workspaces WHERE id = ${id}`;
  return result.count > 0;
}

export async function userCanAccessWorkspace(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  if (!isUuid(userId) || !isUuid(workspaceId)) return false;
  const rows = await db()<{ ok: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM workspaces w
      JOIN memberships m ON m.organization_id = w.organization_id
      WHERE w.id = ${workspaceId} AND m.user_id = ${userId}
    ) AS ok
  `;
  return rows[0]?.ok === true;
}
