/**
 * Trial countdown arithmetic, kept pure.
 *
 * A countdown is the one number on the billing page that cannot be derived from
 * the row alone — it needs "now". So the clock is read once, by the page, and
 * passed in here. Nothing in this file reads it, which is what makes the result
 * reproducible and the function testable.
 *
 * Whole days are counted between UTC dates, never between instants: a trial
 * ending at 23:00 tonight should read "ends today", not "0.9 days".
 */

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Whole days from `now` to the ISO day `iso`. Negative once it has passed,
 * 0 on the day itself. null when `iso` is not a YYYY-MM-DD date.
 */
export function daysUntil(iso: string, now: Date): number | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;

  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / MS_PER_DAY);
}

/** "12 days left" / "ends today" / "expired". Never "-3 days left". */
export function trialCountdown(days: number): string {
  if (days < 0) return "expired";
  if (days === 0) return "ends today";
  return `${days} day${days === 1 ? "" : "s"} left`;
}
