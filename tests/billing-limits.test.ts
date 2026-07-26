import type Stripe from "stripe";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  intervalFromPriceId,
  isBillingInterval,
  isPaidPlanId,
  periodEndForSubscription,
  planForSubscription,
  planFromPriceId,
  priceIdFor,
  PRICE_IDS,
} from "@/lib/billing/stripe";
import { hasActiveSubscription } from "@/lib/billing/limits";
import { hasLiveSubscription, LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription";
import type { PaidPlanId } from "@/lib/billing/stripe";
import { sellableIntervals } from "@/app/app/billing/_lib/pricing";

/**
 * The price id is the only trustworthy record of what a customer bought, and
 * `planFromPriceId` is what turns it back into a plan — every upgrade, every
 * downgrade and every webhook goes through it. A wrong answer here bills
 * somebody for one plan and gives them another, silently.
 *
 * Price ids live in the environment because they differ between Stripe's test
 * and live modes, so every test states the environment it is asserting about
 * rather than inheriting one. `vitest.config.ts` already blanks DATABASE_URL
 * and ANTHROPIC_API_KEY; the STRIPE_PRICE_* vars are stubbed per test.
 *
 * Entitlement (`hasActiveSubscription`) is covered across every subscription
 * status in tests/limits.test.ts and is not repeated here. What *is* here is
 * the thing that has no coverage anywhere else: how entitlement relates to
 * `hasLiveSubscription`, the rule that decides whether an upgrade goes through
 * Checkout or the billing portal.
 */

const LIVE: Record<string, string> = {
  STRIPE_PRICE_STARTER: "price_starter_month",
  STRIPE_PRICE_STARTER_ANNUAL: "price_starter_year",
  STRIPE_PRICE_GROWTH: "price_growth_month",
  STRIPE_PRICE_GROWTH_ANNUAL: "price_growth_year",
  STRIPE_PRICE_AGENCY: "price_agency_month",
  STRIPE_PRICE_AGENCY_ANNUAL: "price_agency_year",
};

/** Stubs exactly the vars given, and blanks every other STRIPE_PRICE_*. */
function givenPrices(prices: Record<string, string>): void {
  for (const plan of Object.values(PRICE_IDS)) {
    for (const envVar of Object.values(plan)) {
      vi.stubEnv(envVar, prices[envVar] ?? "");
    }
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

// ---------------------------------------------------------------------------

describe("PRICE_IDS", () => {
  it("names an env var for all three paid plans, monthly and annually", () => {
    expect(Object.keys(PRICE_IDS).sort()).toEqual(["agency", "growth", "starter"]);
    for (const [plan, intervals] of Object.entries(PRICE_IDS)) {
      expect(Object.keys(intervals).sort(), plan).toEqual(["month", "year"]);
    }
  });

  it("has no trial price — the trial is never sold", () => {
    expect(Object.keys(PRICE_IDS)).not.toContain("trial");
  });

  it("uses a distinct env var for every plan/interval pair", () => {
    const names = Object.values(PRICE_IDS).flatMap((intervals) => Object.values(intervals));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("isPaidPlanId", () => {
  it("accepts the three sold plans", () => {
    expect(isPaidPlanId("starter")).toBe(true);
    expect(isPaidPlanId("growth")).toBe(true);
    expect(isPaidPlanId("agency")).toBe(true);
  });

  it("rejects the trial, which has no price and cannot be checked out", () => {
    expect(isPaidPlanId("trial")).toBe(false);
  });

  it("rejects anything else a caller might post", () => {
    for (const value of ["", " growth", "GROWTH", "enterprise", "__proto__", "toString"]) {
      expect(isPaidPlanId(value), value).toBe(false);
    }
  });
});

describe("isBillingInterval", () => {
  it("accepts exactly month and year", () => {
    expect(isBillingInterval("month")).toBe(true);
    expect(isBillingInterval("year")).toBe(true);
  });

  it("rejects near misses rather than guessing a billing term", () => {
    for (const value of ["", "monthly", "yearly", "annual", "Month", "week"]) {
      expect(isBillingInterval(value), value).toBe(false);
    }
  });
});

describe("priceIdFor", () => {
  it("reads the env var named by PRICE_IDS", () => {
    givenPrices(LIVE);
    expect(priceIdFor("starter", "month")).toBe("price_starter_month");
    expect(priceIdFor("starter", "year")).toBe("price_starter_year");
    expect(priceIdFor("growth", "month")).toBe("price_growth_month");
    expect(priceIdFor("agency", "year")).toBe("price_agency_year");
  });

  it("is null when the var is unset", () => {
    givenPrices({});
    expect(priceIdFor("growth", "month")).toBeNull();
  });

  it("treats an empty var as unset — `KEY=` is how .env files leave a blank", () => {
    givenPrices({ STRIPE_PRICE_GROWTH: "" });
    expect(priceIdFor("growth", "month")).toBeNull();
  });

  it("reports only the interval that is configured", () => {
    givenPrices({ STRIPE_PRICE_GROWTH: "price_growth_month" });
    expect(priceIdFor("growth", "month")).toBe("price_growth_month");
    expect(priceIdFor("growth", "year")).toBeNull();
  });
});

describe("planFromPriceId", () => {
  it("maps every configured price back to its plan, both intervals", () => {
    givenPrices(LIVE);
    const expected: [string, PaidPlanId][] = [
      ["price_starter_month", "starter"],
      ["price_starter_year", "starter"],
      ["price_growth_month", "growth"],
      ["price_growth_year", "growth"],
      ["price_agency_month", "agency"],
      ["price_agency_year", "agency"],
    ];
    for (const [priceId, plan] of expected) {
      expect(planFromPriceId(priceId), priceId).toBe(plan);
    }
  });

  it("round-trips against priceIdFor for every plan and interval", () => {
    givenPrices(LIVE);
    for (const plan of Object.keys(PRICE_IDS) as PaidPlanId[]) {
      for (const interval of ["month", "year"] as const) {
        const priceId = priceIdFor(plan, interval);
        expect(priceId, `${plan}/${interval}`).not.toBeNull();
        if (priceId === null) throw new Error("unreachable");
        expect(planFromPriceId(priceId), priceId).toBe(plan);
        expect(intervalFromPriceId(priceId), priceId).toBe(interval);
      }
    }
  });

  it("is null for a price we do not sell — a rotated id must not downgrade anyone", () => {
    givenPrices(LIVE);
    expect(planFromPriceId("price_someone_elses")).toBeNull();
    expect(intervalFromPriceId("price_someone_elses")).toBeNull();
  });

  it("is null for the empty string, and does not match an unset plan", () => {
    // The dangerous case: with STRIPE_PRICE_AGENCY unset, priceIdFor returns
    // null for it. An empty price id must not compare equal to "not configured"
    // and hand somebody the Agency plan.
    givenPrices({ STRIPE_PRICE_GROWTH: "price_growth_month" });
    expect(planFromPriceId("")).toBeNull();
    expect(intervalFromPriceId("")).toBeNull();
    expect(planFromPriceId("price_growth_month")).toBe("growth");
    expect(planFromPriceId("price_agency_month")).toBeNull();
  });

  it("is null when nothing at all is configured", () => {
    givenPrices({});
    for (const priceId of Object.values(LIVE)) {
      expect(planFromPriceId(priceId), priceId).toBeNull();
    }
  });

  it("is case-sensitive and whitespace-sensitive, like Stripe's ids", () => {
    givenPrices(LIVE);
    expect(planFromPriceId("PRICE_GROWTH_MONTH")).toBeNull();
    expect(planFromPriceId(" price_growth_month")).toBeNull();
  });

  it("resolves a duplicated price id to the first plan in the ladder", () => {
    // A misconfiguration, not a supported setup: documenting that it is
    // deterministic rather than dependent on object key order at runtime.
    givenPrices({
      STRIPE_PRICE_STARTER: "price_same",
      STRIPE_PRICE_GROWTH: "price_same",
    });
    expect(planFromPriceId("price_same")).toBe("starter");
  });
});

// ---------------------------------------------------------------------------

/** Minimal shape: these two read `items.data[].price.id` and nothing else. */
function subscription(items: { priceId: string; periodEnd?: number }[]): Stripe.Subscription {
  return {
    items: {
      data: items.map((item) => ({
        price: { id: item.priceId },
        current_period_end: item.periodEnd,
      })),
    },
  } as unknown as Stripe.Subscription;
}

describe("planForSubscription", () => {
  it("takes the first item whose price we recognise", () => {
    givenPrices(LIVE);
    expect(planForSubscription(subscription([{ priceId: "price_growth_month" }]))).toBe("growth");
    expect(
      planForSubscription(
        subscription([{ priceId: "price_unknown" }, { priceId: "price_agency_year" }]),
      ),
    ).toBe("agency");
  });

  it("is null when no item matches, so the webhook leaves the plan alone", () => {
    givenPrices(LIVE);
    expect(planForSubscription(subscription([{ priceId: "price_unknown" }]))).toBeNull();
    expect(planForSubscription(subscription([]))).toBeNull();
  });
});

describe("periodEndForSubscription", () => {
  it("takes the furthest item boundary — the date the customer has paid through", () => {
    const end = periodEndForSubscription(
      subscription([
        { priceId: "price_growth_month", periodEnd: 1_800_000_000 },
        { priceId: "price_growth_year", periodEnd: 1_900_000_000 },
      ]),
    );
    expect(end).toEqual(new Date(1_900_000_000 * 1000));
  });

  it("is null when no item carries one", () => {
    expect(periodEndForSubscription(subscription([{ priceId: "price_growth_month" }]))).toBeNull();
    expect(periodEndForSubscription(subscription([]))).toBeNull();
  });
});

// ---------------------------------------------------------------------------

describe("hasLiveSubscription", () => {
  it("is false for a fresh signup: our own trial, which Stripe knows nothing about", () => {
    expect(
      hasLiveSubscription({ stripeSubscriptionId: null, subscriptionStatus: "trialing" }),
    ).toBe(false);
  });

  it("needs both a subscription id and a live status", () => {
    for (const status of LIVE_SUBSCRIPTION_STATUSES) {
      expect(hasLiveSubscription({ stripeSubscriptionId: "sub_1", subscriptionStatus: status }), status)
        .toBe(true);
      expect(hasLiveSubscription({ stripeSubscriptionId: null, subscriptionStatus: status }), status)
        .toBe(false);
    }
  });

  it("is false once the subscription is spent, so Checkout is open again", () => {
    for (const status of ["canceled", "incomplete", "incomplete_expired"]) {
      expect(
        hasLiveSubscription({ stripeSubscriptionId: "sub_1", subscriptionStatus: status }),
        status,
      ).toBe(false);
    }
  });

  it("is false for an empty subscription id, not just null", () => {
    expect(hasLiveSubscription({ stripeSubscriptionId: "", subscriptionStatus: "active" })).toBe(
      false,
    );
  });
});

describe("sellableIntervals", () => {
  /**
   * What the billing page draws a Checkout button for. A button for an
   * interval with no price id can only ever produce `price_not_configured`,
   * so this is what keeps a dead button off the page — and, in the other
   * direction, what stops a configured plan being hidden.
   */
  it("offers both intervals when both prices are configured", () => {
    givenPrices(LIVE);
    expect(sellableIntervals("starter")).toEqual(["month", "year"]);
    expect(sellableIntervals("growth")).toEqual(["month", "year"]);
    expect(sellableIntervals("agency")).toEqual(["month", "year"]);
  });

  it("offers only the interval that has a price", () => {
    givenPrices({ STRIPE_PRICE_GROWTH: "price_growth_month" });
    expect(sellableIntervals("growth")).toEqual(["month"]);

    givenPrices({ STRIPE_PRICE_GROWTH_ANNUAL: "price_growth_year" });
    expect(sellableIntervals("growth")).toEqual(["year"]);
  });

  it("offers nothing for a plan with no prices, so the card explains instead", () => {
    givenPrices({ STRIPE_PRICE_GROWTH: "price_growth_month" });
    expect(sellableIntervals("starter")).toEqual([]);
    expect(sellableIntervals("agency")).toEqual([]);
  });

  it("offers nothing at all when no price is configured", () => {
    givenPrices({});
    for (const plan of Object.keys(PRICE_IDS)) {
      expect(sellableIntervals(plan), plan).toEqual([]);
    }
  });

  it("treats a blank env var as unconfigured — `KEY=` is how .env leaves one", () => {
    givenPrices({ STRIPE_PRICE_GROWTH: "", STRIPE_PRICE_GROWTH_ANNUAL: "price_growth_year" });
    expect(sellableIntervals("growth")).toEqual(["year"]);
  });

  it("offers nothing for the trial or anything else not on the ladder", () => {
    givenPrices(LIVE);
    for (const value of ["trial", "", "enterprise", "GROWTH", "__proto__"]) {
      expect(sellableIntervals(value), value).toEqual([]);
    }
  });

  it("agrees with priceIdFor on every plan and interval", () => {
    givenPrices({ STRIPE_PRICE_STARTER: "price_starter_month", STRIPE_PRICE_AGENCY_ANNUAL: "price_agency_year" });
    for (const plan of Object.keys(PRICE_IDS) as PaidPlanId[]) {
      for (const interval of ["month", "year"] as const) {
        expect(sellableIntervals(plan).includes(interval), `${plan}/${interval}`).toBe(
          priceIdFor(plan, interval) !== null,
        );
      }
    }
  });
});

describe("entitlement versus having a subscription", () => {
  const now = new Date("2026-07-26T00:00:00.000Z");

  /**
   * These two predicates gate different things and must not be collapsed into
   * one. `hasActiveSubscription` decides whether scans run; `hasLiveSubscription`
   * decides whether an upgrade goes through Checkout or the portal.
   */
  it("past_due: not entitled, but Stripe still holds the subscription", () => {
    const org = {
      stripeSubscriptionId: "sub_1",
      subscriptionStatus: "past_due",
      trialEndsAt: null,
    };
    expect(hasActiveSubscription(org, now)).toBe(false);
    // Checkout here would sell them a second subscription while the first is
    // merely awaiting a working card. The portal is the only correct answer.
    expect(hasLiveSubscription(org)).toBe(true);
  });

  it("canceled: neither entitled nor live, so Checkout is the way back", () => {
    const org = {
      stripeSubscriptionId: "sub_1",
      subscriptionStatus: "canceled",
      trialEndsAt: null,
    };
    expect(hasActiveSubscription(org, now)).toBe(false);
    expect(hasLiveSubscription(org)).toBe(false);
  });

  it("our 14-day trial: entitled to scan, with nothing at Stripe to manage", () => {
    const org = {
      stripeSubscriptionId: null,
      subscriptionStatus: "trialing",
      trialEndsAt: "2026-08-05",
    };
    expect(hasActiveSubscription(org, now)).toBe(true);
    expect(hasLiveSubscription(org)).toBe(false);
  });

  it("active: both true", () => {
    const org = {
      stripeSubscriptionId: "sub_1",
      subscriptionStatus: "active",
      trialEndsAt: null,
    };
    expect(hasActiveSubscription(org, now)).toBe(true);
    expect(hasLiveSubscription(org)).toBe(true);
  });
});
