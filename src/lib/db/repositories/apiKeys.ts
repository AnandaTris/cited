import { createHash, randomBytes } from "node:crypto";

import { db } from "../client";
import { apiKeyRowToApiKeyRecord, isUuid, type ApiKeyRecord, type ApiKeyRow } from "../rows";

/**
 * API keys. The plaintext exists exactly once — in the response to the call
 * that created it. Only its sha256 is stored, and only its first 8 characters
 * are kept in clear so the UI can tell two keys apart.
 */

const PREFIX = "ck_";
const PREFIX_LENGTH = 8;

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export interface CreateApiKeyResult {
  /** Shown once, never recoverable. Do not log or persist this. */
  plaintext: string;
  record: ApiKeyRecord;
}

export async function createApiKey(input: {
  organizationId: string;
  name?: string;
}): Promise<CreateApiKeyResult> {
  const plaintext = PREFIX + randomBytes(24).toString("base64url");
  const rows = await db()<ApiKeyRow[]>`
    INSERT INTO api_keys (organization_id, name, key_hash, prefix)
    VALUES (
      ${input.organizationId},
      ${input.name ?? "default"},
      ${hashApiKey(plaintext)},
      ${plaintext.slice(0, PREFIX_LENGTH)}
    )
    RETURNING *
  `;
  return { plaintext, record: apiKeyRowToApiKeyRecord(rows[0]) };
}

/** Revoked keys are treated as absent, so a caller cannot forget to check. */
export async function findByHash(keyHash: string): Promise<ApiKeyRecord | null> {
  const rows = await db()<ApiKeyRow[]>`
    SELECT * FROM api_keys WHERE key_hash = ${keyHash} AND revoked_at IS NULL
  `;
  return rows.length ? apiKeyRowToApiKeyRecord(rows[0]) : null;
}

export async function findByPlaintext(plaintext: string): Promise<ApiKeyRecord | null> {
  return findByHash(hashApiKey(plaintext));
}

export async function listApiKeys(organizationId: string): Promise<ApiKeyRecord[]> {
  if (!isUuid(organizationId)) return [];
  const rows = await db()<ApiKeyRow[]>`
    SELECT * FROM api_keys WHERE organization_id = ${organizationId}
    ORDER BY created_at DESC
  `;
  return rows.map(apiKeyRowToApiKeyRecord);
}

/** Scoped by org when given: a key id from a request body is user input. */
export async function revokeApiKey(
  id: string,
  organizationId?: string,
): Promise<ApiKeyRecord | null> {
  if (!isUuid(id)) return null;
  const orgId = organizationId && isUuid(organizationId) ? organizationId : null;
  const rows = await db()<ApiKeyRow[]>`
    UPDATE api_keys SET revoked_at = COALESCE(revoked_at, now())
    WHERE id = ${id} AND (${orgId}::uuid IS NULL OR organization_id = ${orgId}::uuid)
    RETURNING *
  `;
  return rows.length ? apiKeyRowToApiKeyRecord(rows[0]) : null;
}

export async function touchLastUsed(id: string): Promise<void> {
  if (!isUuid(id)) return;
  await db()`UPDATE api_keys SET last_used_at = now() WHERE id = ${id}`;
}
