import type { PromptIntent } from "@/lib/types";

/**
 * Onboarding suggestions.
 *
 * These are templates filled with the brand and category the customer just
 * typed — nothing here is researched, scraped, or inferred, and the UI says so.
 * They exist because an empty prompt list is the single biggest reason a trial
 * never produces a first scan, not because we know what their buyers ask.
 *
 * Discovery-weighted on purpose: brand prompts always look good and teach the
 * customer nothing.
 */

export interface StarterPrompt {
  text: string;
  intent: PromptIntent;
}

interface Template {
  build: (brand: string, category: string) => string;
  intent: PromptIntent;
  /** A template that reads as nonsense without a category ("best "). */
  needsCategory: boolean;
}

const TEMPLATES: Template[] = [
  { build: (_b, c) => `best ${c}`, intent: "discovery", needsCategory: true },
  { build: (_b, c) => `best ${c} for a small team`, intent: "discovery", needsCategory: true },
  { build: (_b, c) => `how do I choose a ${c}`, intent: "discovery", needsCategory: true },
  { build: (_b, c) => `affordable ${c} for startups`, intent: "discovery", needsCategory: true },
  { build: (_b, c) => `most recommended ${c}`, intent: "discovery", needsCategory: true },
  { build: (_b, c) => `what should I look for in a ${c}`, intent: "discovery", needsCategory: true },
  { build: (b, c) => `${b} vs other ${c} options`, intent: "comparison", needsCategory: true },
  { build: (b) => `alternatives to ${b}`, intent: "comparison", needsCategory: false },
  { build: (b) => `is ${b} any good`, intent: "evaluation", needsCategory: false },
  { build: (b) => `${b} pricing and limits`, intent: "evaluation", needsCategory: false },
  { build: (b) => `what is ${b}`, intent: "brand", needsCategory: false },
];

export function starterPrompts(brand: string, category: string): StarterPrompt[] {
  const b = brand.trim();
  const c = category.trim().toLowerCase();
  if (b.length === 0) return [];

  const seen = new Set<string>();
  const out: StarterPrompt[] = [];

  for (const template of TEMPLATES) {
    if (template.needsCategory && c.length === 0) continue;
    const text = template.build(b, c);
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, intent: template.intent });
  }
  return out;
}
