import postgres from "postgres";

/**
 * The single Postgres handle.
 *
 * Cited runs in two modes and this file is where that fork lives:
 *
 *   DATABASE_URL set    → real multi-tenant product, everything persisted.
 *   DATABASE_URL unset  → demo mode. No database, no accounts, no billing;
 *                         the dashboard renders the modelled demo workspace.
 *
 * Demo mode is a deliberate feature — the product must be explorable by a
 * prospect without provisioning anything — but nothing in demo mode may ever
 * present itself as a measurement. Callers check `isDatabaseConfigured()`
 * rather than catching a connection error, so the distinction stays explicit.
 */

declare global {
  // Reused across hot reloads in dev so we don't leak a pool per edit.
  // eslint-disable-next-line no-var
  var __citedSql: ReturnType<typeof postgres> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function create(): ReturnType<typeof postgres> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Call isDatabaseConfigured() before using the database — " +
        "Cited runs in demo mode without one. See SETUP.md.",
    );
  }

  return postgres(url, {
    // Neon/Supabase/Railway all terminate TLS at the edge and most connection
    // strings omit sslmode, so default it on unless explicitly disabled.
    ssl: url.includes("sslmode=disable") ? false : "require",
    // Serverless functions get a small pool; a long-lived server can afford more.
    max: process.env.VERCEL ? 1 : 10,
    idle_timeout: 20,
    connect_timeout: 15,
    transform: { undefined: null },
  });
}

/** Lazily-created handle. Throws if DATABASE_URL is missing — check first. */
export function db(): ReturnType<typeof postgres> {
  if (!globalThis.__citedSql) {
    globalThis.__citedSql = create();
  }
  return globalThis.__citedSql;
}

/** Used by the migrate script and tests, which want a handle they can close. */
export function newConnection(): ReturnType<typeof postgres> {
  return create();
}

export async function healthcheck(): Promise<{ ok: boolean; detail: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, detail: "DATABASE_URL not set — running in demo mode." };
  }
  try {
    await db()`SELECT 1`;
    return { ok: true, detail: "connected" };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : "unknown database error",
    };
  }
}
