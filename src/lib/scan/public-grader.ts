import { coverageOf, type Coverage } from "../coverage";
import { modelScan } from "../engine";
import {
  averageRank,
  citationRate,
  presenceRate,
  topSources,
  visibilityScore,
} from "../scoring";
import {
  ASSISTANT_BY_ID,
  type AnswerResult,
  type AssistantId,
  type PromptIntent,
  type TrackedPrompt,
  type Workspace,
} from "../types";
import {
  ExtractionError,
  extractAnswer,
  rankOf,
  type ExtractionSubject,
  type ExtractionTransport,
} from "./extract";
import { ProviderError, resolveProviders, type AssistantProvider } from "./provider";

/**
 * The free public grader behind /scan.
 *
 * A stranger types a domain and gets their own numbers without an account. That
 * makes this the widest-open door in the product, so three constraints are
 * structural rather than stylistic:
 *
 *   1. The prompts are templates, printed in this file and shown on the page.
 *      "Which prompts did you run?" is the first question a sceptic asks, and
 *      the honest answer is a list they can read, not a claim about research we
 *      did not do. Nothing here is scraped, inferred, or invented from the
 *      brand — it is their category slotted into five fixed shapes.
 *
 *   2. Five prompts, one assistant pass. Every prompt costs two model calls
 *      (ask, then extract), and this is given away. The caps are constants, not
 *      conventions.
 *
 *   3. A run with no live provider is `source: 'modelled'` and says so in
 *      `reason`. A modelled number handed to a stranger who believes it is a
 *      measurement of their brand is the single worst thing this product could
 *      do, so the grade carries the distinction rather than the caller having
 *      to remember it.
 *
 * A prompt that errors is a `failure`, never a rank of null. Absent means the
 * assistant answered and did not name you; failed means we never got an answer.
 * Collapsing the two would report an outage as a visibility collapse.
 */

// ---------------------------------------------------------------------------
// Caps
// ---------------------------------------------------------------------------

/** Hard cap. The templates below must never exceed it. */
export const MAX_PUBLIC_PROMPTS = 5;

/** One assistant pass per run — never the full ASSISTANTS fan-out. */
export const MAX_PUBLIC_ASSISTANTS = 1;

/** Free runs per caller per hour. Enforced in the route, printed on the page. */
export const PUBLIC_SCAN_RUNS_PER_HOUR = 3;

/** Wall clock for a whole run. A public request must not hang on a slow model. */
export const DEFAULT_PUBLIC_BUDGET_MS = 90_000;

/**
 * The only surface Cited can query (see provider.ts). Modelled runs are shaped
 * like this one so the coverage label reads the same either way.
 */
const MODELLED_ASSISTANT: AssistantId = "claude";

const MAX_RIVALS = 8;
const MAX_SOURCES = 6;

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export interface PublicPromptTemplate {
  id: string;
  /**
   * Printed verbatim on the page. `{brand}` and `{category}` are the only
   * slots — if a template ever needs a third, the page has to show it too.
   */
  pattern: string;
  intent: PromptIntent;
  /** Why this question is on the list. Shown next to the prompt. */
  why: string;
}

/**
 * Discovery-weighted on purpose. A brand prompt ("what is Acme") always looks
 * good — the buyer already typed your name — and teaches an agency nothing on a
 * pitch call. Three of the five are questions where your name never appears.
 */
export const PUBLIC_PROMPT_TEMPLATES: readonly PublicPromptTemplate[] = [
  {
    id: "t1",
    pattern: "best {category}",
    intent: "discovery",
    why: "The plainest shape of the question a buyer asks first. Not being named here means not being in the consideration set at all.",
  },
  {
    id: "t2",
    pattern: "best {category} for a small team",
    intent: "discovery",
    why: "The same question with one qualifier. Assistants routinely return a different set of brands, which is where a vendor quietly loses the mid-market.",
  },
  {
    id: "t3",
    // No article before {category}: "a product analytics" reads as a typo, and
    // a template a visitor can see has to survive being read.
    pattern: "what should I look for when choosing {category}",
    intent: "discovery",
    why: "Advice-shaped, with no brand in the question. The answer gets built out of whoever wrote the criteria the assistant is citing.",
  },
  {
    id: "t4",
    pattern: "alternatives to {brand}",
    intent: "comparison",
    why: "Asked by your own customers at renewal, and by every competitor's buyer. Missing from your own alternatives list is the worst version of this.",
  },
  {
    id: "t5",
    pattern: "is {brand} any good",
    intent: "evaluation",
    why: "The last question before a decision. Rank matters less here than how the answer talks about you.",
  },
];

export function fillPattern(
  pattern: string,
  values: { brand: string; category: string },
): string {
  return pattern
    .replaceAll("{brand}", values.brand)
    .replaceAll("{category}", values.category);
}

/**
 * "northwind-analytics.io" → "Northwind Analytics". A guess, and the page says
 * so — the form lets the visitor correct it, because the brand string is what
 * every rank in the report is matched against.
 */
export function brandFromDomain(domain: string): string {
  const label = domain.trim().toLowerCase().split(".")[0] ?? "";
  const words = label.split(/[-_]+/).filter(Boolean);
  if (words.length === 0) return domain.trim();
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Lowercased, whitespace-collapsed, no trailing punctuation. */
export function normalizeCategory(category: string): string {
  return category.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.。!?]+$/u, "");
}

export interface PublicScanPrompt {
  /** Stable within a run: q1…q5. Not persisted anywhere. */
  id: string;
  text: string;
  intent: PromptIntent;
  templateId: string;
  /** The unfilled template, so the page can show the recipe next to the result. */
  pattern: string;
  why: string;
}

export function derivePublicPrompts(input: {
  brand: string;
  category: string;
}): PublicScanPrompt[] {
  const brand = input.brand.trim();
  const category = normalizeCategory(input.category);
  if (!brand || !category) return [];

  const seen = new Set<string>();
  const out: PublicScanPrompt[] = [];

  for (const template of PUBLIC_PROMPT_TEMPLATES) {
    if (out.length >= MAX_PUBLIC_PROMPTS) break;
    const text = fillPattern(template.pattern, { brand, category });
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `q${out.length + 1}`,
      text,
      intent: template.intent,
      templateId: template.id,
      pattern: template.pattern,
      why: template.why,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Coverage
// ---------------------------------------------------------------------------

/**
 * The shared shape from src/lib/coverage.ts. Aliased rather than redefined: the
 * denominator behind a score is the one number in this product that must mean
 * exactly the same thing on /scan, on the dashboard, and in /api/v1.
 */
export type PublicScanCoverage = Coverage;

/**
 * Coverage of a run that reached `assistants`.
 *
 * `coverageOf` reads an answer list only to learn which surfaces are present,
 * so one placeholder row per surface is enough to ask "what would a run that
 * reached these cover?". Nothing is scored from these rows — they never leave
 * this function — and routing through the shared implementation is what keeps
 * the weights, the rounding and the wording identical to everywhere else.
 */
function coverageForAssistants(assistants: readonly AssistantId[]): Coverage {
  return coverageOf(
    assistants.map((assistant) => ({
      promptId: "",
      assistant,
      rank: null,
      sentiment: "neutral" as const,
      cited: false,
      namedBrands: [],
      sources: [],
      excerpt: "",
    })),
  );
}

/**
 * A modelled run measured nothing, so its coverage sentence must not read like
 * a measurement. The surfaces and weights still describe what a real run would
 * have reached — that is the useful part — but the sentence says outright that
 * this one reached none of them.
 */
function modelledCoverage(assistants: readonly AssistantId[]): Coverage {
  const shape = coverageForAssistants(assistants);
  const names = shape.assistants.map((a) => a.label).join(" + ") || "no assistant";
  const only = shape.assistants.length === 1 ? " only" : "";
  return {
    ...shape,
    label: `${names}${only} — ${percent(
      shape.fraction,
    )} of tracked answer volume, had anything been asked. Nothing was: this run is modelled.`,
  };
}

/** The coverage the *next* run would have, for the page to show before you run. */
export function plannedPublicCoverage(): PublicScanCoverage {
  const providers = resolveProviders().providers.slice(0, MAX_PUBLIC_ASSISTANTS);
  return providers.length > 0
    ? coverageForAssistants(providers.map((p) => p.id))
    : modelledCoverage([MODELLED_ASSISTANT]);
}

/** Whether a run started right now would query a real assistant. */
export function publicScanIsMeasured(): boolean {
  return resolveProviders().providers.length > 0;
}

// ---------------------------------------------------------------------------
// Grade
// ---------------------------------------------------------------------------

export type PublicScanSource = "live" | "modelled";

export interface PublicScanFailure {
  promptId: string;
  assistant: AssistantId;
  /** Coarse on purpose: this is a public endpoint, not a debug console. */
  reason: string;
}

export interface PublicScanRival {
  name: string;
  mentions: number;
}

export interface PublicScanGrade {
  domain: string;
  /** What every rank was matched against — echoed back so a wrong guess is visible. */
  brand: string;
  /** True when `brand` was guessed from the domain rather than supplied. */
  brandInferred: boolean;
  category: string;
  prompts: PublicScanPrompt[];
  /** One entry per prompt that produced a readable answer. */
  results: AnswerResult[];
  /** Prompts that never produced an answer. Never scored as absent. */
  failures: PublicScanFailure[];
  /** null when nothing readable came back — 0 would read as a measured wipeout. */
  score: number | null;
  presence: number | null;
  /** Always null on a modelled run: nothing was asked, so nothing cited anyone. */
  citations: number | null;
  averageRank: number | null;
  /** Which surfaces these numbers actually describe. Never omit it beside a score. */
  coverage: PublicScanCoverage;
  /** Brands the answers named that are not this one, most-named first. */
  rivals: PublicScanRival[];
  /** Empty on a modelled run — see modelledResults for why. */
  sources: { domain: string; count: number; share: number }[];
  source: PublicScanSource;
  /** Why this run is live or modelled, in one sentence fit to print. */
  reason: string;
  /** ISO instant the run started. */
  ranAt: string;
  durationMs: number;
}

export interface GradeDomainInput {
  domain: string;
  /** Optional — guessed from the domain when blank. */
  brand?: string;
  category: string;
  /** Injectable for tests; defaults to whatever this environment can query. */
  providers?: readonly AssistantProvider[];
  transport?: ExtractionTransport;
  budgetMs?: number;
  signal?: AbortSignal;
  /** Injectable clock. This never runs during render. */
  now?: Date;
}

export async function gradeDomain(input: GradeDomainInput): Promise<PublicScanGrade> {
  const startedAt = Date.now();
  const now = input.now ?? new Date();
  const ranAt = now.toISOString();
  const todayIso = ranAt.slice(0, 10);

  const domain = input.domain.trim().toLowerCase();
  const supplied = (input.brand ?? "").trim();
  const brand = supplied || brandFromDomain(domain);
  const category = normalizeCategory(input.category);
  const prompts = derivePublicPrompts({ brand, category });

  // One assistant pass, always. Two model calls per prompt is what this costs.
  const available = input.providers ? [...input.providers] : resolveProviders().providers;
  const provider = available.slice(0, MAX_PUBLIC_ASSISTANTS).at(0) ?? null;

  const results: AnswerResult[] = [];
  const failures: PublicScanFailure[] = [];
  let source: PublicScanSource;
  let coverage: Coverage;
  let reason: string;

  if (provider) {
    source = "live";
    reason = `Every number below came from asking ${
      ASSISTANT_BY_ID[provider.id].label
    } these ${prompts.length} questions once each, just now.`;

    if (prompts.length > 0) {
      const subject: ExtractionSubject = { brand, domain, competitors: [] };
      const signal = budgetSignal(input.budgetMs ?? DEFAULT_PUBLIC_BUDGET_MS, input.signal);
      const settled = await Promise.all(
        prompts.map((prompt) => runOne(prompt, provider, subject, input.transport, signal)),
      );
      for (const outcome of settled) {
        if (outcome.kind === "answer") results.push(outcome.result);
        else failures.push(outcome.failure);
      }
    }

    // Derived from the answers, never from the plan. If every prompt failed,
    // the honest report is "nothing was measured" — not "Claude, 8%", which
    // would claim a surface this run never got an answer out of.
    coverage = coverageOf(results);
  } else {
    source = "modelled";
    reason =
      "No assistant API key is configured on this deployment, so nothing was asked. These numbers come from a deterministic model seeded from the domain — they show the shape of the report, not this brand's visibility.";
    results.push(
      ...modelledResults({ domain, brand, category }, prompts, todayIso, [MODELLED_ASSISTANT]),
    );
    coverage = modelledCoverage([MODELLED_ASSISTANT]);
  }

  const measured = results.length > 0;

  return {
    domain,
    brand,
    brandInferred: supplied.length === 0,
    category,
    prompts,
    results,
    failures,
    score: measured ? visibilityScore(results) : null,
    presence: measured ? presenceRate(results) : null,
    // Only a live run can have a citation rate. A modelled run cites nothing
    // (see modelledResults), and 0% there would read as a measured zero.
    citations: measured && source === "live" ? citationRate(results) : null,
    // Same for rank, for a subtler reason: the modelled field is empty of
    // competitors by design, so whenever the brand appears it appears alone and
    // the rank is always 1. That is an artifact of refusing to invent rivals,
    // not a modelled placement, and "#1.0 · where you appear" is the most
    // measurement-looking tile on the page. A live run reports it; this does not.
    averageRank: measured && source === "live" ? averageRank(results) : null,
    coverage,
    rivals: countRivals(results, brand),
    sources: topSources(results, MAX_SOURCES),
    source,
    reason,
    ranAt,
    durationMs: Date.now() - startedAt,
  };
}

// ---------------------------------------------------------------------------
// Live pass
// ---------------------------------------------------------------------------

type Outcome =
  | { kind: "answer"; result: AnswerResult }
  | { kind: "failure"; failure: PublicScanFailure };

async function runOne(
  prompt: PublicScanPrompt,
  provider: AssistantProvider,
  subject: ExtractionSubject,
  transport: ExtractionTransport | undefined,
  signal: AbortSignal,
): Promise<Outcome> {
  try {
    const answer = await provider.ask(prompt.text, { signal });
    const extraction = await extractAnswer(answer, subject, { transport, signal });
    return {
      kind: "answer",
      result: { promptId: prompt.id, assistant: provider.id, ...extraction },
    };
  } catch (error) {
    return {
      kind: "failure",
      failure: { promptId: prompt.id, assistant: provider.id, reason: publicReason(error) },
    };
  }
}

/**
 * Deliberately coarse. Vendor error strings can carry request ids, org ids and
 * URLs, and this response goes to anyone on the internet.
 */
function publicReason(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);

  if (name === "AbortError" || name === "TimeoutError" || /abort|timed? ?out/i.test(message)) {
    return "Timed out before the assistant answered.";
  }
  if (error instanceof ExtractionError) {
    return "The assistant answered, but the answer could not be read reliably enough to score.";
  }
  if (error instanceof ProviderError) {
    return "The assistant did not return an answer for this prompt.";
  }
  return "This prompt could not be run.";
}

function budgetSignal(budgetMs: number, caller?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(Math.max(1_000, Math.trunc(budgetMs)));
  return caller ? AbortSignal.any([timeout, caller]) : timeout;
}

// ---------------------------------------------------------------------------
// Modelled pass
// ---------------------------------------------------------------------------

/**
 * Reuses the same deterministic model the demo workspace runs on, with an empty
 * competitor set. That is why a modelled grade names no rivals: we do not know
 * who competes with this brand, and printing plausible-looking company names
 * next to a stranger's domain would be a fabrication, not a simulation.
 *
 * The same rule costs the model its source list. `modelScan` draws citations
 * from a pool of real publishers — g2.com, reddit.com, capterra.com — which is
 * fine for the demo workspace, whose brand is openly fictional, and not fine
 * here: "g2.com, 34%" under a stranger's real domain names a real company as
 * having written about them. Labelling it simulated does not make it not a
 * fabrication, so the rows are stripped of sources and of `cited` instead. The
 * score is untouched by this — visibilityScore reads rank and sentiment only.
 */
function modelledResults(
  subject: { domain: string; brand: string; category: string },
  prompts: readonly PublicScanPrompt[],
  todayIso: string,
  assistants: readonly AssistantId[],
): AnswerResult[] {
  if (prompts.length === 0) return [];

  const workspaceId = `public:${subject.domain}`;
  const workspace: Workspace = {
    id: workspaceId,
    name: subject.brand,
    brand: subject.brand,
    domain: subject.domain,
    category: subject.category,
    plan: "trial",
    createdAt: todayIso,
  };
  const tracked: TrackedPrompt[] = prompts.map((p) => ({
    id: p.id,
    workspaceId,
    text: p.text,
    intent: p.intent,
    active: true,
    createdAt: todayIso,
  }));

  const day = modelScan(workspace, tracked, [], todayIso, 1).at(0);
  if (!day) return [];

  const wanted = new Set<AssistantId>(assistants);
  return day.results
    .filter((r) => wanted.has(r.assistant))
    .map((r) => ({ ...r, sources: [], cited: false }));
}

// ---------------------------------------------------------------------------
// Derived
// ---------------------------------------------------------------------------

/**
 * Everyone the answers named except this brand. `rankOf` is the same matcher
 * the scanner uses, so "Northwind" and "Northwind Analytics" cannot end up
 * listed as this brand's own competitor.
 */
function countRivals(results: readonly AnswerResult[], brand: string): PublicScanRival[] {
  const counts = new Map<string, PublicScanRival>();

  for (const result of results) {
    for (const named of result.namedBrands) {
      const name = named.trim();
      if (!name || rankOf([name], brand) !== null) continue;
      const key = name.toLowerCase();
      const row = counts.get(key);
      if (row) row.mentions += 1;
      else counts.set(key, { name, mentions: 1 });
    }
  }

  return [...counts.values()]
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name))
    .slice(0, MAX_RIVALS);
}

/** Matches the wording in coverage.ts: a real but tiny share never reads "0%". */
function percent(fraction: number): string {
  if (fraction <= 0) return "0%";
  const p = fraction * 100;
  return p < 1 ? "<1%" : `${Math.round(p)}%`;
}
