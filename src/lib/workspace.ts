import { modelScan, type ScanMode } from "./engine";
import type { Competitor, ScanDay, TrackedPrompt, Workspace } from "./types";

/**
 * The one place the UI reads data from. Everything downstream — dashboard,
 * prompt table, report — goes through `getWorkspace`, so swapping the demo
 * bundle for a real database later is a change to this file only.
 *
 * The dataset is deterministic on purpose: no Date.now(), no Math.random().
 * A demo that renders different numbers on every request reads as broken, and
 * server/client output has to agree anyway.
 */

/** Frozen "today" for the modelled history. Changing it reshuffles the demo. */
const TODAY_ISO = "2026-07-26";

const HISTORY_DAYS = 90;

export const DEMO_WORKSPACE_ID = "ws-northwind";

/**
 * Constant, never `scanMode()`. This bundle's history comes out of `modelScan`
 * whatever the environment holds, so asking scanMode() here would let an
 * ANTHROPIC_API_KEY flip the demo's label to 'live' while every number on the
 * page is still simulated. What the next scan *could* be is a different
 * question from what this data *is*.
 */
const DEMO_MODE: ScanMode = {
  kind: "modelled",
  reason:
    "The demo workspace is a deterministic simulation. Every number here is generated from a seed, not measured — it shows the shape of the product, not anyone's real visibility.",
};

export interface WorkspaceBundle {
  workspace: Workspace;
  competitors: Competitor[];
  prompts: TrackedPrompt[];
  /** 90 days, oldest first. */
  days: ScanDay[];
  mode: ScanMode;
  /** The ISO date used as "today" when the history was generated. */
  generatedFor: string;
}

// ---------------------------------------------------------------------------
// Demo workspace
// ---------------------------------------------------------------------------

const DEMO_WORKSPACE: Workspace = {
  id: DEMO_WORKSPACE_ID,
  name: "Northwind Analytics",
  brand: "Northwind Analytics",
  domain: "northwind.io",
  category: "product analytics for B2B SaaS",
  plan: "growth",
  createdAt: "2026-02-11",
};

/**
 * Real products in the category. Cited monitors public assistant answers, so
 * the competitor set is public information — the same names a buyer would see.
 */
const DEMO_COMPETITORS: Competitor[] = [
  { id: "c-amplitude", workspaceId: DEMO_WORKSPACE_ID, name: "Amplitude", domain: "amplitude.com" },
  { id: "c-mixpanel", workspaceId: DEMO_WORKSPACE_ID, name: "Mixpanel", domain: "mixpanel.com" },
  { id: "c-posthog", workspaceId: DEMO_WORKSPACE_ID, name: "PostHog", domain: "posthog.com" },
  { id: "c-heap", workspaceId: DEMO_WORKSPACE_ID, name: "Heap", domain: "heap.io" },
  { id: "c-pendo", workspaceId: DEMO_WORKSPACE_ID, name: "Pendo", domain: "pendo.io" },
  { id: "c-june", workspaceId: DEMO_WORKSPACE_ID, name: "June", domain: "june.so" },
];

/** Written the way a buyer types them, not the way a marketer writes them. */
const DEMO_PROMPT_SEEDS: { text: string; intent: TrackedPrompt["intent"] }[] = [
  // Discovery — the majority, because this is where a brand is won or lost.
  { text: "best product analytics tool for a B2B SaaS startup", intent: "discovery" },
  { text: "product analytics tools that don't need a data team", intent: "discovery" },
  { text: "how do I track feature adoption in my SaaS app", intent: "discovery" },
  { text: "cheapest product analytics for early stage startups", intent: "discovery" },
  { text: "self-hosted product analytics with SOC 2", intent: "discovery" },
  { text: "product analytics that works with our warehouse data", intent: "discovery" },
  { text: "tools to find where users drop off in onboarding", intent: "discovery" },
  { text: "best analytics for a product-led growth motion", intent: "discovery" },
  { text: "which product analytics tool has the best free tier", intent: "discovery" },
  { text: "how to measure activation rate without a data engineer", intent: "discovery" },
  // Comparison
  { text: "PostHog vs Amplitude for self-serve SaaS", intent: "comparison" },
  { text: "Mixpanel vs Amplitude pricing at 5 million events", intent: "comparison" },
  { text: "Northwind Analytics vs Mixpanel", intent: "comparison" },
  { text: "alternatives to Heap for a 20-person startup", intent: "comparison" },
  // Evaluation
  { text: "is Northwind Analytics worth it", intent: "evaluation" },
  { text: "Northwind Analytics pricing and limits", intent: "evaluation" },
  { text: "does Northwind Analytics integrate with Snowflake", intent: "evaluation" },
  // Brand
  { text: "what is Northwind Analytics", intent: "brand" },
];

const DEMO_PROMPTS: TrackedPrompt[] = DEMO_PROMPT_SEEDS.map((seed, i) => ({
  id: `p-${String(i + 1).padStart(2, "0")}`,
  workspaceId: DEMO_WORKSPACE_ID,
  text: seed.text,
  intent: seed.intent,
  active: true,
  createdAt: "2026-02-11",
}));

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

const WORKSPACES: Workspace[] = [DEMO_WORKSPACE];

/** 90 days × 18 prompts × 6 assistants is expensive to build; build it once. */
const cache = new Map<string, WorkspaceBundle>();

export function listWorkspaces(): Workspace[] {
  return WORKSPACES;
}

export function getWorkspace(id: string = DEMO_WORKSPACE_ID): WorkspaceBundle {
  const cached = cache.get(id);
  if (cached) return cached;

  const workspace = WORKSPACES.find((w) => w.id === id);
  // Callers pass route params here, so fail loudly rather than silently
  // rendering the demo brand's numbers under someone else's name.
  if (!workspace) throw new Error(`Unknown workspace: ${id}`);

  const bundle = build(workspace);
  cache.set(id, bundle);
  return bundle;
}

function build(workspace: Workspace): WorkspaceBundle {
  const competitors = DEMO_COMPETITORS.filter((c) => c.workspaceId === workspace.id);
  const prompts = DEMO_PROMPTS.filter((p) => p.workspaceId === workspace.id);
  const days = modelScan(workspace, prompts, competitors, TODAY_ISO, HISTORY_DAYS);

  return freezeBundle({
    workspace,
    competitors,
    prompts,
    days,
    mode: DEMO_MODE,
    generatedFor: TODAY_ISO,
  });
}

/**
 * Frozen down to the day level. The ~10k individual answer records are left
 * mutable — freezing each one costs more than the bug it would catch.
 */
function freezeBundle(bundle: WorkspaceBundle): WorkspaceBundle {
  Object.freeze(bundle.workspace);
  bundle.competitors.forEach(Object.freeze);
  bundle.prompts.forEach(Object.freeze);
  bundle.days.forEach(Object.freeze);
  Object.freeze(bundle.competitors);
  Object.freeze(bundle.prompts);
  Object.freeze(bundle.days);
  Object.freeze(bundle.mode);
  return Object.freeze(bundle);
}
