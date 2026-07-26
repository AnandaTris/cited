import type { Competitor } from "../../types";
import { db } from "../client";
import { competitorRowToCompetitor, isUuid, type CompetitorRow } from "../rows";

/** Competitors are per workspace; the plan limit is checked against a count. */

export interface CreateCompetitorInput {
  workspaceId: string;
  name: string;
  domain: string;
}

export async function listCompetitors(workspaceId: string): Promise<Competitor[]> {
  if (!isUuid(workspaceId)) return [];
  const rows = await db()<CompetitorRow[]>`
    SELECT * FROM competitors WHERE workspace_id = ${workspaceId}
    ORDER BY created_at ASC, name ASC
  `;
  return rows.map(competitorRowToCompetitor);
}

/**
 * Idempotent on (workspace, name): re-adding a competitor corrects its domain
 * instead of failing on the unique index the schema declares.
 */
export async function createCompetitor(input: CreateCompetitorInput): Promise<Competitor> {
  const rows = await db()<CompetitorRow[]>`
    INSERT INTO competitors (workspace_id, name, domain)
    VALUES (${input.workspaceId}, ${input.name}, ${input.domain})
    ON CONFLICT (workspace_id, lower(name)) DO UPDATE SET domain = EXCLUDED.domain
    RETURNING *
  `;
  return competitorRowToCompetitor(rows[0]);
}

export async function deleteCompetitor(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const result = await db()`DELETE FROM competitors WHERE id = ${id}`;
  return result.count > 0;
}

export async function countCompetitors(workspaceId: string): Promise<number> {
  if (!isUuid(workspaceId)) return 0;
  const rows = await db()<{ count: number }[]>`
    SELECT count(*)::int AS count FROM competitors WHERE workspace_id = ${workspaceId}
  `;
  return rows[0]?.count ?? 0;
}
