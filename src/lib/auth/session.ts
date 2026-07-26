import { createHash, randomBytes } from "node:crypto";
import { db, isDatabaseConfigured } from "../db/client";

/**
 * Sessions.
 *
 * The cookie carries 32 random bytes. The database stores only the SHA-256 of
 * that value in `sessions.id`, so a dump of the sessions table cannot be
 * replayed as a login. The plaintext token exists in exactly two places: the
 * user's cookie, and the return value of `createSession` on the request that
 * issued it. It is never logged and never persisted.
 *
 * SHA-256 rather than scrypt is deliberate: the token is 256 bits of entropy
 * we generated, not a human-chosen secret, so there is nothing for a slow hash
 * to defend against and every request would pay for it.
 */

export const SESSION_COOKIE = "cited_session";
export const SESSION_TTL_DAYS = 30;
export const SESSION_MAX_AGE_SECONDS = SESSION_TTL_DAYS * 24 * 60 * 60;

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
}

/**
 * A function rather than a constant so `secure` reads NODE_ENV at call time —
 * a module-level constant would bake in whatever the value was at import.
 * `lax` (not `strict`) so a link from an email lands the user logged in.
 */
export function sessionCookieOptions(maxAge: number = SESSION_MAX_AGE_SECONDS): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Same attributes with maxAge 0 — a browser only drops a cookie if these match. */
export function expiredSessionCookieOptions(): SessionCookieOptions {
  return sessionCookieOptions(0);
}

export interface IssuedSession {
  /** Plaintext cookie value. Set it and forget it; it is not recoverable. */
  token: string;
  expiresAt: Date;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}

export async function createSession(userId: string): Promise<IssuedSession> {
  requireDatabase();
  const token = randomBytes(32).toString("base64url");
  const rows = await db()<{ expires_at: Date }[]>`
    INSERT INTO sessions (id, user_id, expires_at)
    VALUES (${hashToken(token)}, ${userId}, now() + make_interval(days => ${SESSION_TTL_DAYS}))
    RETURNING expires_at
  `;
  const row = rows.at(0);
  if (!row) throw new Error("Session insert returned no row.");
  return { token, expiresAt: row.expires_at };
}

export async function getSessionUser(token: string): Promise<SessionUser | null> {
  if (!isDatabaseConfigured() || token.length === 0) return null;
  const rows = await db()<
    { id: string; email: string; name: string | null; created_at: Date }[]
  >`
    SELECT u.id, u.email, u.name, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ${hashToken(token)} AND s.expires_at > now()
    LIMIT 1
  `;
  const row = rows.at(0);
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name, createdAt: row.created_at };
}

/** Logout. Safe to call with a token that was never valid. */
export async function destroySession(token: string): Promise<void> {
  if (!isDatabaseConfigured() || token.length === 0) return;
  await db()`DELETE FROM sessions WHERE id = ${hashToken(token)}`;
}

/** Used after a password change, and by "sign out everywhere". */
export async function destroyAllSessionsForUser(userId: string): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  const result = await db()`DELETE FROM sessions WHERE user_id = ${userId}`;
  return result.count;
}

/** Expired rows are already rejected on read; this is housekeeping. Returns rows removed. */
export async function cleanupExpiredSessions(): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  const result = await db()`DELETE FROM sessions WHERE expires_at <= now()`;
  return result.count;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function requireDatabase(): void {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "Sessions require DATABASE_URL. Cited runs without accounts in demo mode — " +
        "check isDatabaseConfigured() before offering sign-in.",
    );
  }
}
