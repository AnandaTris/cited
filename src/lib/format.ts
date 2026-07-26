import type { Sentiment } from "./types";

/**
 * Presentation helpers. Every number the UI shows passes through here so a
 * score reads the same in a headline, a table cell, and a tooltip.
 *
 * No Intl.NumberFormat: server and client must produce byte-identical strings
 * regardless of the request locale, or React complains about the mismatch.
 */

/** Real minus sign (U+2212) — a hyphen next to a digit looks like a typo. */
const MINUS = "−";

/** Below this, a delta is noise: scores are only kept to one decimal. */
const FLAT_EPSILON = 0.05;

export function fmtScore(n: number): string {
  return n.toFixed(1);
}

export function fmtPct(n: number): string {
  return `${n.toFixed(1)}%`;
}

export function fmtDelta(n: number): string {
  if (Math.abs(n) < FLAT_EPSILON) return "0.0";
  const sign = n > 0 ? "+" : MINUS;
  return `${sign}${Math.abs(n).toFixed(1)}`;
}

export function fmtDeltaPct(n: number): string {
  return Math.abs(n) < FLAT_EPSILON ? "0.0%" : `${fmtDelta(n)}%`;
}

export function deltaTone(n: number): "up" | "down" | "flat" {
  if (n > FLAT_EPSILON) return "up";
  if (n < -FLAT_EPSILON) return "down";
  return "flat";
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-07-26" → "26 Jul". Parsed by hand: `new Date(iso)` shifts by timezone. */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  const month = MONTHS[Number(m) - 1];
  if (!y || !month || !d) return iso;
  return `${Number(d)} ${month}`;
}

/** "2026-07-26" → "26 Jul 2026". */
export function fmtDateLong(iso: string): string {
  const year = iso.slice(0, 4);
  const short = fmtDate(iso);
  return short === iso ? iso : `${short} ${year}`;
}

/** Theme tokens, defined in globals.css. */
export function sentimentColor(s: Sentiment): string {
  switch (s) {
    case "positive":
      return "var(--sentiment-positive)";
    case "negative":
      return "var(--sentiment-negative)";
    case "neutral":
      return "var(--sentiment-neutral)";
  }
}

/** Null rank means absent from the answer — an em dash, not "#0". */
export function rankLabel(rank: number | null): string {
  return rank === null ? "—" : `#${rank}`;
}
