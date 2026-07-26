/**
 * Where to send someone after they authenticate.
 *
 * A `next` value arrives from the URL, so it is attacker-controlled: without a
 * guard, /login?next=https://evil.example turns our own login form into a
 * credible phishing hop. Only same-origin paths survive, and the host of a
 * resolved URL is discarded rather than inspected.
 */

export const DEFAULT_DESTINATION = "/app";

/** Paths we refuse to bounce back to, because doing so loops the form. */
const AUTH_PATHS = new Set(["/login", "/signup"]);

const MAX_LENGTH = 512;

/** Returns a safe same-origin `path?query`, or null if the input cannot be trusted. */
export function internalPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (raw.length === 0 || raw.length > MAX_LENGTH) return null;
  // "//host" and "/\host" are protocol-relative once a browser normalises them.
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  if (/[\\\s]/.test(raw)) return null;

  let url: URL;
  try {
    url = new URL(raw, "http://cited.invalid");
  } catch {
    return null;
  }
  if (AUTH_PATHS.has(url.pathname)) return null;

  // Rebuilt from the parts we trust, so no host can survive the round trip.
  return `${url.pathname}${url.search}`;
}

/** `internalPath` with the fallback applied — what callers usually want. */
export function destinationFrom(raw: unknown): string {
  return internalPath(Array.isArray(raw) ? raw[0] : raw) ?? DEFAULT_DESTINATION;
}
