import {
  ASSISTANT_BY_ID,
  type AnswerResult,
  type Competitor,
  type ScanDay,
  type Sentiment,
} from "./types";

/**
 * The visibility score is the number the whole product hangs on, so it is
 * computed here in one place and explained verbatim in the UI. If a customer
 * can't reproduce the number by hand, they won't trust the trend.
 *
 *   score = 100 × Σ(assistantWeight × positionWeight × sentimentMultiplier)
 *                 ────────────────────────────────────────────────────────
 *                            Σ(assistantWeight)
 *
 * Absent from an answer contributes 0 to the numerator but still counts in the
 * denominator — that's what makes the score drop when you lose a placement.
 *
 * Both sums run over the answers passed in, nothing else. An assistant that
 * was never queried is in neither sum, so the score is always scaled to the
 * surfaces actually present: a Claude-only scan yields a Claude-only score,
 * not a cross-engine one penalised for five silences. That is the right
 * arithmetic and a presentation hazard — 61.4 out of one surface at weight
 * 0.08 looks identical to 61.4 out of six. Nothing here can fix that, because
 * the missing information is in the caller's data. Anything rendering a number
 * from this file must pair it with `coverageOf()` from ./coverage, which
 * reports which assistants the answers came from and what share of the
 * weighted market that is.
 */

/** Rank 1 is worth 1.0; each place further down is worth meaningfully less. */
export function positionWeight(rank: number | null): number {
  if (rank === null) return 0;
  return 1 / (1 + 0.45 * (rank - 1));
}

export const SENTIMENT_MULTIPLIER: Record<Sentiment, number> = {
  positive: 1,
  neutral: 0.85,
  negative: 0.4,
};

export function visibilityScore(results: AnswerResult[]): number {
  if (results.length === 0) return 0;
  let numerator = 0;
  let denominator = 0;
  for (const r of results) {
    const w = ASSISTANT_BY_ID[r.assistant].weight;
    denominator += w;
    numerator += w * positionWeight(r.rank) * SENTIMENT_MULTIPLIER[r.sentiment];
  }
  return denominator === 0 ? 0 : round1((numerator / denominator) * 100);
}

/** Share of the brand mentions across all answers, brand vs each competitor. */
export function shareOfVoice(
  results: AnswerResult[],
  brand: string,
  competitors: Competitor[],
): { name: string; mentions: number; share: number; isBrand: boolean }[] {
  const names = [brand, ...competitors.map((c) => c.name)];
  const counts = new Map<string, number>(names.map((n) => [n, 0]));
  let total = 0;

  for (const r of results) {
    for (const named of r.namedBrands) {
      if (counts.has(named)) {
        counts.set(named, counts.get(named)! + 1);
        total += 1;
      }
    }
  }

  return names
    .map((name) => ({
      name,
      mentions: counts.get(name) ?? 0,
      share: total === 0 ? 0 : round1(((counts.get(name) ?? 0) / total) * 100),
      isBrand: name === brand,
    }))
    .sort((a, b) => b.mentions - a.mentions);
}

/** Presence rate: share of answers where the brand appears at all. */
export function presenceRate(results: AnswerResult[]): number {
  if (results.length === 0) return 0;
  const present = results.filter((r) => r.rank !== null).length;
  return round1((present / results.length) * 100);
}

/** Citation rate: share of answers that linked to the brand's own domain. */
export function citationRate(results: AnswerResult[]): number {
  if (results.length === 0) return 0;
  const cited = results.filter((r) => r.cited).length;
  return round1((cited / results.length) * 100);
}

/** Average rank across answers where the brand appears. Null if never present. */
export function averageRank(results: AnswerResult[]): number | null {
  const ranked = results.filter((r) => r.rank !== null).map((r) => r.rank!);
  if (ranked.length === 0) return null;
  return round1(ranked.reduce((a, b) => a + b, 0) / ranked.length);
}

/** The domains assistants cite most when answering the tracked prompts. */
export function topSources(
  results: AnswerResult[],
  limit = 8,
): { domain: string; count: number; share: number }[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const r of results) {
    for (const s of r.sources) {
      counts.set(s, (counts.get(s) ?? 0) + 1);
      total += 1;
    }
  }
  return [...counts.entries()]
    .map(([domain, count]) => ({
      domain,
      count,
      share: total === 0 ? 0 : round1((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export interface TrendPoint {
  date: string;
  score: number;
  presence: number;
}

export function trend(days: ScanDay[]): TrendPoint[] {
  return days.map((d) => ({
    date: d.date,
    score: visibilityScore(d.results),
    presence: presenceRate(d.results),
  }));
}

/** Per-prompt rollup — the table a customer actually acts on. */
export interface PromptRollup {
  promptId: string;
  score: number;
  presence: number;
  averageRank: number | null;
  cited: boolean;
  /** Score change vs. the earliest day in the window. */
  delta: number;
  byAssistant: Record<string, { rank: number | null; sentiment: Sentiment }>;
}

export function promptRollups(days: ScanDay[]): PromptRollup[] {
  if (days.length === 0) return [];
  const latest = days[days.length - 1];
  const first = days[0];

  const promptIds = [...new Set(latest.results.map((r) => r.promptId))];

  return promptIds.map((promptId) => {
    const now = latest.results.filter((r) => r.promptId === promptId);
    const then = first.results.filter((r) => r.promptId === promptId);
    const score = visibilityScore(now);

    return {
      promptId,
      score,
      presence: presenceRate(now),
      averageRank: averageRank(now),
      cited: now.some((r) => r.cited),
      delta: round1(score - visibilityScore(then)),
      byAssistant: Object.fromEntries(
        now.map((r) => [r.assistant, { rank: r.rank, sentiment: r.sentiment }]),
      ),
    };
  });
}

/**
 * Recommendations are derived, never invented — each one points at the
 * specific prompt and evidence that produced it.
 */
export interface Recommendation {
  severity: "critical" | "warning" | "opportunity";
  title: string;
  detail: string;
  promptId?: string;
}

export function recommendations(
  days: ScanDay[],
  prompts: { id: string; text: string; intent: string }[],
  brand: string,
): Recommendation[] {
  const rollups = promptRollups(days);
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const out: Recommendation[] = [];

  for (const r of rollups) {
    const prompt = byId.get(r.promptId);
    if (!prompt) continue;

    if (r.presence === 0) {
      out.push({
        severity: "critical",
        title: `Invisible on “${truncate(prompt.text)}”`,
        detail: `${brand} appears in none of the assistant answers for this ${prompt.intent} prompt. Buyers asking this question are being handed your competitors instead.`,
        promptId: r.promptId,
      });
    } else if (r.delta <= -8) {
      out.push({
        severity: "warning",
        title: `Losing ground on “${truncate(prompt.text)}”`,
        detail: `Visibility fell ${Math.abs(r.delta)} points across the window. Check whether a competitor published something new that assistants are now citing.`,
        promptId: r.promptId,
      });
    } else if (!r.cited && r.presence > 0) {
      out.push({
        severity: "opportunity",
        title: `Mentioned but not linked on “${truncate(prompt.text)}”`,
        detail: `Assistants name ${brand} here but cite someone else's page. A first-party page answering this question directly is the highest-leverage fix.`,
        promptId: r.promptId,
      });
    }
  }

  const order = { critical: 0, warning: 1, opportunity: 2 } as const;
  return out.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 8);
}

function truncate(s: string, n = 48): string {
  return s.length <= n ? s : `${s.slice(0, n - 1)}…`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
