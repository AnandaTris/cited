import { describe, expect, it } from "vitest";

import {
  COVERAGE_WARNING_THRESHOLD,
  TOTAL_ASSISTANT_WEIGHT,
  coverageOf,
  coverageWarning,
  measuredAssistants,
  missingAssistants,
  scopedMetricLabel,
  unmeasuredReason,
} from "@/lib/coverage";
import { ASSISTANTS, ASSISTANT_BY_ID, type AnswerResult, type AssistantId } from "@/lib/types";

/**
 * Coverage is the honesty layer over the score: it is the only thing standing
 * between "61.4 measured on Claude, 8% of the weighted market" and a buyer
 * reading "61.4 across ChatGPT, Gemini, Perplexity, AI Overviews, Copilot and
 * Claude". The numbers below are hand-computed from the weights in types.ts.
 */

function answer(assistant: AssistantId, promptId = "p-01"): AnswerResult {
  return {
    promptId,
    assistant,
    rank: 1,
    sentiment: "positive",
    cited: false,
    namedBrands: ["Northwind Analytics"],
    sources: ["g2.com"],
    excerpt: "…",
  };
}

const ALL: AnswerResult[] = ASSISTANTS.map((a) => answer(a.id));

describe("weights", () => {
  it("sums to exactly 1.0, so fraction is a share of the whole market", () => {
    expect(TOTAL_ASSISTANT_WEIGHT).toBe(1);
  });

  it("marks Claude as the only surface this build can query", () => {
    expect(ASSISTANTS.filter((a) => a.queryable).map((a) => a.id)).toEqual(["claude"]);
  });
});

describe("measuredAssistants", () => {
  it("returns every assistant present, ordered by weight desc", () => {
    expect(measuredAssistants(ALL)).toEqual([
      "chatgpt",
      "ai-overviews",
      "gemini",
      "perplexity",
      "claude",
      "copilot",
    ]);
  });

  it("dedupes across prompts and days", () => {
    const results = [answer("claude", "p-01"), answer("claude", "p-02"), answer("claude", "p-03")];
    expect(measuredAssistants(results)).toEqual(["claude"]);
  });

  it("orders by weight, not by order of appearance", () => {
    expect(measuredAssistants([answer("copilot"), answer("chatgpt")])).toEqual([
      "chatgpt",
      "copilot",
    ]);
  });

  it("is empty for no results", () => {
    expect(measuredAssistants([])).toEqual([]);
  });
});

describe("coverageOf — full coverage", () => {
  const coverage = coverageOf(ALL);

  it("reports fraction 1 and complete true", () => {
    expect(coverage.fraction).toBe(1);
    expect(coverage.complete).toBe(true);
    expect(coverage.weight).toBe(1);
    expect(coverage.assistants).toHaveLength(ASSISTANTS.length);
  });

  it("labels it as all six surfaces without a percentage", () => {
    expect(coverage.label).toBe("6 of 6 surfaces");
  });

  it("has nothing missing and raises no warning", () => {
    expect(missingAssistants(coverage)).toEqual([]);
    expect(coverageWarning(coverage)).toBeNull();
  });

  it("leaves the metric name unscoped", () => {
    expect(scopedMetricLabel("Visibility score", coverage)).toBe("Visibility score");
  });
});

describe("coverageOf — Claude only (what a real live scan produces)", () => {
  const coverage = coverageOf([answer("claude", "p-01"), answer("claude", "p-02")]);

  it("reports Claude's weight of 0.08 as the fraction", () => {
    expect(coverage.weight).toBe(ASSISTANT_BY_ID.claude.weight);
    expect(coverage.fraction).toBeCloseTo(0.08, 5);
    expect(coverage.complete).toBe(false);
  });

  it("labels the score with the share of answer volume it actually covers", () => {
    expect(coverage.label).toBe("Claude only — 8% of tracked answer volume");
  });

  it("scopes the metric name so the tile cannot read as cross-engine", () => {
    expect(scopedMetricLabel("Visibility score", coverage)).toBe(
      "Visibility score · Claude only",
    );
  });

  it("names every missing surface, worst-weighted first", () => {
    expect(missingAssistants(coverage).map((a) => a.id)).toEqual([
      "chatgpt",
      "ai-overviews",
      "gemini",
      "perplexity",
      "copilot",
    ]);
  });

  it("warns, naming each missing surface and the reason", () => {
    const warning = coverageWarning(coverage);
    expect(warning).not.toBeNull();
    for (const label of ["ChatGPT", "Google AI Overviews", "Gemini", "Perplexity", "Copilot"]) {
      expect(warning).toContain(label);
    }
    expect(warning).toContain("no public answer API");
    // The share is stated in the warning too, not only in the label.
    expect(warning).toContain("8%");
  });

  it("does not claim the missing surfaces were estimated", () => {
    expect(coverageWarning(coverage)).toContain("rather than estimated");
  });
});

describe("coverageOf — empty results", () => {
  const coverage = coverageOf([]);

  it("is a zero state, never NaN", () => {
    expect(coverage.weight).toBe(0);
    expect(coverage.fraction).toBe(0);
    expect(Number.isNaN(coverage.fraction)).toBe(false);
    expect(coverage.assistants).toEqual([]);
    expect(coverage.complete).toBe(false);
  });

  it("says nothing was recorded rather than implying a measured zero", () => {
    expect(coverage.label).toBe("No assistant answers recorded");
    expect(coverage.label).not.toContain("0%");
  });

  it("warns that nothing was measured and names all six surfaces", () => {
    const warning = coverageWarning(coverage);
    expect(warning).toContain("Nothing has been measured");
    for (const a of ASSISTANTS) expect(warning).toContain(a.label);
  });

  it("marks the metric as not measured", () => {
    expect(scopedMetricLabel("Visibility score", coverage)).toBe(
      "Visibility score · not measured",
    );
  });
});

describe("coverageOf — partial coverage in between", () => {
  it("lists two surfaces by name and sums their weights", () => {
    const coverage = coverageOf([answer("claude"), answer("perplexity")]);
    // 0.08 + 0.11 = 0.19
    expect(coverage.weight).toBeCloseTo(0.19, 5);
    expect(coverage.label).toBe("Perplexity and Claude — 19% of tracked answer volume");
    expect(scopedMetricLabel("Presence rate", coverage)).toBe(
      "Presence rate · Perplexity and Claude",
    );
  });

  it("falls back to a count once naming every surface would be noise", () => {
    const coverage = coverageOf([
      answer("chatgpt"),
      answer("gemini"),
      answer("perplexity"),
      answer("claude"),
    ]);
    // 0.42 + 0.14 + 0.11 + 0.08 = 0.75
    expect(coverage.fraction).toBeCloseTo(0.75, 5);
    expect(coverage.label).toBe("4 of 6 surfaces — 75% of tracked answer volume");
  });

  it("stays silent above the warning threshold — it is a caveat, not a nag", () => {
    const coverage = coverageOf([answer("chatgpt"), answer("gemini")]);
    // 0.42 + 0.14 = 0.56, above 0.5
    expect(coverage.fraction).toBeGreaterThan(COVERAGE_WARNING_THRESHOLD);
    expect(coverageWarning(coverage)).toBeNull();
  });

  it("warns at exactly one surface below the threshold", () => {
    // ChatGPT alone is 0.42, under 0.5.
    const coverage = coverageOf([answer("chatgpt")]);
    expect(coverage.fraction).toBeCloseTo(0.42, 5);
    expect(coverageWarning(coverage)).toContain("ChatGPT only");
  });
});

describe("unmeasuredReason", () => {
  it("says no public API for surfaces that can only ever be inferred", () => {
    expect(unmeasuredReason(ASSISTANT_BY_ID["ai-overviews"])).toContain("No public API");
    expect(unmeasuredReason(ASSISTANT_BY_ID.copilot)).toContain("not a measurement");
  });

  it("says no client is wired for surfaces with an API this build does not use", () => {
    expect(unmeasuredReason(ASSISTANT_BY_ID.chatgpt)).toContain("never queried");
  });

  it("does not blame the API for a queryable surface that simply returned nothing", () => {
    const reason = unmeasuredReason(ASSISTANT_BY_ID.claude);
    expect(reason).toContain("no answer was recorded");
    expect(reason).not.toContain("No public API");
  });
});
