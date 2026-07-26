import {
  ASSISTANTS,
  ASSISTANT_BY_ID,
  type AnswerResult,
  type Assistant,
  type AssistantId,
} from "./types";

/**
 * Measurement coverage — how much of the market a set of answers actually
 * describes.
 *
 * ASSISTANTS declares six surfaces whose weights sum to 1.0, but the scanner in
 * src/lib/scan/provider.ts can reach exactly one of them: Claude, at weight
 * 0.08. `visibilityScore()` self-normalises — it sums weights only over the
 * answers it is handed — so a Claude-only scan produces a score scaled to
 * Claude alone. That is mathematically correct and, unlabelled, commercially
 * dishonest: a buyer reads "Visibility Score: 61.4" as a cross-engine number.
 *
 * Everything here exists to make the denominator visible. Coverage is derived
 * from the answers themselves, never from the environment, so it always
 * describes the numbers actually on screen rather than what the deployment
 * hoped to collect.
 */

/** Denominator for `fraction`: the whole weighted market, currently 1.0. */
export const TOTAL_ASSISTANT_WEIGHT = ASSISTANTS.reduce((sum, a) => sum + a.weight, 0);

/** Below this share of weighted answer volume, the UI must say so unprompted. */
export const COVERAGE_WARNING_THRESHOLD = 0.5;

export interface Coverage {
  /** Assistants actually represented in the results, ordered by weight desc. */
  assistants: Assistant[];
  /** Summed weight of those assistants — the score's real denominator. */
  weight: number;
  /** `weight` over TOTAL_ASSISTANT_WEIGHT. 0 when nothing was answered. */
  fraction: number;
  /** True only when every assistant in ASSISTANTS produced an answer. */
  complete: boolean;
  /** Plain English, safe to render directly next to the metric it scopes. */
  label: string;
}

/**
 * Which assistants produced at least one answer, in ASSISTANTS order.
 * Ids that are not in ASSISTANT_BY_ID are dropped rather than counted at an
 * unknown weight — an unknown surface must not silently inflate coverage.
 */
export function measuredAssistants(results: AnswerResult[]): AssistantId[] {
  const seen = new Set<AssistantId>();
  for (const r of results) {
    if (r.assistant in ASSISTANT_BY_ID) seen.add(r.assistant);
  }
  return ASSISTANTS.filter((a) => seen.has(a.id)).map((a) => a.id);
}

export function coverageOf(results: AnswerResult[]): Coverage {
  const assistants = measuredAssistants(results).map((id) => ASSISTANT_BY_ID[id]);
  const weight = round4(assistants.reduce((sum, a) => sum + a.weight, 0));
  const fraction =
    TOTAL_ASSISTANT_WEIGHT > 0 ? round4(weight / TOTAL_ASSISTANT_WEIGHT) : 0;
  const complete = assistants.length === ASSISTANTS.length;

  return { assistants, weight, fraction, complete, label: describe(assistants, fraction, complete) };
}

/** The surfaces this data says nothing about. */
export function missingAssistants(coverage: Coverage): Assistant[] {
  const present = new Set(coverage.assistants.map((a) => a.id));
  return ASSISTANTS.filter((a) => !present.has(a.id));
}

/**
 * The sentence to show when coverage is thin enough that the headline number
 * would otherwise be read as cross-engine. Names the missing surfaces and why
 * they are missing; null when coverage is broad enough to stand on its own.
 */
export function coverageWarning(coverage: Coverage): string | null {
  if (coverage.fraction >= COVERAGE_WARNING_THRESHOLD) return null;

  const missing = missingAssistants(coverage);
  if (missing.length === 0) return null;
  const missingNames = list(missing.map((a) => a.label));

  if (coverage.assistants.length === 0) {
    return `Nothing has been measured here. ${missingNames} are all absent from this data, so there is no answer volume behind the score.`;
  }

  return `This is ${list(coverage.assistants.map((a) => a.label))} only — ${percent(
    coverage.fraction,
  )} of the answer volume the score's assistant weights describe. ${missingNames} are not measured: Cited has no public answer API it can query for them, so no answer is recorded and they are left out of the score entirely rather than estimated.`;
}

/**
 * Scopes a metric name to what was actually measured, so the tile itself
 * carries the caveat: "Visibility score · Claude only".
 */
export function scopedMetricLabel(metric: string, coverage: Coverage): string {
  if (coverage.assistants.length === 0) return `${metric} · not measured`;
  if (coverage.complete) return metric;
  return `${metric} · ${scope(coverage.assistants)}`;
}

/** Why a given surface carries no answers. Per-surface, not a blanket claim. */
export function unmeasuredReason(assistant: Assistant): string {
  if (assistant.queryable) {
    return "Queryable, but no answer was recorded in this window.";
  }
  return assistant.mode === "proxy"
    ? "No public API. Cited would have to infer this surface, and an inferred number is not a measurement."
    : "No first-party API client is wired in this build, so it is never queried.";
}

// ---------------------------------------------------------------------------
// Wording
// ---------------------------------------------------------------------------

function describe(assistants: Assistant[], fraction: number, complete: boolean): string {
  if (assistants.length === 0) return "No assistant answers recorded";
  if (complete) return `${assistants.length} of ${ASSISTANTS.length} surfaces`;
  return `${scope(assistants)} — ${percent(fraction)} of tracked answer volume`;
}

/** "Claude only", "Claude and Perplexity", "4 of 6 surfaces". */
function scope(assistants: Assistant[]): string {
  if (assistants.length === 1) return `${assistants[0].label} only`;
  if (assistants.length <= 3) return list(assistants.map((a) => a.label));
  return `${assistants.length} of ${ASSISTANTS.length} surfaces`;
}

function list(names: string[]): string {
  if (names.length === 0) return "none";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Never rounds a real, tiny share down to a flat "0%". */
function percent(fraction: number): string {
  if (fraction <= 0) return "0%";
  const p = fraction * 100;
  return p < 1 ? "<1%" : `${Math.round(p)}%`;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
