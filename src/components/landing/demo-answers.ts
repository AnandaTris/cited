import type { AssistantId, PromptIntent, Sentiment } from "@/lib/types";

/**
 * The demo workspace the hero instrument replays.
 *
 * Every brand here is invented, including the tracked one. That is deliberate
 * and it is the reason this data may exist at all: the product's one
 * inviolable rule is that modelled data is never presented as a measurement,
 * and the safest form of a simulation is one whose subject does not exist. The
 * hero labels it MODELLED, and nothing in it is attributed to a real company.
 *
 * The shape is the shape of `AnswerResult` — rank is derived from `brands`
 * rather than stored, so the ordinal shown can never disagree with the list it
 * is read from.
 *
 * The prompt order is the argument. `p1` puts the brand at #1 on its own
 * comparison question; `p2` is a discovery question it is absent from
 * entirely. That contrast, on two questions the same buyer asks the same week,
 * is what the product sells.
 */

export const DEMO_BRAND = "Ledgerline";

/** The three surfaces the instrument replays. Read `queryable` for what a live scan reaches. */
export const DEMO_ENGINES: readonly AssistantId[] = ["chatgpt", "perplexity", "claude"];

export interface DemoAnswer {
  /** Brands named, in the order the answer named them. Rank is this index + 1. */
  brands: readonly string[];
  sentiment: Sentiment;
  /** Did the answer link the brand's own domain, rather than someone writing about it? */
  cited: boolean;
}

export interface DemoPrompt {
  id: string;
  text: string;
  intent: PromptIntent;
  answers: Record<AssistantId, DemoAnswer>;
}

/** Only the three replayed surfaces need entries; the type keeps them exhaustive. */
type ReplayAnswers = Pick<Record<AssistantId, DemoAnswer>, "chatgpt" | "perplexity" | "claude">;

function prompt(
  id: string,
  text: string,
  intent: PromptIntent,
  answers: ReplayAnswers,
): DemoPrompt {
  return { id, text, intent, answers: answers as Record<AssistantId, DemoAnswer> };
}

export const DEMO_PROMPTS: readonly DemoPrompt[] = [
  prompt("p1", "Ledgerline vs Kestrel for a finance team", "comparison", {
    chatgpt: { brands: ["Ledgerline", "Kestrel"], sentiment: "positive", cited: true },
    perplexity: { brands: ["Kestrel", "Ledgerline"], sentiment: "neutral", cited: false },
    claude: { brands: ["Ledgerline", "Kestrel", "Parity"], sentiment: "positive", cited: true },
  }),
  prompt("p2", "cheapest way to handle receipts and reimbursements", "discovery", {
    chatgpt: {
      brands: ["Meridian", "Basalt", "Parity", "Fathom"],
      sentiment: "neutral",
      cited: false,
    },
    perplexity: { brands: ["Basalt", "Meridian", "Parity"], sentiment: "neutral", cited: false },
    claude: {
      brands: ["Meridian", "Parity", "Basalt", "Verso"],
      sentiment: "neutral",
      cited: false,
    },
  }),
  prompt("p3", "best expense management software for a 50-person startup", "discovery", {
    chatgpt: {
      brands: ["Kestrel", "Ledgerline", "Parity", "Verso"],
      sentiment: "positive",
      cited: false,
    },
    perplexity: {
      brands: ["Ledgerline", "Kestrel", "Fathom"],
      sentiment: "positive",
      cited: true,
    },
    claude: {
      brands: ["Kestrel", "Parity", "Ledgerline", "Verso", "Fathom"],
      sentiment: "neutral",
      cited: false,
    },
  }),
  prompt("p4", "what to look for when choosing expense software", "discovery", {
    chatgpt: { brands: ["Basalt", "Kestrel", "Fathom"], sentiment: "neutral", cited: false },
    perplexity: { brands: ["Kestrel", "Basalt"], sentiment: "neutral", cited: false },
    claude: {
      brands: ["Kestrel", "Fathom", "Basalt", "Parity"],
      sentiment: "neutral",
      cited: false,
    },
  }),
  prompt("p5", "expense tools with a decent API", "evaluation", {
    chatgpt: {
      brands: ["Verso", "Fathom", "Ledgerline", "Parity"],
      sentiment: "neutral",
      cited: false,
    },
    perplexity: {
      brands: ["Fathom", "Ledgerline", "Verso"],
      sentiment: "positive",
      cited: true,
    },
    claude: { brands: ["Fathom", "Verso", "Ledgerline"], sentiment: "negative", cited: false },
  }),
  prompt("p6", "is Ledgerline any good", "brand", {
    chatgpt: { brands: ["Ledgerline", "Kestrel"], sentiment: "positive", cited: true },
    perplexity: { brands: ["Ledgerline"], sentiment: "neutral", cited: false },
    claude: { brands: ["Ledgerline", "Parity"], sentiment: "positive", cited: true },
  }),
];

/** Tallest answer in the set. Reserved, so the panel never resizes mid-stream. */
export const DEMO_MAX_BRANDS = DEMO_PROMPTS.reduce(
  (max, p) =>
    DEMO_ENGINES.reduce((inner, e) => Math.max(inner, p.answers[e].brands.length), max),
  0,
);

/** 1-based position of the tracked brand, or null when the answer never named it. */
export function demoRank(answer: DemoAnswer): number | null {
  const index = answer.brands.indexOf(DEMO_BRAND);
  return index === -1 ? null : index + 1;
}
