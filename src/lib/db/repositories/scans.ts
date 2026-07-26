import type { AnswerResult, ScanDay } from "../../types";
import { db } from "../client";
import {
  answerRowToAnswerResult,
  isUuid,
  scanRowToScanRecord,
  toIsoDate,
  type AnswerRow,
  type ScanRecord,
  type ScanRow,
  type ScanSource,
} from "../rows";

/**
 * Scans and their answers.
 *
 * `source` is never inferred and never mixed: a day's results are all live or
 * all modelled. A reader who sees a trend line must be able to say which one
 * produced every point on it.
 */

const DEFAULT_LIMIT = 90;
const MAX_LIMIT = 365;

/** Answers carry their measured latency, which the domain type has no use for. */
export type AnswerInput = AnswerResult & { latencyMs?: number | null };

export interface CreateScanInput {
  workspaceId: string;
  /** ISO date, YYYY-MM-DD. */
  scanDate: string;
  source: ScanSource;
}

/** Re-running a day resets it rather than colliding with the unique index. */
export async function createScan(input: CreateScanInput): Promise<ScanRecord> {
  const rows = await db()<ScanRow[]>`
    INSERT INTO scans (workspace_id, scan_date, source, status)
    VALUES (${input.workspaceId}, ${input.scanDate}::date, ${input.source}, 'running')
    ON CONFLICT (workspace_id, scan_date, source) DO UPDATE SET
      status = 'running', started_at = now(), finished_at = NULL, error = NULL
    RETURNING *
  `;
  return scanRowToScanRecord(rows[0]);
}

export async function finishScan(scanId: string): Promise<ScanRecord | null> {
  if (!isUuid(scanId)) return null;
  const rows = await db()<ScanRow[]>`
    UPDATE scans SET status = 'complete', finished_at = now(), error = NULL
    WHERE id = ${scanId}
    RETURNING *
  `;
  return rows.length ? scanRowToScanRecord(rows[0]) : null;
}

export async function failScan(scanId: string, error: string): Promise<ScanRecord | null> {
  if (!isUuid(scanId)) return null;
  const rows = await db()<ScanRow[]>`
    UPDATE scans SET status = 'failed', finished_at = now(), error = ${error}
    WHERE id = ${scanId}
    RETURNING *
  `;
  return rows.length ? scanRowToScanRecord(rows[0]) : null;
}

const INSERT_CHUNK = 400;

/** Returns rows written. Re-inserting an answer overwrites it, so a retried scan converges. */
export async function insertAnswers(
  scanId: string,
  answers: readonly AnswerInput[],
): Promise<number> {
  if (!answers.length) return 0;
  const sql = db();
  // Postgres rejects a whole ON CONFLICT statement if one batch proposes the
  // same key twice, so collapse duplicates here — last answer for a
  // (prompt, assistant) pair wins, exactly as it would across two statements.
  const deduped = [...new Map(answers.map((a) => [`${a.promptId}|${a.assistant}`, a])).values()];
  let written = 0;

  for (let i = 0; i < deduped.length; i += INSERT_CHUNK) {
    const values = deduped.slice(i, i + INSERT_CHUNK).map((a) => ({
      scan_id: scanId,
      prompt_id: a.promptId,
      assistant: a.assistant,
      rank: a.rank,
      sentiment: a.sentiment,
      cited: a.cited,
      // sql.json keeps these jsonb; a bare JS array would be sent as a Postgres array.
      named_brands: sql.json(a.namedBrands),
      sources: sql.json(a.sources),
      excerpt: a.excerpt,
      latency_ms: a.latencyMs ?? null,
    }));

    const result = await sql`
      INSERT INTO answers ${sql(values)}
      ON CONFLICT (scan_id, prompt_id, assistant) DO UPDATE SET
        rank = EXCLUDED.rank,
        sentiment = EXCLUDED.sentiment,
        cited = EXCLUDED.cited,
        named_brands = EXCLUDED.named_brands,
        sources = EXCLUDED.sources,
        excerpt = EXCLUDED.excerpt,
        latency_ms = EXCLUDED.latency_ms
    `;
    written += result.count;
  }
  return written;
}

/**
 * Which source this workspace's history should be read from: live if it has
 * ever completed a live scan, otherwise modelled, otherwise nothing at all.
 */
export async function resolveScanSource(workspaceId: string): Promise<ScanSource | null> {
  if (!isUuid(workspaceId)) return null;
  const rows = await db()<{ source: string }[]>`
    SELECT source FROM scans
    WHERE workspace_id = ${workspaceId} AND status = 'complete'
    ORDER BY (source = 'live') DESC, scan_date DESC
    LIMIT 1
  `;
  if (!rows.length) return null;
  return rows[0].source === "live" ? "live" : "modelled";
}

export interface GetScanDaysOptions {
  limit?: number;
  /** Omitted means "whatever this workspace actually has", never a mix. */
  source?: ScanSource;
}

/** Oldest first, which is the order every function in scoring.ts expects. */
export async function getScanDays(
  workspaceId: string,
  options: GetScanDaysOptions = {},
): Promise<ScanDay[]> {
  if (!isUuid(workspaceId)) return [];

  const source = options.source ?? (await resolveScanSource(workspaceId));
  if (!source) return [];

  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.trunc(options.limit ?? DEFAULT_LIMIT)));
  const sql = db();

  const scans = await sql<{ id: string; scan_date: Date }[]>`
    SELECT id, scan_date FROM scans
    WHERE workspace_id = ${workspaceId} AND status = 'complete' AND source = ${source}
    ORDER BY scan_date DESC
    LIMIT ${limit}
  `;
  if (!scans.length) return [];

  const days: ScanDay[] = [];
  const byScanId = new Map<string, AnswerResult[]>();
  // Reversed: the query took the newest N, scoring wants them oldest first.
  for (let i = scans.length - 1; i >= 0; i--) {
    const results: AnswerResult[] = [];
    byScanId.set(scans[i].id, results);
    days.push({ date: toIsoDate(scans[i].scan_date), results });
  }

  const rows = await sql<AnswerRow[]>`
    SELECT * FROM answers
    WHERE scan_id IN ${sql(scans.map((s) => s.id))}
    ORDER BY prompt_id ASC, assistant ASC
  `;
  for (const row of rows) {
    const result = answerRowToAnswerResult(row);
    if (result) byScanId.get(row.scan_id)?.push(result);
  }

  return days;
}

export async function latestScan(workspaceId: string): Promise<ScanRecord | null> {
  if (!isUuid(workspaceId)) return null;
  const rows = await db()<ScanRow[]>`
    SELECT * FROM scans WHERE workspace_id = ${workspaceId}
    ORDER BY scan_date DESC, started_at DESC
    LIMIT 1
  `;
  return rows.length ? scanRowToScanRecord(rows[0]) : null;
}
