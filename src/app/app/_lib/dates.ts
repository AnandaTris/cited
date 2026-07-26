/**
 * The auth layer hands back `Date`, the repositories hand back ISO strings, and
 * format.ts wants YYYY-MM-DD. This is the one conversion between them.
 *
 * Deliberately never reads the clock: a render that depends on "now" produces a
 * different string on the server than on the client.
 */
export function isoDay(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}
