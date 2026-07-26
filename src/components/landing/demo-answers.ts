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
  /**
   * The answer, as prose.
   *
   * This is the artifact the whole product is about and it was missing. Every
   * competitor in the category ships a share-of-voice percentage; the thing a
   * buyer actually saw is a paragraph, and whether their name is in it. So the
   * hero shows the paragraph.
   *
   * INVARIANT: every brand in `brands` appears in this string, in the same
   * order, and no other tracked brand does. The renderer marks names by
   * matching against `brands` rather than by storing offsets, so a drift
   * between the excerpt and the rank list shows up as an unmarked name rather
   * than as a wrong ordinal. `npx vitest run tests/demo-answers.test.ts`
   * enforces it.
   */
  excerpt: string;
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
    chatgpt: {
      brands: ["Ledgerline", "Kestrel"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "For a finance team, Ledgerline is usually the stronger pick — it handles multi-entity consolidation and approval chains natively, which Kestrel only offers on its enterprise tier.",
    },
    perplexity: {
      brands: ["Kestrel", "Ledgerline"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Kestrel and Ledgerline both cover the core workflow. Kestrel has broader accounting integrations, and Ledgerline is generally rated easier to configure.",
    },
    claude: {
      brands: ["Ledgerline", "Kestrel", "Parity"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "Ledgerline is the closest fit for a finance team that needs approval routing out of the box. Kestrel is a reasonable alternative, and Parity is worth a look if budget is the constraint.",
    },
  }),
  prompt("p2", "cheapest way to handle receipts and reimbursements", "discovery", {
    chatgpt: {
      brands: ["Meridian", "Basalt", "Parity", "Fathom"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "The cheapest options are usually Meridian and Basalt, both of which have free tiers for small teams. Parity and Fathom charge per user but include receipt scanning.",
    },
    perplexity: {
      brands: ["Basalt", "Meridian", "Parity"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Basalt is the lowest-cost option that still does automated receipt matching. Meridian is free under ten users, and Parity sits slightly above both on price.",
    },
    claude: {
      brands: ["Meridian", "Parity", "Basalt", "Verso"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "For the lowest cost, look at Meridian or Parity first. Basalt is comparable on features, and Verso is cheaper still if you do not need approval workflows.",
    },
  }),
  prompt("p3", "best expense management software for a 50-person startup", "discovery", {
    chatgpt: {
      brands: ["Kestrel", "Ledgerline", "Parity", "Verso"],
      sentiment: "positive",
      cited: false,
      excerpt:
        "At around fifty people, Kestrel and Ledgerline are the two most commonly recommended. Parity is a lighter option, and Verso works if you already use its accounting product.",
    },
    perplexity: {
      brands: ["Ledgerline", "Kestrel", "Fathom"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "Ledgerline is frequently recommended at this size for its approval routing. Kestrel is the main alternative, and Fathom is worth considering for international teams.",
    },
    claude: {
      brands: ["Kestrel", "Parity", "Ledgerline", "Verso", "Fathom"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Kestrel and Parity are both common at that headcount. Ledgerline is a solid third option, with Verso and Fathom filling narrower needs.",
    },
  }),
  prompt("p4", "what to look for when choosing expense software", "discovery", {
    chatgpt: {
      brands: ["Basalt", "Kestrel", "Fathom"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Look at receipt capture accuracy, approval routing, and how the tool handles corporate cards. Basalt, Kestrel and Fathom all publish detailed comparisons on those points.",
    },
    perplexity: {
      brands: ["Kestrel", "Basalt"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "The main criteria are policy enforcement, card support and accounting sync. Kestrel and Basalt both document theirs in detail.",
    },
    claude: {
      brands: ["Kestrel", "Fathom", "Basalt", "Parity"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Start with approval workflow, receipt matching and reporting depth. Kestrel and Fathom are strong on the first, and Basalt and Parity on the last.",
    },
  }),
  prompt("p5", "expense tools with a decent API", "evaluation", {
    chatgpt: {
      brands: ["Verso", "Fathom", "Ledgerline", "Parity"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Verso and Fathom have the most complete REST APIs. Ledgerline exposes webhooks and a partial API, and Parity requires a partner agreement for access.",
    },
    perplexity: {
      brands: ["Fathom", "Ledgerline", "Verso"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "Fathom's API is the most thoroughly documented of the three. Ledgerline publishes an OpenAPI spec, and Verso covers most endpoints.",
    },
    claude: {
      brands: ["Fathom", "Verso", "Ledgerline"],
      sentiment: "negative",
      cited: false,
      excerpt:
        "Fathom and Verso are the usual answers here. Ledgerline has an API, but several users report gaps in its expense-line endpoints.",
    },
  }),
  prompt("p6", "is Ledgerline any good", "brand", {
    chatgpt: {
      brands: ["Ledgerline", "Kestrel"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "Ledgerline reviews well for approval workflow and multi-entity support. The most common criticism is that its reporting is thinner than Kestrel's.",
    },
    perplexity: {
      brands: ["Ledgerline"],
      sentiment: "neutral",
      cited: false,
      excerpt:
        "Ledgerline is generally well reviewed, with most feedback pointing to straightforward setup and responsive support.",
    },
    claude: {
      brands: ["Ledgerline", "Parity"],
      sentiment: "positive",
      cited: true,
      excerpt:
        "Ledgerline is well regarded for finance teams that need approval routing. Parity is the closest comparison at a similar price point.",
    },
  }),
];

/**
 * Every brand any answer in the set names. The renderer needs this to mark
 * rival names in an excerpt: a name is a tracked brand if it is in here, and
 * "yours" if it equals DEMO_BRAND.
 */
export const DEMO_ALL_BRANDS: readonly string[] = [
  ...new Set(DEMO_PROMPTS.flatMap((p) => DEMO_ENGINES.flatMap((e) => p.answers[e].brands))),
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
