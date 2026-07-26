import type { Plan, PlanId } from "./types";

/**
 * Pricing ladder. Prices come from the market research in BUSINESS.md, not
 * from taste — $49 sits at the bottom of the observed practical entry band,
 * $129 undercuts Otterly Standard by ~32% per prompt, $299 undercuts Scrunch
 * Growth ($500) while still clearing agency resale margin.
 *
 * Target: $2,000 MRR. Base case is 17 customers at a 50/30/20 tier mix
 * (ARPU $123) = $2,091, off ~68 trials and ~7,000 cold contacts.
 *
 * Prompt tracking is deliberately priced near cost — it is table stakes. The
 * two things nobody else ships, deterministic attribution and drift
 * annotation, are what the ladder actually gates on.
 */
export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Track",
    monthly: 49,
    annual: 39,
    blurb: "Answer the question a client just asked you on a call.",
    limits: { prompts: 25, competitors: 3, assistants: 4, workspaces: 1, seats: 3, cadence: 1 },
    features: [
      "25 tracked prompts",
      "3 competitors",
      "ChatGPT, AI Overviews, AI Mode, Perplexity",
      "Weekly refresh",
      "Model-drift annotations",
      "3 seats, email digest",
    ],
    cta: "Start 14-day trial",
  },
  {
    id: "growth",
    name: "Signal",
    monthly: 129,
    annual: 103,
    blurb: "Stop guessing which half of your Direct traffic is an AI answer.",
    limits: { prompts: 100, competitors: 10, assistants: 6, workspaces: 3, seats: 99, cadence: 7 },
    features: [
      "100 tracked prompts, 3 workspaces",
      "10 competitors, all 6 assistants",
      "Daily refresh on the 4 core models",
      "AI crawler + no-referrer attribution (1 domain)",
      "Citation sources report",
      "API + CSV, 1 white-label PDF/mo",
      "Unlimited seats",
    ],
    cta: "Start 14-day trial",
    highlight: true,
  },
  {
    id: "agency",
    name: "Agency",
    monthly: 299,
    annual: 239,
    blurb: "Ten clients, one login, your logo on every report.",
    limits: { prompts: 350, competitors: 99, assistants: 6, workspaces: 10, seats: 99, cadence: 7 },
    features: [
      "10 client workspaces + 3 pitch workspaces",
      "350 pooled prompts, unlimited competitors",
      "Attribution on all 10 domains",
      "Full white-label: logo + custom report domain",
      "Client read-only logins",
      "Scheduled client digests, API",
    ],
    cta: "Start 14-day trial",
  },
];

export const TRIAL: Plan = {
  id: "trial",
  name: "Trial",
  monthly: 0,
  annual: 0,
  blurb: "14 days of Signal. Card required, cancel any time.",
  limits: { prompts: 100, competitors: 10, assistants: 6, workspaces: 3, seats: 99, cadence: 7 },
  features: [],
  cta: "Start 14-day trial",
};

export const PLAN_BY_ID: Record<PlanId, Plan> = {
  trial: TRIAL,
  ...Object.fromEntries(PLANS.map((p) => [p.id, p])),
} as Record<PlanId, Plan>;

/** The MRR mix the pricing page is designed around. Shown in BUSINESS.md. */
export const MRR_TARGET = 2000;

export function mixToMrr(mix: Partial<Record<PlanId, number>>): number {
  return Object.entries(mix).reduce(
    (sum, [id, n]) => sum + (PLAN_BY_ID[id as PlanId]?.monthly ?? 0) * (n ?? 0),
    0,
  );
}
