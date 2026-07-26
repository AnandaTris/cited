/**
 * Cited — core domain types.
 *
 * The product answers one question: when a buyer asks an AI assistant a
 * question in your category, does your brand show up, where, and how?
 */

export type AssistantId =
  | "chatgpt"
  | "claude"
  | "perplexity"
  | "gemini"
  | "ai-overviews"
  | "copilot";

export interface Assistant {
  id: AssistantId;
  label: string;
  /** Share of AI-assistant answer volume. Used to weight the visibility score. */
  weight: number;
  /**
   * The surface's API posture: 'live' means the vendor exposes an answer
   * endpoint a monitor could in principle query, 'proxy' means the surface can
   * only ever be inferred. This describes the market, not this build — it is
   * not a claim that Cited reaches the surface. Use `queryable` for that.
   */
  mode: "live" | "proxy";
  /**
   * Whether this build's scanner can actually reach the surface. Exactly one
   * is true today: Claude, via the Anthropic SDK (src/lib/scan/provider.ts
   * reports every other id as unsupported and writes no row for it).
   *
   * Only this flag may be used to claim measurement coverage. Weights sum to
   * 1.0 across all six, so the queryable set is 0.08 of the weighted market —
   * see src/lib/coverage.ts, which is what stops the score being presented as
   * cross-engine when it is not.
   */
  queryable: boolean;
  accent: string;
}

/** Ordered by weight desc. Weights are assumptions, documented in the UI. */
export const ASSISTANTS: Assistant[] = [
  { id: "chatgpt", label: "ChatGPT", weight: 0.42, mode: "live", queryable: false, accent: "#10a37f" },
  { id: "ai-overviews", label: "Google AI Overviews", weight: 0.21, mode: "proxy", queryable: false, accent: "#4285f4" },
  { id: "gemini", label: "Gemini", weight: 0.14, mode: "live", queryable: false, accent: "#8b5cf6" },
  { id: "perplexity", label: "Perplexity", weight: 0.11, mode: "live", queryable: false, accent: "#20b8cd" },
  { id: "claude", label: "Claude", weight: 0.08, mode: "live", queryable: true, accent: "#d97757" },
  { id: "copilot", label: "Copilot", weight: 0.04, mode: "proxy", queryable: false, accent: "#f59e0b" },
];

export const ASSISTANT_BY_ID: Record<AssistantId, Assistant> = Object.fromEntries(
  ASSISTANTS.map((a) => [a.id, a]),
) as Record<AssistantId, Assistant>;

/**
 * Buyer-journey intent of a tracked prompt. Discovery prompts are where
 * brands are won or lost; brand prompts are a defensive check.
 */
export type PromptIntent = "discovery" | "comparison" | "evaluation" | "brand";

export const PROMPT_INTENTS: { id: PromptIntent; label: string; blurb: string }[] = [
  { id: "discovery", label: "Discovery", blurb: "Buyer doesn't know you yet. “best X for Y”" },
  { id: "comparison", label: "Comparison", blurb: "Buyer is choosing. “X vs Y”" },
  { id: "evaluation", label: "Evaluation", blurb: "Buyer is validating. “is X any good”" },
  { id: "brand", label: "Brand", blurb: "Buyer named you. “what is X”" },
];

export type Sentiment = "positive" | "neutral" | "negative";

export interface Workspace {
  id: string;
  name: string;
  brand: string;
  domain: string;
  category: string;
  plan: PlanId;
  createdAt: string;
}

export interface Competitor {
  id: string;
  workspaceId: string;
  name: string;
  domain: string;
}

export interface TrackedPrompt {
  id: string;
  workspaceId: string;
  text: string;
  intent: PromptIntent;
  active: boolean;
  createdAt: string;
}

/** One assistant's answer to one tracked prompt on one day. */
export interface AnswerResult {
  promptId: string;
  assistant: AssistantId;
  /** Rank of the brand's first mention among all brands named. null = absent. */
  rank: number | null;
  sentiment: Sentiment;
  /** Did the answer link to the brand's own domain? */
  cited: boolean;
  /** All brands named in the answer, in the order they appear. */
  namedBrands: string[];
  /** Source domains the assistant cited, in order. */
  sources: string[];
  excerpt: string;
}

export interface ScanDay {
  /** ISO date, YYYY-MM-DD */
  date: string;
  results: AnswerResult[];
}

export interface Scan {
  workspaceId: string;
  days: ScanDay[];
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export type PlanId = "trial" | "starter" | "growth" | "agency";

export interface Plan {
  id: PlanId;
  name: string;
  /** USD per month, billed monthly. */
  monthly: number;
  /** USD per month when billed annually. */
  annual: number;
  blurb: string;
  limits: {
    prompts: number;
    competitors: number;
    assistants: number;
    workspaces: number;
    seats: number;
    /** Scans per week. */
    cadence: number;
  };
  features: string[];
  cta: string;
  highlight?: boolean;
}
