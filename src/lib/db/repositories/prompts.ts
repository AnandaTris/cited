import type { PromptIntent, TrackedPrompt } from "../../types";
import { db } from "../client";
import { isUuid, promptRowToTrackedPrompt, type PromptRow } from "../rows";

/** Tracked prompts. Plan limits count them org-wide, not per workspace. */

export interface CreatePromptInput {
  workspaceId: string;
  text: string;
  intent?: PromptIntent;
  active?: boolean;
}

export async function listPrompts(workspaceId: string): Promise<TrackedPrompt[]> {
  if (!isUuid(workspaceId)) return [];
  const rows = await db()<PromptRow[]>`
    SELECT * FROM prompts WHERE workspace_id = ${workspaceId}
    ORDER BY created_at ASC, id ASC
  `;
  return rows.map(promptRowToTrackedPrompt);
}

export async function createPrompt(input: CreatePromptInput): Promise<TrackedPrompt> {
  const rows = await db()<PromptRow[]>`
    INSERT INTO prompts (workspace_id, text, intent, active)
    VALUES (
      ${input.workspaceId},
      ${input.text},
      ${input.intent ?? "discovery"},
      ${input.active ?? true}
    )
    RETURNING *
  `;
  return promptRowToTrackedPrompt(rows[0]);
}

export interface UpdatePromptInput {
  text?: string;
  intent?: PromptIntent;
  active?: boolean;
}

export async function updatePrompt(
  id: string,
  patch: UpdatePromptInput,
): Promise<TrackedPrompt | null> {
  if (!isUuid(id)) return null;
  const rows = await db()<PromptRow[]>`
    UPDATE prompts SET
      text   = COALESCE(${patch.text ?? null}, text),
      intent = COALESCE(${patch.intent ?? null}, intent),
      active = COALESCE(${patch.active ?? null}, active)
    WHERE id = ${id}
    RETURNING *
  `;
  return rows.length ? promptRowToTrackedPrompt(rows[0]) : null;
}

export async function setPromptActive(
  id: string,
  active: boolean,
): Promise<TrackedPrompt | null> {
  if (!isUuid(id)) return null;
  const rows = await db()<PromptRow[]>`
    UPDATE prompts SET active = ${active} WHERE id = ${id} RETURNING *
  `;
  return rows.length ? promptRowToTrackedPrompt(rows[0]) : null;
}

export async function deletePrompt(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const result = await db()`DELETE FROM prompts WHERE id = ${id}`;
  return result.count > 0;
}

/**
 * Counts paused prompts too: a paused prompt still holds its slot, and the
 * plan limit is what the customer may keep tracked, not what ran last night.
 */
export async function countPrompts(organizationId: string): Promise<number> {
  if (!isUuid(organizationId)) return 0;
  const rows = await db()<{ count: number }[]>`
    SELECT count(*)::int AS count FROM prompts p
    JOIN workspaces w ON w.id = p.workspace_id
    WHERE w.organization_id = ${organizationId}
  `;
  return rows[0]?.count ?? 0;
}
