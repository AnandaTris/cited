import { describe, expect, it } from "vitest";
import { MRR_TARGET, PLANS, PLAN_BY_ID, TRIAL, mixToMrr } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

/**
 * The pricing ladder is load-bearing for the business case in BUSINESS.md §4.
 * If a price or a limit moves, the $2k arithmetic has to move with it — these
 * tests are what makes that impossible to do silently.
 */

/** Written out literally: if PlanId gains a member, this list must too. */
const ALL_PLAN_IDS: PlanId[] = ["trial", "starter", "growth", "agency"];

/** Ladder order, cheapest paid tier first. */
const LADDER: PlanId[] = ["starter", "growth", "agency"];

describe("PLANS", () => {
  it("has exactly the three paid tiers, in ladder order", () => {
    expect(PLANS.map((p) => p.id)).toEqual(LADDER);
  });

  it("every id is a valid PlanId and appears once", () => {
    const ids = PLANS.map((p) => p.id);
    for (const id of ids) expect(ALL_PLAN_IDS).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("trial");
  });

  it("matches the documented names and monthly prices", () => {
    expect(PLAN_BY_ID.starter.name).toBe("Track");
    expect(PLAN_BY_ID.starter.monthly).toBe(49);
    expect(PLAN_BY_ID.growth.name).toBe("Signal");
    expect(PLAN_BY_ID.growth.monthly).toBe(129);
    expect(PLAN_BY_ID.agency.name).toBe("Agency");
    expect(PLAN_BY_ID.agency.monthly).toBe(299);
  });

  it("prices strictly increase up the ladder", () => {
    const monthly = LADDER.map((id) => PLAN_BY_ID[id].monthly);
    for (let i = 1; i < monthly.length; i++) {
      expect(monthly[i]).toBeGreaterThan(monthly[i - 1]);
    }
  });

  it("prices annual at the documented 20% discount", () => {
    for (const plan of PLANS) {
      expect(plan.annual).toBeLessThan(plan.monthly);
      expect(plan.annual).toBe(Math.round(plan.monthly * 0.8));
    }
  });

  it("highlights exactly one tier", () => {
    expect(PLANS.filter((p) => p.highlight === true)).toHaveLength(1);
    expect(PLANS.find((p) => p.highlight)?.id).toBe("growth");
  });

  it("gives every tier limits that are positive integers", () => {
    for (const plan of PLANS) {
      for (const [key, value] of Object.entries(plan.limits)) {
        expect(Number.isInteger(value), `${plan.id}.${key}`).toBe(true);
        expect(value, `${plan.id}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("never shrinks a limit as the price goes up", () => {
    const keys = ["prompts", "competitors", "assistants", "workspaces", "seats", "cadence"] as const;
    for (const key of keys) {
      for (let i = 1; i < LADDER.length; i++) {
        const lower = PLAN_BY_ID[LADDER[i - 1]].limits[key];
        const higher = PLAN_BY_ID[LADDER[i]].limits[key];
        expect(higher, `${key}: ${LADDER[i]} vs ${LADDER[i - 1]}`).toBeGreaterThanOrEqual(lower);
      }
    }
  });

  it("never promises more assistants than exist", () => {
    for (const plan of [...PLANS, TRIAL]) {
      expect(plan.limits.assistants).toBeLessThanOrEqual(6);
      expect(plan.limits.cadence).toBeLessThanOrEqual(7);
    }
  });

  it("gives every tier a cta and a non-empty feature list", () => {
    for (const plan of PLANS) {
      expect(plan.cta.length).toBeGreaterThan(0);
      expect(plan.blurb.length).toBeGreaterThan(0);
      expect(plan.features.length).toBeGreaterThan(0);
    }
  });
});

describe("TRIAL", () => {
  it("is free and carries Signal's limits", () => {
    expect(TRIAL.monthly).toBe(0);
    expect(TRIAL.annual).toBe(0);
    expect(TRIAL.limits).toEqual(PLAN_BY_ID.growth.limits);
  });

  it("is not in the paid ladder but is addressable by id", () => {
    expect(PLANS).not.toContain(TRIAL);
    expect(PLAN_BY_ID.trial).toBe(TRIAL);
  });
});

describe("PLAN_BY_ID", () => {
  it("covers every PlanId", () => {
    for (const id of ALL_PLAN_IDS) {
      const plan = PLAN_BY_ID[id];
      expect(plan, id).toBeDefined();
      expect(plan.id).toBe(id);
    }
    expect(Object.keys(PLAN_BY_ID).sort()).toEqual([...ALL_PLAN_IDS].sort());
  });

  it("returns the same object instances as PLANS", () => {
    for (const plan of PLANS) expect(PLAN_BY_ID[plan.id]).toBe(plan);
  });
});

describe("mixToMrr", () => {
  it("is 0 for an empty mix", () => {
    expect(mixToMrr({})).toBe(0);
  });

  it("multiplies each tier's monthly price by its customer count", () => {
    expect(mixToMrr({ starter: 1 })).toBe(49);
    expect(mixToMrr({ growth: 2 })).toBe(258);
    expect(mixToMrr({ starter: 2, growth: 1, agency: 1 })).toBe(2 * 49 + 129 + 299);
    expect(mixToMrr({ starter: 2, growth: 1, agency: 1 })).toBe(526);
  });

  it("counts trials as $0 revenue", () => {
    expect(mixToMrr({ trial: 68 })).toBe(0);
    expect(mixToMrr({ trial: 68, starter: 1 })).toBe(49);
  });

  it("ignores an unknown plan id instead of producing NaN", () => {
    // A stale mix from config or a URL param must not poison the arithmetic.
    const bogus: Partial<Record<PlanId, number>> = { starter: 1 };
    (bogus as Record<string, number>)["enterprise-plus"] = 10;
    expect(mixToMrr(bogus)).toBe(49);
    expect(Number.isNaN(mixToMrr(bogus))).toBe(false);
  });

  it("handles fractional customer counts, which the scenario table uses", () => {
    expect(mixToMrr({ starter: 0.5 })).toBe(24.5);
  });
});

describe("the BUSINESS.md §4 scenarios still clear the target", () => {
  const TOLERANCE = 100; // dollars either side of $2,000

  /** `customers` split by the documented Track/Signal/Agency percentages. */
  const mix = (customers: number, split: [number, number, number]) =>
    mixToMrr({
      starter: customers * split[0],
      growth: customers * split[1],
      agency: customers * split[2],
    });

  it("MRR_TARGET is the $2,000 the plan is written around", () => {
    expect(MRR_TARGET).toBe(2000);
  });

  it("base case: 17 customers at 50/30/20 = $2,091", () => {
    const mrr = mix(17, [0.5, 0.3, 0.2]);
    expect(mrr).toBeCloseTo(2091, 6);
    expect(Math.abs(mrr - MRR_TARGET)).toBeLessThanOrEqual(TOLERANCE);
    expect(mrr / 17).toBeCloseTo(123, 0); // documented ARPU
  });

  it("pessimistic case: 25 customers at 70/25/5 = $2,038", () => {
    const mrr = mix(25, [0.7, 0.25, 0.05]);
    expect(mrr).toBeCloseTo(2037.5, 6);
    expect(Math.abs(mrr - MRR_TARGET)).toBeLessThanOrEqual(TOLERANCE);
    expect(mrr / 25).toBeCloseTo(81.5, 6); // table rounds down to $81
  });

  it("optimistic case: 15 customers at 40/35/25 clears $2,000", () => {
    const mrr = mix(15, [0.4, 0.35, 0.25]);
    expect(mrr).toBeCloseTo(2092.5, 6);
    expect(Math.abs(mrr - MRR_TARGET)).toBeLessThanOrEqual(TOLERANCE);
    expect(mrr / 15).toBeCloseTo(139.5, 6); // table rounds up to $140
  });

  it("every documented scenario is at or above target", () => {
    const scenarios: [number, [number, number, number]][] = [
      [25, [0.7, 0.25, 0.05]],
      [17, [0.5, 0.3, 0.2]],
      [15, [0.4, 0.35, 0.25]],
    ];
    for (const [customers, split] of scenarios) {
      expect(split.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
      expect(mix(customers, split)).toBeGreaterThanOrEqual(MRR_TARGET);
    }
  });
});
