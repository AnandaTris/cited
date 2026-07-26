import { describe, expect, it } from "vitest";

import {
  DEFAULT_PUBLIC_BUDGET_MS,
  MAX_PUBLIC_ASSISTANTS,
  MAX_PUBLIC_PROMPTS,
  PUBLIC_PROMPT_TEMPLATES,
  brandFromDomain,
  derivePublicPrompts,
  fillPattern,
  gradeDomain,
  normalizeCategory,
  plannedPublicCoverage,
  publicScanIsMeasured,
} from "@/lib/scan/public-grader";
import type { AssistantProvider, ProviderAnswer } from "@/lib/scan/provider";
import type { ExtractionTransport } from "@/lib/scan/extract";
import { ASSISTANT_BY_ID } from "@/lib/types";

/**
 * The free public grader — the one surface a stranger reaches with no account.
 *
 * Everything here runs through the real injection seams (`providers`,
 * `transport`, `now`), so no test opens a socket or reads an API key. The suite
 * is weighted towards the two properties that are commercial rather than
 * cosmetic:
 *
 *   1. A modelled run must never look measured, and must never invent a real
 *      third party — no rival names, no publisher domains, no citation rate.
 *   2. A prompt that failed must never be scored as an absence.
 *
 * vitest.config.ts pins ANTHROPIC_API_KEY to "" for the whole run, so the
 * no-provider path is the default and has to be opted out of.
 */

const NOW = new Date("2026-07-26T09:30:00.000Z");

function answer(text: string, sources: string[] = []): ProviderAnswer {
  return { text, sources, latencyMs: 12 };
}

/** A provider that answers every prompt with the same canned text. */
function fakeProvider(
  text = "For this category I would look at Northwind Analytics, Amplitude and Mixpanel.",
): AssistantProvider & { asked: string[] } {
  const asked: string[] = [];
  return {
    id: "claude",
    asked,
    async ask(prompt) {
      asked.push(prompt);
      return answer(text, ["g2.com"]);
    },
  };
}

/** An extraction transport that returns the same canned reading every time. */
function fakeTransport(payload: {
  named_brands: string[];
  sentiment: "positive" | "neutral" | "negative";
  cited_domains: string[];
  excerpt: string;
}): ExtractionTransport {
  return { run: async () => JSON.stringify(payload) };
}

const READING = fakeTransport({
  named_brands: ["Northwind Analytics", "Amplitude", "Mixpanel"],
  sentiment: "positive",
  cited_domains: ["northwind.io"],
  excerpt: "I would look at Northwind Analytics",
});

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

describe("prompt templates", () => {
  it("never exceeds the hard cap", () => {
    expect(PUBLIC_PROMPT_TEMPLATES.length).toBeLessThanOrEqual(MAX_PUBLIC_PROMPTS);
  });

  it("uses only the two slots the page prints", () => {
    for (const template of PUBLIC_PROMPT_TEMPLATES) {
      const slots = [...template.pattern.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      for (const slot of slots) expect(["brand", "category"]).toContain(slot);
    }
  });

  it("leaves no slot unfilled once brand and category are known", () => {
    const prompts = derivePublicPrompts({ brand: "Acme", category: "expense software" });
    expect(prompts).toHaveLength(PUBLIC_PROMPT_TEMPLATES.length);
    for (const prompt of prompts) expect(prompt.text).not.toMatch(/\{|\}/);
  });

  it("keeps the unfilled pattern alongside the filled text, so the page can show both", () => {
    const prompts = derivePublicPrompts({ brand: "Acme", category: "expense software" });
    const first = prompts[0];
    expect(first.pattern).toBe(PUBLIC_PROMPT_TEMPLATES[0].pattern);
    expect(first.text).toBe(
      fillPattern(first.pattern, { brand: "Acme", category: "expense software" }),
    );
  });

  it("weights discovery over brand prompts", () => {
    const discovery = PUBLIC_PROMPT_TEMPLATES.filter((t) => t.intent === "discovery");
    expect(discovery.length).toBeGreaterThanOrEqual(3);
    // A brand prompt always flatters — the buyer already typed your name.
    expect(PUBLIC_PROMPT_TEMPLATES.some((t) => t.intent === "brand")).toBe(false);
  });

  it("derives nothing without both a brand and a category", () => {
    expect(derivePublicPrompts({ brand: "", category: "crm" })).toEqual([]);
    expect(derivePublicPrompts({ brand: "Acme", category: "  " })).toEqual([]);
  });

  it("drops duplicates rather than paying for the same question twice", () => {
    const prompts = derivePublicPrompts({ brand: "Acme", category: "Acme" });
    const texts = prompts.map((p) => p.text.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe("brandFromDomain", () => {
  it("title-cases the registrable label", () => {
    expect(brandFromDomain("northwind-analytics.io")).toBe("Northwind Analytics");
    expect(brandFromDomain("acme.com")).toBe("Acme");
    expect(brandFromDomain("get_stripe.co.uk")).toBe("Get Stripe");
  });
});

describe("normalizeCategory", () => {
  it("lowercases, collapses whitespace and drops trailing punctuation", () => {
    expect(normalizeCategory("  Expense   Management Software! ")).toBe(
      "expense management software",
    );
  });

  it("can normalise to nothing, which is why the route checks the result", () => {
    expect(normalizeCategory("!!")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// Modelled runs — the honesty surface
// ---------------------------------------------------------------------------

describe("gradeDomain, modelled", () => {
  it("reports modelled when no provider is available", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.source).toBe("modelled");
    expect(grade.reason).toMatch(/nothing was asked/i);
    expect(publicScanIsMeasured()).toBe(false);
  });

  it("names no rival, because it cannot know who competes", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.rivals).toEqual([]);
  });

  it("cites no source, because naming a real publisher would be a fabrication", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.sources).toEqual([]);
    for (const result of grade.results) {
      expect(result.sources).toEqual([]);
      expect(result.cited).toBe(false);
    }
  });

  it("reports no citation rate rather than a measured-looking 0%", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.citations).toBeNull();
    expect(grade.score).not.toBeNull();
  });

  it("reports no rank: with no rivals in the field, every placement would be #1", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.averageRank).toBeNull();
    // The underlying rows really are all 1 — that is the artifact being hidden.
    const ranks = grade.results.map((r) => r.rank).filter((r) => r !== null);
    expect(ranks.every((r) => r === 1)).toBe(true);
  });

  it("says in the coverage label that nothing was queried", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.coverage.label).toMatch(/modelled/i);
    expect(grade.coverage.complete).toBe(false);
  });

  it("is deterministic for a domain, so a refresh does not move the number", async () => {
    const input = { domain: "acme.com", category: "expense management software", now: NOW };
    const a = await gradeDomain(input);
    const b = await gradeDomain(input);
    expect(b.score).toBe(a.score);
    expect(b.results.map((r) => r.rank)).toEqual(a.results.map((r) => r.rank));
  });

  it("stays inside one assistant pass", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    const assistants = new Set(grade.results.map((r) => r.assistant));
    expect(assistants.size).toBe(MAX_PUBLIC_ASSISTANTS);
    // One row per prompt, not one per prompt × six surfaces.
    expect(grade.results).toHaveLength(MAX_PUBLIC_PROMPTS);
  });
});

// ---------------------------------------------------------------------------
// Live runs
// ---------------------------------------------------------------------------

describe("gradeDomain, live", () => {
  it("asks exactly the derived prompts, once each", async () => {
    const provider = fakeProvider();
    const grade = await gradeDomain({
      domain: "northwind.io",
      brand: "Northwind Analytics",
      category: "product analytics",
      providers: [provider],
      transport: READING,
      now: NOW,
    });

    expect(grade.source).toBe("live");
    expect(provider.asked).toEqual(grade.prompts.map((p) => p.text));
    expect(provider.asked).toHaveLength(MAX_PUBLIC_PROMPTS);
  });

  it("never fans out past one assistant, however many are offered", async () => {
    const first = fakeProvider();
    const second = { ...fakeProvider(), id: "chatgpt" as const };
    const grade = await gradeDomain({
      domain: "northwind.io",
      category: "product analytics",
      providers: [first, second],
      transport: READING,
      now: NOW,
    });
    expect(new Set(grade.results.map((r) => r.assistant))).toEqual(new Set(["claude"]));
  });

  it("scores from the ranks the extractor computed", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      brand: "Northwind Analytics",
      category: "product analytics",
      providers: [fakeProvider()],
      transport: READING,
      now: NOW,
    });

    expect(grade.results).toHaveLength(MAX_PUBLIC_PROMPTS);
    for (const result of grade.results) expect(result.rank).toBe(1);
    expect(grade.score).toBe(100);
    expect(grade.presence).toBe(100);
    expect(grade.citations).toBe(100);
  });

  it("lists the brands named instead of you, excluding your own aliases", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      brand: "Northwind",
      category: "product analytics",
      providers: [fakeProvider()],
      transport: READING,
      now: NOW,
    });

    const names = grade.rivals.map((r) => r.name);
    // "Northwind Analytics" is the same brand as "Northwind" and must not appear.
    expect(names).toEqual(["Amplitude", "Mixpanel"]);
    expect(grade.rivals[0].mentions).toBe(MAX_PUBLIC_PROMPTS);
  });

  it("derives coverage from the answers, naming the one surface reached", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      category: "product analytics",
      providers: [fakeProvider()],
      transport: READING,
      now: NOW,
    });

    expect(grade.coverage.assistants.map((a) => a.id)).toEqual(["claude"]);
    expect(grade.coverage.weight).toBeCloseTo(ASSISTANT_BY_ID.claude.weight, 5);
    expect(grade.coverage.complete).toBe(false);
    expect(grade.coverage.label).toMatch(/Claude only/i);
  });
});

// ---------------------------------------------------------------------------
// Failure is not absence
// ---------------------------------------------------------------------------

describe("gradeDomain, failures", () => {
  const exploding: AssistantProvider = {
    id: "claude",
    ask: async () => {
      throw new Error("upstream 529 for org_abc123 at https://internal.example/req/42");
    },
  };

  it("records a failure rather than a rank of null", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      category: "product analytics",
      providers: [exploding],
      transport: READING,
      now: NOW,
    });

    expect(grade.failures).toHaveLength(MAX_PUBLIC_PROMPTS);
    expect(grade.results).toEqual([]);
    // A zero here would report an outage as a visibility collapse.
    expect(grade.score).toBeNull();
    expect(grade.presence).toBeNull();
  });

  it("reports no coverage when every prompt failed, rather than claiming the surface", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      category: "product analytics",
      providers: [exploding],
      transport: READING,
      now: NOW,
    });

    expect(grade.coverage.assistants).toEqual([]);
    expect(grade.coverage.weight).toBe(0);
    expect(grade.source).toBe("live");
  });

  it("never leaks a vendor error string to the public", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      category: "product analytics",
      providers: [exploding],
      transport: READING,
      now: NOW,
    });

    for (const failure of grade.failures) {
      expect(failure.reason).not.toMatch(/org_abc123|internal\.example|529/);
      expect(failure.reason.length).toBeGreaterThan(0);
    }
  });

  it("keeps the readable answers when only some prompts fail", async () => {
    let calls = 0;
    const flaky: AssistantProvider = {
      id: "claude",
      ask: async (prompt) => {
        calls += 1;
        if (calls % 2 === 0) throw new Error("nope");
        return answer(`${prompt} — Northwind Analytics leads.`, []);
      },
    };

    const grade = await gradeDomain({
      domain: "northwind.io",
      brand: "Northwind Analytics",
      category: "product analytics",
      providers: [flaky],
      transport: READING,
      now: NOW,
    });

    expect(grade.results.length + grade.failures.length).toBe(MAX_PUBLIC_PROMPTS);
    expect(grade.results.length).toBeGreaterThan(0);
    expect(grade.failures.length).toBeGreaterThan(0);
    expect(grade.score).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Identity echoed back
// ---------------------------------------------------------------------------

describe("gradeDomain, subject", () => {
  it("guesses the brand from the domain and says that it guessed", async () => {
    const grade = await gradeDomain({
      domain: "Northwind-Analytics.IO",
      category: "Product Analytics",
      now: NOW,
    });

    expect(grade.domain).toBe("northwind-analytics.io");
    expect(grade.brand).toBe("Northwind Analytics");
    expect(grade.brandInferred).toBe(true);
    expect(grade.category).toBe("product analytics");
  });

  it("keeps a supplied brand verbatim", async () => {
    const grade = await gradeDomain({
      domain: "northwind.io",
      brand: "Northwind Analytics",
      category: "product analytics",
      now: NOW,
    });
    expect(grade.brand).toBe("Northwind Analytics");
    expect(grade.brandInferred).toBe(false);
  });

  it("stamps the run from the injected clock", async () => {
    const grade = await gradeDomain({
      domain: "acme.com",
      category: "expense management software",
      now: NOW,
    });
    expect(grade.ranAt).toBe(NOW.toISOString());
  });
});

// ---------------------------------------------------------------------------
// Planned coverage, shown before anyone presses the button
// ---------------------------------------------------------------------------

describe("plannedPublicCoverage", () => {
  it("declares the run modelled when nothing can be queried", () => {
    const coverage = plannedPublicCoverage();
    expect(coverage.label).toMatch(/modelled/i);
    expect(coverage.complete).toBe(false);
    expect(coverage.assistants.map((a) => a.id)).toEqual(["claude"]);
  });
});

describe("caps", () => {
  it("keeps the free tool bounded", () => {
    expect(MAX_PUBLIC_PROMPTS).toBeLessThanOrEqual(5);
    expect(MAX_PUBLIC_ASSISTANTS).toBe(1);
    expect(DEFAULT_PUBLIC_BUDGET_MS).toBeLessThanOrEqual(120_000);
  });
});
