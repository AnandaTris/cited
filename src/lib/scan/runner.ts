import { db, isDatabaseConfigured } from "../db/client";
import { listCompetitors } from "../db/repositories/competitors";
import { listPrompts } from "../db/repositories/prompts";
import {
  createScan,
  failScan,
  finishScan,
  insertAnswers,
  type AnswerInput,
} from "../db/repositories/scans";
import { getWorkspaceById } from "../db/repositories/workspaces";
import { isPlanId } from "../db/rows";
import { PLAN_BY_ID } from "../plans";
import type { AssistantId, PlanId, TrackedPrompt } from "../types";
import { extractAnswer, type ExtractionSubject, type ExtractionTransport } from "./extract";
import {
  resolveProviders,
  type AssistantProvider,
  type UnsupportedAssistant,
} from "./provider";

/**
 * One day's live scan for one workspace.
 *
 * Every row this writes came from an assistant that was actually queried, which
 * is what lets the scan row carry source 'live'. Anything the scanner could not
 * reach is reported in the summary instead of being filled in — a scan with
 * three answers is honest, a scan with three answers and three guesses is not.
 *
 * Idempotent per (workspace, date, source): the unique index on scans makes a
 * re-run reset the same row rather than create a second one, and answers upsert
 * on (scan, prompt, assistant), so re-running a truncated day fills in the rest.
 */

const MAX_IN_FLIGHT = 5;
const FLUSH_AT = 40;
const DEFAULT_BUDGET_MS = 4 * 60_000;
const MAX_ERRORS = 10;
const MAX_ERROR_CHARS = 300;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface RunScanInput {
  workspaceId: string;
  /** ISO date the scan is filed under, YYYY-MM-DD. */
  todayIso: string;
  /** Injectable for tests; defaults to whatever the environment can query. */
  providers?: readonly AssistantProvider[];
  transport?: ExtractionTransport;
  /** Wall-clock budget. When it runs out the scan keeps what it already has. */
  budgetMs?: number;
  signal?: AbortSignal;
}

export interface ScanSummary {
  workspaceId: string;
  date: string;
  scanId: string | null;
  status: "complete" | "failed" | "skipped";
  source: "live";
  assistants: AssistantId[];
  unsupported: UnsupportedAssistant[];
  prompts: number;
  attempted: number;
  written: number;
  failed: number;
  /** Budget ran out before every prompt was asked. A later run finishes the day. */
  truncated: boolean;
  errors: string[];
  durationMs: number;
  reason?: string;
}

export async function runScan(input: RunScanInput): Promise<ScanSummary> {
  const startedAt = Date.now();
  const deadline = startedAt + (input.budgetMs ?? DEFAULT_BUDGET_MS);

  const resolved = input.providers
    ? { providers: [...input.providers], unsupported: [] as UnsupportedAssistant[] }
    : resolveProviders();

  const summary: ScanSummary = {
    workspaceId: input.workspaceId,
    date: input.todayIso,
    scanId: null,
    status: "skipped",
    source: "live",
    assistants: resolved.providers.map((p) => p.id),
    unsupported: resolved.unsupported,
    prompts: 0,
    attempted: 0,
    written: 0,
    failed: 0,
    truncated: false,
    errors: [],
    durationMs: 0,
  };
  const done = (): ScanSummary => ({ ...summary, durationMs: Date.now() - startedAt });
  const skip = (reason: string): ScanSummary => {
    summary.reason = reason;
    return done();
  };

  if (!ISO_DATE.test(input.todayIso)) return skip("todayIso must be YYYY-MM-DD.");
  if (!isDatabaseConfigured()) return skip("DATABASE_URL is not set — nothing to scan into.");
  if (!resolved.providers.length) {
    return skip("No assistant can be queried live, so no live scan was started.");
  }

  const workspace = await getWorkspaceById(input.workspaceId);
  if (!workspace) return skip("Unknown workspace.");

  const [prompts, competitors] = await Promise.all([
    listPrompts(input.workspaceId),
    listCompetitors(input.workspaceId),
  ]);
  const active = prompts.filter((p) => p.active);
  summary.prompts = active.length;
  if (!active.length) return skip("No active prompts.");

  let scanId: string;
  try {
    const scan = await createScan({
      workspaceId: input.workspaceId,
      scanDate: input.todayIso,
      source: "live",
    });
    scanId = scan.id;
  } catch (error) {
    summary.status = "failed";
    return skip(describe(error));
  }
  summary.scanId = scanId;

  const subject: ExtractionSubject = {
    brand: workspace.brand,
    domain: workspace.domain,
    competitors: competitors.map((c) => c.name),
  };

  const tasks: { prompt: TrackedPrompt; provider: AssistantProvider }[] = [];
  for (const prompt of active) {
    for (const provider of resolved.providers) tasks.push({ prompt, provider });
  }

  const pending: AnswerInput[] = [];
  let insertFailure: string | null = null;

  // Splice-then-insert, so two workers flushing at once write disjoint batches.
  const flush = async (): Promise<void> => {
    if (!pending.length) return;
    const batch = pending.splice(0, pending.length);
    try {
      summary.written += await insertAnswers(scanId, batch);
    } catch (error) {
      insertFailure ??= describe(error);
    }
  };

  const outOfTime = (): boolean => input.signal?.aborted === true || Date.now() > deadline;

  await pool(tasks, MAX_IN_FLIGHT, async (task) => {
    if (outOfTime()) {
      summary.truncated = true;
      return;
    }
    summary.attempted++;
    try {
      const answer = await task.provider.ask(task.prompt.text, { signal: input.signal });
      const extraction = await extractAnswer(answer, subject, {
        transport: input.transport,
        signal: input.signal,
      });
      pending.push({
        promptId: task.prompt.id,
        assistant: task.provider.id,
        ...extraction,
        latencyMs: answer.latencyMs,
      });
    } catch (error) {
      // One failed prompt must not take the scan down with it.
      summary.failed++;
      record(summary.errors, `${task.provider.id}: ${describe(error)}`);
      return;
    }
    if (pending.length >= FLUSH_AT) await flush();
  });

  await flush();

  try {
    if (insertFailure) {
      summary.status = "failed";
      summary.reason = insertFailure;
      await failScan(scanId, insertFailure);
    } else if (summary.written === 0) {
      // A complete scan with no answers would read as a visibility score of
      // zero — a measured collapse — when nothing was measured at all.
      const reason = `No answers recorded (${summary.attempted} attempted, ${summary.failed} failed).`;
      summary.status = "failed";
      summary.reason = reason;
      await failScan(scanId, reason);
    } else {
      summary.status = "complete";
      await finishScan(scanId);
    }
  } catch (error) {
    record(summary.errors, `finalise: ${describe(error)}`);
  }

  return done();
}

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------

export interface DueWorkspace {
  workspaceId: string;
  organizationId: string;
  plan: PlanId;
  /** Scans per week the plan allows. */
  cadence: number;
}

/**
 * Workspaces whose organization is entitled, whose plan cadence lands on
 * `todayIso`, and which do not already have a live scan for the day. Past-due
 * and cancelled subscriptions are not entitled: a scan costs real money.
 */
export async function listDueWorkspaces(
  todayIso: string,
  limit = 250,
): Promise<DueWorkspace[]> {
  if (!ISO_DATE.test(todayIso) || !isDatabaseConfigured()) return [];

  const rows = await db()<{ id: string; organization_id: string; plan: string }[]>`
    SELECT w.id, w.organization_id, o.plan
    FROM workspaces w
    JOIN organizations o ON o.id = w.organization_id
    WHERE o.subscription_status IN ('active', 'trialing')
      AND (
        o.subscription_status <> 'trialing'
        OR o.trial_ends_at IS NULL
        OR o.trial_ends_at > now()
      )
      AND NOT EXISTS (
        SELECT 1 FROM scans s
        WHERE s.workspace_id = w.id
          AND s.scan_date = ${todayIso}::date
          AND s.source = 'live'
          AND (
            s.status = 'complete'
            OR (s.status = 'running' AND s.started_at > now() - interval '1 hour')
          )
      )
    ORDER BY w.created_at ASC, w.id ASC
    LIMIT ${Math.max(1, Math.min(1000, Math.trunc(limit)))}
  `;

  const due: DueWorkspace[] = [];
  for (const row of rows) {
    const plan = isPlanId(row.plan) ? row.plan : "trial";
    const cadence = PLAN_BY_ID[plan].limits.cadence;
    if (!dueToday(row.id, cadence, todayIso)) continue;
    due.push({ workspaceId: row.id, organizationId: row.organization_id, plan, cadence });
  }
  return due;
}

/**
 * Weekly plans must not all fire on the same night, so the offset within the
 * interval comes from the workspace id — deterministic, and spread evenly.
 */
export function dueToday(workspaceId: string, cadence: number, todayIso: string): boolean {
  if (!ISO_DATE.test(todayIso)) return false;
  const perWeek = Math.min(7, Math.max(1, Math.trunc(cadence) || 1));
  const interval = Math.max(1, Math.round(7 / perWeek));
  if (interval <= 1) return true;

  const offset = fnv1a(workspaceId) % interval;
  const day = daysSinceEpoch(todayIso);
  return (((day - offset) % interval) + interval) % interval === 0;
}

function daysSinceEpoch(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function fnv1a(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Plumbing
// ---------------------------------------------------------------------------

/** At most `limit` calls in flight; a worker that rejects would stall the pool, so none do. */
async function pool<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (!items.length) return;
  let next = 0;
  const width = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: width }, async () => {
      for (let i = next++; i < items.length; i = next++) {
        await worker(items[i]);
      }
    }),
  );
}

function record(errors: string[], message: string): void {
  if (errors.length < MAX_ERRORS) errors.push(message);
}

function describe(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.length <= MAX_ERROR_CHARS ? message : `${message.slice(0, MAX_ERROR_CHARS)}…`;
}
