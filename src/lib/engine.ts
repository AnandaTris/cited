import { liveScanAvailable } from "./scan/provider";
import {
  ASSISTANTS,
  type AnswerResult,
  type AssistantId,
  type Competitor,
  type ScanDay,
  type Sentiment,
  type TrackedPrompt,
  type Workspace,
} from "./types";

/**
 * Two ways to produce answers:
 *
 *   1. `liveScan`   — actually asks the assistants and parses what came back.
 *                     Requires ANTHROPIC_API_KEY; see providers.ts.
 *   2. `modelScan`  — a deterministic model of the same shape, seeded from the
 *                     workspace so a given brand always produces the same
 *                     history. Used for the demo workspace and for the 90-day
 *                     backfill a new customer sees before their first live scan.
 *
 * Both return the same `ScanDay[]`, so everything downstream is identical.
 * The UI always labels which one produced the data — a monitoring product that
 * blurs real and modelled numbers is worthless.
 */

// ---------------------------------------------------------------------------
// Deterministic PRNG — no Math.random, so history is stable across renders.
// ---------------------------------------------------------------------------

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: string): () => number {
  let s = hash(seed) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

function pick<T>(r: () => number, arr: T[]): T {
  return arr[Math.floor(r() * arr.length)];
}

// ---------------------------------------------------------------------------
// Modelled scan
// ---------------------------------------------------------------------------

const GENERIC_SOURCES = [
  "g2.com",
  "reddit.com",
  "capterra.com",
  "producthunt.com",
  "trustradius.com",
  "medium.com",
  "youtube.com",
  "news.ycombinator.com",
];

const SENTIMENTS: Sentiment[] = ["positive", "positive", "neutral", "neutral", "negative"];

/** ISO date `n` days before `today`, computed without Date.now(). */
export function isoDaysAgo(todayIso: string, n: number): string {
  const [y, m, d] = todayIso.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d) - n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function modelScan(
  workspace: Workspace,
  prompts: TrackedPrompt[],
  competitors: Competitor[],
  todayIso: string,
  days = 90,
): ScanDay[] {
  const active = prompts.filter((p) => p.active);
  const out: ScanDay[] = [];

  for (let dayIndex = days - 1; dayIndex >= 0; dayIndex--) {
    const date = isoDaysAgo(todayIso, dayIndex);
    const results: AnswerResult[] = [];

    for (const prompt of active) {
      for (const assistant of ASSISTANTS) {
        results.push(
          modelAnswer(workspace, prompt, competitors, assistant.id, date, dayIndex, days),
        );
      }
    }
    out.push({ date, results });
  }
  return out;
}

function modelAnswer(
  workspace: Workspace,
  prompt: TrackedPrompt,
  competitors: Competitor[],
  assistant: AssistantId,
  date: string,
  dayIndex: number,
  totalDays: number,
): AnswerResult {
  const r = rng(`${workspace.id}|${prompt.id}|${assistant}|${date}`);

  // A slow drift so the trend line has a story rather than pure noise.
  const progress = (totalDays - dayIndex) / totalDays;
  const stable = rng(`${workspace.id}|${prompt.id}|${assistant}`);
  const baseline = 0.25 + stable() * 0.5;
  const drift = (stable() - 0.5) * 0.35 * progress;

  // Brand prompts are easy to win; discovery prompts are where you lose.
  const intentBonus =
    prompt.intent === "brand" ? 0.4 : prompt.intent === "evaluation" ? 0.12 : 0;

  const presence = Math.min(0.97, Math.max(0.02, baseline + drift + intentBonus));
  const appears = r() < presence;

  const pool = competitors.map((c) => c.name);
  const fieldSize = 3 + Math.floor(r() * 3);
  const named: string[] = [];

  if (appears) {
    // Better presence odds also mean a better position in the list.
    const rank = 1 + Math.floor((1 - presence) * r() * 4);
    for (let i = 0; i < fieldSize; i++) {
      if (i === rank - 1) named.push(workspace.brand);
      else if (pool.length) named.push(pool[(i * 2 + Math.floor(r() * pool.length)) % pool.length]);
    }
    if (!named.includes(workspace.brand)) named.unshift(workspace.brand);

    const sources = uniqueSources(r, workspace, competitors, appears);
    return {
      promptId: prompt.id,
      assistant,
      rank: named.indexOf(workspace.brand) + 1,
      sentiment: pick(r, SENTIMENTS),
      cited: sources.includes(workspace.domain),
      namedBrands: dedupe(named),
      sources,
      excerpt: excerptFor(workspace.brand, prompt.text, true),
    };
  }

  for (let i = 0; i < fieldSize; i++) {
    if (pool.length) named.push(pool[(i + Math.floor(r() * pool.length)) % pool.length]);
  }

  return {
    promptId: prompt.id,
    assistant,
    rank: null,
    sentiment: "neutral",
    cited: false,
    namedBrands: dedupe(named),
    sources: uniqueSources(r, workspace, competitors, false),
    excerpt: excerptFor(workspace.brand, prompt.text, false),
  };
}

function uniqueSources(
  r: () => number,
  workspace: Workspace,
  competitors: Competitor[],
  appears: boolean,
): string[] {
  const pool = [
    ...GENERIC_SOURCES,
    ...competitors.map((c) => c.domain),
    ...(appears ? [workspace.domain, workspace.domain] : []),
  ];
  const n = 2 + Math.floor(r() * 3);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const s = pick(r, pool);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

function excerptFor(brand: string, prompt: string, appears: boolean): string {
  return appears
    ? `…for teams evaluating this, ${brand} is one of the options commonly recommended…`
    : `…the tools most often suggested here don't include ${brand}…`;
}

function dedupe(arr: string[]): string[] {
  return [...new Set(arr)];
}

// ---------------------------------------------------------------------------
// Live scan
// ---------------------------------------------------------------------------

export interface ScanMode {
  kind: "live" | "modelled";
  reason: string;
}

/**
 * Asks the scanner, not the environment. An API key on its own never meant a
 * live scan was possible, and claiming 'live' while serving simulated numbers
 * is the one failure this product cannot survive.
 */
export function scanMode(): ScanMode {
  if (liveScanAvailable()) {
    return { kind: "live", reason: "Querying assistants directly." };
  }
  return {
    kind: "modelled",
    reason:
      "No ANTHROPIC_API_KEY set — showing a modelled dataset so you can see the product. Numbers are illustrative, not measurements.",
  };
}
