import { db, isDatabaseConfigured } from "./db/client";

/**
 * Fixed-window rate limiting, backed by the `rate_limits` table.
 *
 * One statement per check: the INSERT either opens the window or bumps the row
 * that is already there, so two concurrent requests can never read the same
 * count and write it back. `count` keeps climbing past the limit — a client
 * that ignores 429 does not earn a fresh allowance by hammering.
 *
 * Without DATABASE_URL there is nowhere to persist a counter, so demo mode
 * falls back to a per-process map. That is not shared between instances, which
 * is exactly as strong as a deployment with no database needs.
 *
 * Wall-clock reads (`Date.now()`) are deliberate here: a limiter without a
 * clock is not a limiter. Nothing in this file runs during render.
 */

export interface RateLimitOptions {
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  /** Requests left in this window. 0 once the limit is reached. */
  remaining: number;
  /** When the window rolls over and the allowance resets. */
  resetAt: Date;
  /** Seconds until `resetAt`, rounded up. 0 while allowed. */
  retryAfterSeconds: number;
}

/** 2 requests/second sustained, per organization. */
export const DEFAULT_API_RATE_LIMIT: RateLimitOptions = { limit: 120, windowSeconds: 60 };

/** Rows older than this belong to windows nobody can still be inside. */
const PRUNE_AFTER_SECONDS = 3600;

export async function checkRateLimit(
  bucket: string,
  options: RateLimitOptions = DEFAULT_API_RATE_LIMIT,
): Promise<RateLimitResult> {
  if (!isDatabaseConfigured()) return checkMemoryRateLimit(bucket, options);

  try {
    const rows = await db()<{ count: number; window_start: Date }[]>`
      INSERT INTO rate_limits (bucket, window_start, count)
      VALUES (
        ${bucket},
        to_timestamp(
          floor(extract(epoch FROM now()) / ${options.windowSeconds}::numeric)
            * ${options.windowSeconds}::numeric
        ),
        1
      )
      ON CONFLICT (bucket, window_start) DO UPDATE SET count = rate_limits.count + 1
      RETURNING rate_limits.count, rate_limits.window_start
    `;
    const row = rows.at(0);
    if (!row) return checkMemoryRateLimit(bucket, options);

    // First hit of a new window: the cheapest moment to drop the stale ones.
    if (row.count === 1) await pruneRateLimits();

    return toResult(
      options,
      row.count,
      new Date(row.window_start.getTime() + options.windowSeconds * 1000),
    );
  } catch {
    // A limiter that throws must not take the API down with it — but it must
    // not wave everyone through either, so fall back rather than fail open.
    return checkMemoryRateLimit(bucket, options);
  }
}

export async function pruneRateLimits(
  olderThanSeconds: number = PRUNE_AFTER_SECONDS,
): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  try {
    const result = await db()`
      DELETE FROM rate_limits
      WHERE window_start < now() - make_interval(secs => ${olderThanSeconds}::double precision)
    `;
    return result.count;
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------------------------
// In-memory fallback
// ---------------------------------------------------------------------------

interface MemoryWindow {
  windowStart: number;
  count: number;
}

declare global {
  // Survives hot reloads; a per-module map would reset the counter on every edit.
  // eslint-disable-next-line no-var
  var __citedRateLimits: Map<string, MemoryWindow> | undefined;
}

const MEMORY_MAX_KEYS = 10_000;

/** Exported so callers that must not touch Postgres (health probes) can use it. */
export function checkMemoryRateLimit(
  bucket: string,
  options: RateLimitOptions = DEFAULT_API_RATE_LIMIT,
): RateLimitResult {
  const store = (globalThis.__citedRateLimits ??= new Map<string, MemoryWindow>());
  const now = Date.now();
  const windowMs = options.windowSeconds * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;

  const current = store.get(bucket);
  const count = current && current.windowStart === windowStart ? current.count + 1 : 1;
  store.set(bucket, { windowStart, count });

  if (store.size > MEMORY_MAX_KEYS) sweep(store, now);

  return toResult(options, count, new Date(windowStart + windowMs), now);
}

function sweep(store: Map<string, MemoryWindow>, now: number): void {
  for (const [key, window] of store) {
    if (now - window.windowStart > PRUNE_AFTER_SECONDS * 1000) store.delete(key);
  }
}

// ---------------------------------------------------------------------------
// Response plumbing
// ---------------------------------------------------------------------------

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt.getTime() / 1000)),
  };
  if (!result.allowed) headers["Retry-After"] = String(result.retryAfterSeconds);
  return headers;
}

/**
 * Best-effort caller address, for bucketing requests that carry no identity.
 * Forwarded headers are spoofable, so this is never used for authorization.
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

function toResult(
  options: RateLimitOptions,
  count: number,
  resetAt: Date,
  nowMs: number = Date.now(),
): RateLimitResult {
  const allowed = count <= options.limit;
  return {
    allowed,
    limit: options.limit,
    remaining: Math.max(0, options.limit - count),
    resetAt,
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((resetAt.getTime() - nowMs) / 1000)),
  };
}
