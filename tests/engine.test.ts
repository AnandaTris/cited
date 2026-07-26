import { afterEach, describe, expect, it, vi } from "vitest";
import { isoDaysAgo, modelScan, scanMode } from "@/lib/engine";
import { ASSISTANTS, type Competitor, type TrackedPrompt, type Workspace } from "@/lib/types";

/**
 * modelScan produces the numbers shown when DATABASE_URL / ANTHROPIC_API_KEY
 * are unset. Its only two obligations: be labelled as modelled, and be
 * *identical* on every call — a demo whose numbers move on refresh reads as
 * broken, and server and client renders have to agree.
 */

const WORKSPACE: Workspace = {
  id: "ws-test",
  name: "Test Co",
  brand: "Testbrand",
  domain: "testbrand.io",
  category: "widgets",
  plan: "growth",
  createdAt: "2026-01-01",
};

const COMPETITORS: Competitor[] = [
  { id: "c1", workspaceId: "ws-test", name: "Alpha", domain: "alpha.com" },
  { id: "c2", workspaceId: "ws-test", name: "Beta", domain: "beta.com" },
  { id: "c3", workspaceId: "ws-test", name: "Gamma", domain: "gamma.com" },
];

const PROMPTS: TrackedPrompt[] = [
  { id: "p-01", workspaceId: "ws-test", text: "best widget", intent: "discovery", active: true, createdAt: "2026-01-01" },
  { id: "p-02", workspaceId: "ws-test", text: "Alpha vs Testbrand", intent: "comparison", active: true, createdAt: "2026-01-01" },
  { id: "p-03", workspaceId: "ws-test", text: "what is Testbrand", intent: "brand", active: true, createdAt: "2026-01-01" },
];

const TODAY = "2026-07-26";

describe("isoDaysAgo", () => {
  it("returns the same day for n = 0", () => {
    expect(isoDaysAgo("2026-07-26", 0)).toBe("2026-07-26");
  });

  it("crosses a month boundary backwards", () => {
    expect(isoDaysAgo("2026-03-01", 1)).toBe("2026-02-28");
    expect(isoDaysAgo("2026-07-01", 1)).toBe("2026-06-30");
    expect(isoDaysAgo("2026-05-01", 3)).toBe("2026-04-28");
  });

  it("crosses a year boundary backwards", () => {
    expect(isoDaysAgo("2026-01-01", 1)).toBe("2025-12-31");
    expect(isoDaysAgo("2026-01-01", 365)).toBe("2025-01-01");
  });

  it("handles February in a leap year and in a common year", () => {
    expect(isoDaysAgo("2024-03-01", 1)).toBe("2024-02-29");
    expect(isoDaysAgo("2025-03-01", 1)).toBe("2025-02-28");
    expect(isoDaysAgo("2024-03-01", 2)).toBe("2024-02-28");
  });

  it("walks back 90 days without drifting", () => {
    expect(isoDaysAgo("2026-07-26", 90)).toBe("2026-04-27");
    // step-by-step and single-jump must agree
    let cursor = "2026-07-26";
    for (let i = 0; i < 90; i++) cursor = isoDaysAgo(cursor, 1);
    expect(cursor).toBe(isoDaysAgo("2026-07-26", 90));
  });

  it("is immune to the host timezone (UTC arithmetic, not local)", () => {
    // A local-time implementation would slip a day for negative-offset zones.
    const original = process.env.TZ;
    try {
      process.env.TZ = "Pacific/Kiritimati"; // UTC+14
      expect(isoDaysAgo("2026-03-01", 1)).toBe("2026-02-28");
      process.env.TZ = "Pacific/Midway"; // UTC−11
      expect(isoDaysAgo("2026-03-01", 1)).toBe("2026-02-28");
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});

describe("modelScan window", () => {
  it("returns exactly `days` days", () => {
    expect(modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 7)).toHaveLength(7);
    expect(modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 1)).toHaveLength(1);
    expect(modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY)).toHaveLength(90);
  });

  it("is ordered oldest first and ends on the given today", () => {
    const days = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    const dates = days.map((d) => d.date);

    expect(dates[0]).toBe(isoDaysAgo(TODAY, 29));
    expect(dates[dates.length - 1]).toBe(TODAY);
    expect([...dates].sort()).toEqual(dates); // ISO dates sort lexicographically
    expect(new Set(dates).size).toBe(dates.length);
    for (let i = 1; i < dates.length; i++) {
      expect(isoDaysAgo(dates[i], 1)).toBe(dates[i - 1]);
    }
  });

  it("produces one answer per active prompt per assistant, every day", () => {
    const days = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 5);
    for (const day of days) {
      expect(day.results).toHaveLength(PROMPTS.length * ASSISTANTS.length);
      expect(new Set(day.results.map((r) => `${r.promptId}|${r.assistant}`)).size).toBe(
        day.results.length,
      );
    }
  });

  it("excludes paused prompts", () => {
    const withPaused = [...PROMPTS, { ...PROMPTS[0], id: "p-paused", active: false }];
    const days = modelScan(WORKSPACE, withPaused, COMPETITORS, TODAY, 3);
    expect(days[0].results.some((r) => r.promptId === "p-paused")).toBe(false);
    expect(days[0].results).toHaveLength(PROMPTS.length * ASSISTANTS.length);
  });

  it("returns days with no results when nothing is tracked", () => {
    const days = modelScan(WORKSPACE, [], COMPETITORS, TODAY, 3);
    expect(days).toHaveLength(3);
    expect(days.every((d) => d.results.length === 0)).toBe(true);
  });
});

describe("modelScan determinism", () => {
  it("produces byte-identical output across two calls", () => {
    const a = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    const b = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("produces different output for a different workspace id", () => {
    const a = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    const b = modelScan({ ...WORKSPACE, id: "ws-other" }, PROMPTS, COMPETITORS, TODAY, 30);
    expect(JSON.stringify(b)).not.toBe(JSON.stringify(a));
    expect(b.map((d) => d.date)).toEqual(a.map((d) => d.date)); // only the answers differ
  });

  it("produces different output for a different today", () => {
    const a = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    const b = modelScan(WORKSPACE, PROMPTS, COMPETITORS, "2026-07-25", 30);
    expect(JSON.stringify(b)).not.toBe(JSON.stringify(a));
  });

  it("keeps today's numbers stable when the backfill window grows", () => {
    // Extending history must not retroactively change what today looked like,
    // or every customer's headline number would move when we lengthen the window.
    const short = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 30);
    const long = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 90);
    expect(JSON.stringify(long[long.length - 1])).toBe(JSON.stringify(short[short.length - 1]));
  });

  it("uses no wall clock — output does not change when time does", () => {
    const before = JSON.stringify(modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 10));
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
      expect(JSON.stringify(modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 10))).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("modelScan answer shape", () => {
  const days = modelScan(WORKSPACE, PROMPTS, COMPETITORS, TODAY, 45);
  const results = days.flatMap((d) => d.results);

  it("never emits rank 0 or a negative rank", () => {
    expect(results.every((r) => r.rank === null || r.rank >= 1)).toBe(true);
  });

  it("names the brand exactly when it has a rank", () => {
    for (const r of results) {
      expect(r.namedBrands.includes(WORKSPACE.brand)).toBe(r.rank !== null);
    }
  });

  it("only claims a citation when the brand's own domain is in the sources", () => {
    for (const r of results) {
      if (r.cited) expect(r.sources).toContain(WORKSPACE.domain);
    }
    // an absent brand is never cited
    expect(results.some((r) => r.rank === null && r.cited)).toBe(false);
  });

  it("emits neutral sentiment for answers the brand is absent from", () => {
    expect(results.filter((r) => r.rank === null).every((r) => r.sentiment === "neutral")).toBe(true);
  });

  it("never repeats a named brand or a source within one answer", () => {
    for (const r of results) {
      expect(new Set(r.namedBrands).size).toBe(r.namedBrands.length);
      expect(new Set(r.sources).size).toBe(r.sources.length);
    }
  });

  it("only names brands that are the workspace or a tracked competitor", () => {
    const known = new Set([WORKSPACE.brand, ...COMPETITORS.map((c) => c.name)]);
    for (const r of results) {
      for (const name of r.namedBrands) expect(known.has(name)).toBe(true);
    }
  });

  it("exercises both present and absent outcomes over a 45-day window", () => {
    // A model that always (or never) places the brand would make every
    // downstream test vacuous.
    expect(results.some((r) => r.rank !== null)).toBe(true);
    expect(results.some((r) => r.rank === null)).toBe(true);
  });

  it("wins brand-intent prompts more often than discovery prompts", () => {
    const rate = (promptId: string) => {
      const forPrompt = results.filter((r) => r.promptId === promptId);
      return forPrompt.filter((r) => r.rank !== null).length / forPrompt.length;
    };
    expect(rate("p-03")).toBeGreaterThan(rate("p-01"));
  });

  it("survives a workspace with no competitors", () => {
    const solo = modelScan(WORKSPACE, PROMPTS, [], TODAY, 3);
    const flat = solo.flatMap((d) => d.results);
    expect(flat.length).toBeGreaterThan(0);
    for (const r of flat) {
      expect(r.namedBrands.every((n) => n === WORKSPACE.brand)).toBe(true);
      expect(Array.isArray(r.sources)).toBe(true);
    }
  });
});

describe("scanMode", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reports modelled, with an explicit not-a-measurement reason, when no API key is set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const mode = scanMode();
    expect(mode.kind).toBe("modelled");
    expect(mode.reason).toMatch(/illustrative|not measurements/i);
    expect(mode.reason.length).toBeGreaterThan(0);
  });

  it("reports live when an API key is set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-not-a-real-key");
    expect(scanMode().kind).toBe("live");
  });
});
