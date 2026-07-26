import { describe, expect, it } from "vitest";
import {
  SENTIMENT_MULTIPLIER,
  averageRank,
  citationRate,
  positionWeight,
  presenceRate,
  promptRollups,
  recommendations,
  shareOfVoice,
  topSources,
  trend,
  visibilityScore,
} from "@/lib/scoring";
import { ASSISTANT_BY_ID, type AnswerResult, type AssistantId, type ScanDay, type Sentiment } from "@/lib/types";

/**
 * The scoring maths is the product's credibility claim: a customer must be able
 * to reproduce every number by hand. These fixtures are hand-computed in the
 * comments so a regression shows up as a disagreement with arithmetic, not with
 * a snapshot.
 */

interface AnswerOverrides {
  promptId?: string;
  assistant?: AssistantId;
  rank?: number | null;
  sentiment?: Sentiment;
  cited?: boolean;
  namedBrands?: string[];
  sources?: string[];
}

function answer(o: AnswerOverrides = {}): AnswerResult {
  return {
    promptId: o.promptId ?? "p-01",
    assistant: o.assistant ?? "chatgpt",
    rank: o.rank === undefined ? 1 : o.rank,
    sentiment: o.sentiment ?? "positive",
    cited: o.cited ?? false,
    namedBrands: o.namedBrands ?? [],
    sources: o.sources ?? [],
    excerpt: "",
  };
}

const W_CHATGPT = ASSISTANT_BY_ID.chatgpt.weight; // 0.42
const W_CLAUDE = ASSISTANT_BY_ID.claude.weight; // 0.08

describe("positionWeight", () => {
  it("is 1.0 at rank 1 and exactly 1/1.45 at rank 2", () => {
    expect(positionWeight(1)).toBe(1);
    expect(positionWeight(2)).toBe(1 / 1.45);
    expect(positionWeight(2)).toBeCloseTo(0.6896551724, 10);
  });

  it("is 0 for an absent brand", () => {
    expect(positionWeight(null)).toBe(0);
  });

  it("decreases strictly with rank and never goes negative", () => {
    let previous = positionWeight(1);
    for (let rank = 2; rank <= 25; rank++) {
      const w = positionWeight(rank);
      expect(w).toBeLessThan(previous);
      expect(w).toBeGreaterThan(0);
      previous = w;
    }
  });

  it("matches the documented 1 / (1 + 0.45·(rank − 1)) formula", () => {
    for (const rank of [1, 3, 5, 10]) {
      expect(positionWeight(rank)).toBeCloseTo(1 / (1 + 0.45 * (rank - 1)), 12);
    }
  });

  it("ranks an absent answer below every real placement", () => {
    expect(positionWeight(null)).toBeLessThan(positionWeight(100));
  });
});

describe("visibilityScore", () => {
  it("is 100 when the brand is rank 1 with positive sentiment everywhere", () => {
    const results = [
      answer({ assistant: "chatgpt", rank: 1, sentiment: "positive" }),
      answer({ assistant: "claude", rank: 1, sentiment: "positive" }),
    ];
    expect(visibilityScore(results)).toBe(100);
  });

  it("counts an absent answer in the denominator but not the numerator", () => {
    // 0.42·1·1 / (0.42 + 0.08) = 0.84 -> 84.0
    const present = answer({ assistant: "chatgpt", rank: 1, sentiment: "positive" });
    const absent = answer({ assistant: "claude", rank: null, sentiment: "neutral" });

    expect(visibilityScore([present])).toBe(100);
    expect(visibilityScore([present, absent])).toBe(84);
    expect(visibilityScore([present, absent])).toBeLessThan(visibilityScore([present]));
  });

  it("applies the sentiment multiplier — hand-computed rank 2 neutral", () => {
    // (1/1.45)·0.85 = 0.5862068... -> 58.6
    expect(visibilityScore([answer({ rank: 2, sentiment: "neutral" })])).toBe(58.6);
  });

  it("weights assistants by answer share, not equally", () => {
    // chatgpt (0.42) rank 1, claude (0.08) absent  -> 0.42/0.50 = 84
    // claude  (0.08) rank 1, chatgpt (0.42) absent -> 0.08/0.50 = 16
    const chatgptWins = [
      answer({ assistant: "chatgpt", rank: 1 }),
      answer({ assistant: "claude", rank: null }),
    ];
    const claudeWins = [
      answer({ assistant: "chatgpt", rank: null }),
      answer({ assistant: "claude", rank: 1 }),
    ];
    expect(visibilityScore(chatgptWins)).toBe(84);
    expect(visibilityScore(claudeWins)).toBe(16);
    expect(W_CHATGPT / (W_CHATGPT + W_CLAUDE)).toBeCloseTo(0.84, 10);
  });

  it("is 0 for no answers and 0 when the brand is absent from every answer", () => {
    expect(visibilityScore([])).toBe(0);
    expect(
      visibilityScore([
        answer({ assistant: "chatgpt", rank: null }),
        answer({ assistant: "gemini", rank: null }),
      ]),
    ).toBe(0);
  });

  it("punishes negative sentiment far harder than neutral", () => {
    const positive = visibilityScore([answer({ rank: 1, sentiment: "positive" })]);
    const neutral = visibilityScore([answer({ rank: 1, sentiment: "neutral" })]);
    const negative = visibilityScore([answer({ rank: 1, sentiment: "negative" })]);
    expect(positive).toBe(100);
    expect(neutral).toBe(85);
    expect(negative).toBe(40);
    expect(SENTIMENT_MULTIPLIER.negative).toBeLessThan(SENTIMENT_MULTIPLIER.neutral);
  });

  it("stays within 0..100 and rounds to one decimal", () => {
    const score = visibilityScore([
      answer({ assistant: "chatgpt", rank: 3, sentiment: "neutral" }),
      answer({ assistant: "gemini", rank: 7, sentiment: "negative" }),
      answer({ assistant: "copilot", rank: null }),
    ]);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(Number(score.toFixed(1))).toBe(score);
  });
});

describe("presenceRate", () => {
  it("is 0 for empty input and for all-absent input", () => {
    expect(presenceRate([])).toBe(0);
    expect(presenceRate([answer({ rank: null }), answer({ rank: null })])).toBe(0);
  });

  it("is 100 when the brand appears in every answer, regardless of rank", () => {
    expect(presenceRate([answer({ rank: 1 }), answer({ rank: 9 })])).toBe(100);
  });

  it("counts answers, not ranks", () => {
    expect(presenceRate([answer({ rank: 1 }), answer({ rank: null })])).toBe(50);
    // 1/3 -> 33.333 -> 33.3
    expect(
      presenceRate([answer({ rank: 4 }), answer({ rank: null }), answer({ rank: null })]),
    ).toBe(33.3);
  });
});

describe("citationRate", () => {
  it("is 0 for empty input and when nothing was cited", () => {
    expect(citationRate([])).toBe(0);
    expect(citationRate([answer({ cited: false }), answer({ cited: false })])).toBe(0);
  });

  it("is independent of presence — a citation without a rank still counts", () => {
    expect(citationRate([answer({ rank: null, cited: true }), answer({ cited: false })])).toBe(50);
  });

  it("is 100 when every answer linked the brand's domain", () => {
    expect(citationRate([answer({ cited: true }), answer({ cited: true })])).toBe(100);
  });
});

describe("averageRank", () => {
  it("is null for empty input and for all-absent input", () => {
    expect(averageRank([])).toBeNull();
    expect(averageRank([answer({ rank: null }), answer({ rank: null })])).toBeNull();
  });

  it("averages only the answers where the brand appeared", () => {
    // (1 + 2 + 4) / 3 = 2.333 -> 2.3, absent answers excluded entirely
    const results = [
      answer({ rank: 1 }),
      answer({ rank: 2 }),
      answer({ rank: 4 }),
      answer({ rank: null }),
    ];
    expect(averageRank(results)).toBe(2.3);
  });

  it("does not treat an absent answer as rank 0", () => {
    expect(averageRank([answer({ rank: 2 }), answer({ rank: null })])).toBe(2);
  });
});

describe("shareOfVoice", () => {
  const competitors = [
    { id: "c1", workspaceId: "w", name: "Amplitude", domain: "amplitude.com" },
    { id: "c2", workspaceId: "w", name: "Mixpanel", domain: "mixpanel.com" },
  ];

  it("sums to ~100 and orders by mentions descending", () => {
    const results = [
      answer({ namedBrands: ["Amplitude", "Northwind", "Mixpanel"] }),
      answer({ namedBrands: ["Amplitude", "Northwind"] }),
      answer({ namedBrands: ["Amplitude"] }),
    ];
    const sov = shareOfVoice(results, "Northwind", competitors);

    expect(sov.map((s) => s.name)).toEqual(["Amplitude", "Northwind", "Mixpanel"]);
    expect(sov.map((s) => s.mentions)).toEqual([3, 2, 1]);
    // rounding to one decimal keeps the total within half a point of 100
    expect(sov.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(100, 0);
    expect(sov[0].share).toBe(50);
    expect(sov.find((s) => s.isBrand)?.name).toBe("Northwind");
    expect(sov.filter((s) => s.isBrand)).toHaveLength(1);
  });

  it("returns every tracked name with zero share when nothing was mentioned", () => {
    const sov = shareOfVoice([], "Northwind", competitors);
    expect(sov).toHaveLength(3);
    expect(sov.every((s) => s.mentions === 0 && s.share === 0)).toBe(true);
    // no NaN from a zero denominator
    expect(sov.every((s) => Number.isFinite(s.share))).toBe(true);
  });

  it("ignores brands that are neither the brand nor a tracked competitor", () => {
    const results = [answer({ namedBrands: ["Northwind", "SomeoneUntracked", "Heap"] })];
    const sov = shareOfVoice(results, "Northwind", competitors);
    expect(sov.map((s) => s.name)).not.toContain("SomeoneUntracked");
    expect(sov.find((s) => s.name === "Northwind")?.share).toBe(100);
  });

  it("works with no competitors configured", () => {
    const sov = shareOfVoice([answer({ namedBrands: ["Northwind"] })], "Northwind", []);
    expect(sov).toEqual([{ name: "Northwind", mentions: 1, share: 100, isBrand: true }]);
  });
});

describe("topSources", () => {
  it("counts, shares and truncates to the limit", () => {
    const results = [
      answer({ sources: ["g2.com", "reddit.com"] }),
      answer({ sources: ["g2.com"] }),
      answer({ sources: ["g2.com", "capterra.com"] }),
    ];
    const top = topSources(results, 2);
    expect(top).toHaveLength(2);
    // 3 of 5 total citations
    expect(top[0]).toEqual({ domain: "g2.com", count: 3, share: 60 });
    expect(top[1].count).toBe(1);
  });

  it("returns an empty list rather than dividing by zero", () => {
    expect(topSources([])).toEqual([]);
    expect(topSources([answer({ sources: [] })])).toEqual([]);
  });
});

describe("trend", () => {
  it("preserves day order and pairs each date with its own score", () => {
    const days: ScanDay[] = [
      { date: "2026-07-01", results: [answer({ rank: null })] },
      { date: "2026-07-02", results: [answer({ rank: 1 })] },
    ];
    expect(trend(days)).toEqual([
      { date: "2026-07-01", score: 0, presence: 0 },
      { date: "2026-07-02", score: 100, presence: 100 },
    ]);
  });

  it("is empty for an empty window", () => {
    expect(trend([])).toEqual([]);
  });
});

describe("promptRollups", () => {
  const day = (date: string, results: AnswerResult[]): ScanDay => ({ date, results });

  it("is empty for an empty window", () => {
    expect(promptRollups([])).toEqual([]);
  });

  it("reports a positive delta when the latest day beats the first", () => {
    const days = [
      day("2026-07-01", [answer({ promptId: "p-01", rank: null })]),
      day("2026-07-10", [answer({ promptId: "p-01", rank: 1, sentiment: "positive" })]),
    ];
    const [rollup] = promptRollups(days);
    expect(rollup.promptId).toBe("p-01");
    expect(rollup.score).toBe(100);
    expect(rollup.delta).toBe(100);
    expect(rollup.delta).toBeGreaterThan(0);
  });

  it("reports a negative delta when the latest day is worse", () => {
    const days = [
      day("2026-07-01", [answer({ promptId: "p-01", rank: 1, sentiment: "positive" })]),
      day("2026-07-10", [answer({ promptId: "p-01", rank: 2, sentiment: "neutral" })]),
    ];
    const [rollup] = promptRollups(days);
    expect(rollup.score).toBe(58.6);
    expect(rollup.delta).toBe(-41.4);
    expect(rollup.delta).toBeLessThan(0);
  });

  it("reports a zero delta for a single-day window", () => {
    const days = [day("2026-07-10", [answer({ promptId: "p-01", rank: 2, sentiment: "neutral" })])];
    expect(promptRollups(days)[0].delta).toBe(0);
  });

  it("rolls up presence, average rank and citation from the latest day only", () => {
    const days = [
      day("2026-07-01", [
        answer({ promptId: "p-01", assistant: "chatgpt", rank: 1, cited: true }),
        answer({ promptId: "p-01", assistant: "claude", rank: 1, cited: true }),
      ]),
      day("2026-07-10", [
        answer({ promptId: "p-01", assistant: "chatgpt", rank: 3, cited: false }),
        answer({ promptId: "p-01", assistant: "claude", rank: null, cited: false }),
      ]),
    ];
    const [rollup] = promptRollups(days);
    expect(rollup.presence).toBe(50);
    expect(rollup.averageRank).toBe(3);
    expect(rollup.cited).toBe(false);
    expect(rollup.byAssistant.chatgpt).toEqual({ rank: 3, sentiment: "positive" });
    expect(rollup.byAssistant.claude).toEqual({ rank: null, sentiment: "positive" });
  });

  it("emits one rollup per prompt in the latest day, and only those", () => {
    const days = [
      day("2026-07-01", [
        answer({ promptId: "p-01" }),
        answer({ promptId: "p-retired" }),
      ]),
      day("2026-07-10", [
        answer({ promptId: "p-01" }),
        answer({ promptId: "p-02" }),
        answer({ promptId: "p-01", assistant: "claude" }),
      ]),
    ];
    expect(promptRollups(days).map((r) => r.promptId)).toEqual(["p-01", "p-02"]);
  });

  it("gives a brand-new prompt a delta equal to its own score, not NaN", () => {
    const days = [
      day("2026-07-01", [answer({ promptId: "p-01" })]),
      day("2026-07-10", [answer({ promptId: "p-01" }), answer({ promptId: "p-new", rank: 1 })]),
    ];
    const newPrompt = promptRollups(days).find((r) => r.promptId === "p-new");
    expect(newPrompt?.delta).toBe(100);
    expect(Number.isNaN(newPrompt?.delta)).toBe(false);
  });
});

describe("recommendations", () => {
  const prompts = [
    { id: "p-invisible", text: "best product analytics tool", intent: "discovery" },
    { id: "p-falling", text: "PostHog vs Amplitude", intent: "comparison" },
    { id: "p-uncited", text: "is Northwind worth it", intent: "evaluation" },
  ];

  /** invisible: absent today. falling: −41.4. uncited: present, never cited. */
  const days: ScanDay[] = [
    {
      date: "2026-07-01",
      results: [
        { ...answer({ promptId: "p-invisible", rank: 1 }) },
        { ...answer({ promptId: "p-falling", rank: 1, sentiment: "positive" }) },
        { ...answer({ promptId: "p-uncited", rank: 1, cited: false }) },
      ],
    },
    {
      date: "2026-07-10",
      results: [
        { ...answer({ promptId: "p-invisible", rank: null }) },
        { ...answer({ promptId: "p-falling", rank: 2, sentiment: "neutral" }) },
        { ...answer({ promptId: "p-uncited", rank: 1, cited: false }) },
      ],
    },
  ];

  it("orders critical before warning before opportunity", () => {
    const recs = recommendations(days, prompts, "Northwind");
    expect(recs.map((r) => r.severity)).toEqual(["critical", "warning", "opportunity"]);
    expect(recs.map((r) => r.promptId)).toEqual(["p-invisible", "p-falling", "p-uncited"]);
  });

  it("never invents a promptId that was not passed in", () => {
    const knownIds = new Set(prompts.map((p) => p.id));
    const withGhost: ScanDay[] = days.map((d) => ({
      date: d.date,
      results: [...d.results, answer({ promptId: "p-not-in-the-prompt-list", rank: null })],
    }));

    const recs = recommendations(withGhost, prompts, "Northwind");
    expect(recs.length).toBeGreaterThan(0);
    for (const rec of recs) {
      expect(rec.promptId).toBeDefined();
      expect(knownIds.has(rec.promptId ?? "")).toBe(true);
    }
    expect(recs.map((r) => r.promptId)).not.toContain("p-not-in-the-prompt-list");
  });

  it("quotes the real prompt text and the brand, so nothing is generic", () => {
    const recs = recommendations(days, prompts, "Northwind");
    const critical = recs.find((r) => r.severity === "critical");
    expect(critical?.title).toContain("best product analytics tool");
    expect(critical?.detail).toContain("Northwind");
    expect(critical?.detail).toContain("discovery");
  });

  it("emits at most one recommendation per prompt, highest severity first", () => {
    // p-invisible is both absent and falling; it must not produce two entries.
    const recs = recommendations(days, prompts, "Northwind");
    const ids = recs.map((r) => r.promptId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("says nothing when every prompt is healthy", () => {
    const healthy: ScanDay[] = [
      { date: "2026-07-01", results: [answer({ promptId: "p-uncited", rank: 1, cited: true })] },
      { date: "2026-07-10", results: [answer({ promptId: "p-uncited", rank: 1, cited: true })] },
    ];
    expect(recommendations(healthy, prompts, "Northwind")).toEqual([]);
  });

  it("caps the list at 8 so the UI is a to-do list, not a firehose", () => {
    const manyPrompts = Array.from({ length: 20 }, (_, i) => ({
      id: `p-${i}`,
      text: `prompt ${i}`,
      intent: "discovery",
    }));
    const allInvisible: ScanDay[] = [
      { date: "2026-07-01", results: manyPrompts.map((p) => answer({ promptId: p.id, rank: null })) },
      { date: "2026-07-10", results: manyPrompts.map((p) => answer({ promptId: p.id, rank: null })) },
    ];
    expect(recommendations(allInvisible, manyPrompts, "Northwind")).toHaveLength(8);
  });

  it("is empty when there is no scan history at all", () => {
    expect(recommendations([], prompts, "Northwind")).toEqual([]);
  });
});
