import { describe, expect, it } from "vitest";

import {
  DEMO_ALL_BRANDS,
  DEMO_BRAND,
  DEMO_ENGINES,
  DEMO_MAX_BRANDS,
  DEMO_PROMPTS,
  demoRank,
} from "@/components/landing/demo-answers";

/**
 * The hero replays a modelled answer as prose, with the brand names marked in
 * place. The mark is derived by matching against `brands` rather than by storing
 * character offsets, so the excerpt and the rank list are two representations of
 * the same fact and can drift apart.
 *
 * They must not. A drift would put the product in the exact position it exists
 * to avoid: an ordinal on screen that the text beside it does not support. These
 * tests are the reason the invariant in `DemoAnswer.excerpt` is safe to rely on.
 */
describe("demo answers", () => {
  const entries = DEMO_PROMPTS.flatMap((prompt) =>
    DEMO_ENGINES.map((engine) => ({
      key: `${prompt.id}/${engine}`,
      prompt,
      answer: prompt.answers[engine],
    })),
  );

  it("covers every replayed engine on every prompt", () => {
    expect(entries).toHaveLength(DEMO_PROMPTS.length * DEMO_ENGINES.length);
    for (const { key, answer } of entries) {
      expect(answer, key).toBeDefined();
      expect(answer.excerpt.length, key).toBeGreaterThan(40);
    }
  });

  it("names every ranked brand in the excerpt, in rank order", () => {
    for (const { key, answer } of entries) {
      const positions = answer.brands.map((brand) => answer.excerpt.indexOf(brand));

      for (const [i, at] of positions.entries()) {
        expect(at, `${key}: "${answer.brands[i]}" missing from excerpt`).toBeGreaterThan(-1);
      }

      const sorted = [...positions].sort((a, b) => a - b);
      expect(positions, `${key}: excerpt names brands out of rank order`).toEqual(sorted);
    }
  });

  it("does not name a tracked brand the rank list omits", () => {
    for (const { key, answer } of entries) {
      const ranked = new Set(answer.brands);
      const strays = DEMO_ALL_BRANDS.filter(
        (brand) => !ranked.has(brand) && answer.excerpt.includes(brand),
      );
      expect(strays, `${key}: excerpt names unranked ${strays.join(", ")}`).toEqual([]);
    }
  });

  it("derives rank from the brand list rather than storing it", () => {
    for (const { key, answer } of entries) {
      const rank = demoRank(answer);
      if (rank === null) {
        expect(answer.brands, key).not.toContain(DEMO_BRAND);
      } else {
        expect(answer.brands[rank - 1], key).toBe(DEMO_BRAND);
      }
    }
  });

  it("keeps the argument the hero is built on: named first on p1, absent on p2", () => {
    const [p1, p2] = DEMO_PROMPTS;
    expect(demoRank(p1.answers.chatgpt)).toBe(1);
    expect(demoRank(p2.answers.chatgpt)).toBeNull();
  });

  it("reserves height for the tallest answer in the set", () => {
    const tallest = Math.max(
      ...entries.map(({ answer }) => answer.brands.length),
    );
    expect(DEMO_MAX_BRANDS).toBe(tallest);
  });

  it("collects every brand the set names", () => {
    const seen = new Set(entries.flatMap(({ answer }) => answer.brands));
    expect([...DEMO_ALL_BRANDS].sort()).toEqual([...seen].sort());
    expect(DEMO_ALL_BRANDS).toContain(DEMO_BRAND);
  });
});
