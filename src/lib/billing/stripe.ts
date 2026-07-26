import Stripe from "stripe";
import type { PlanId } from "../types";

/**
 * Stripe wiring.
 *
 * Cited runs in two modes and billing is the sharper edge of that fork: with
 * STRIPE_SECRET_KEY the product takes money, without it there is no checkout,
 * no portal and no webhook. Nothing here may be constructed at import time —
 * a build, a test, and a demo deployment all import this file with no key.
 *
 * Price ids live in the environment rather than in code because they differ
 * between Stripe's test and live modes, and a wrong one silently charges the
 * wrong amount.
 */

/** Everything except `trial`, which is never sold and has no price id. */
export type PaidPlanId = Exclude<PlanId, "trial">;

export type BillingInterval = "month" | "year";

/** PlanId → the env var holding that plan's Stripe price id, per interval. */
export const PRICE_IDS: Record<PaidPlanId, Record<BillingInterval, string>> = {
  starter: { month: "STRIPE_PRICE_STARTER", year: "STRIPE_PRICE_STARTER_ANNUAL" },
  growth: { month: "STRIPE_PRICE_GROWTH", year: "STRIPE_PRICE_GROWTH_ANNUAL" },
  agency: { month: "STRIPE_PRICE_AGENCY", year: "STRIPE_PRICE_AGENCY_ANNUAL" },
};

const PAID_PLAN_IDS = Object.keys(PRICE_IDS) as PaidPlanId[];

export function isPaidPlanId(value: string): value is PaidPlanId {
  return (PAID_PLAN_IDS as string[]).includes(value);
}

export function isBillingInterval(value: string): value is BillingInterval {
  return value === "month" || value === "year";
}

export function isBillingConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

let client: Stripe | null = null;

/**
 * The lazily-constructed client. Throws when unconfigured rather than handing
 * back a client that would 401 on the first call — callers check
 * `isBillingConfigured()` and return 503 before they get here.
 */
export function stripe(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error(
        "STRIPE_SECRET_KEY is not set. Call isBillingConfigured() before touching billing — " +
          "Cited runs without it in demo mode.",
      );
    }
    client = new Stripe(key, {
      // The SDK's types only describe the version it ships with; pinning to
      // anything else would need a @ts-ignore at every call site.
      apiVersion: Stripe.API_VERSION,
      typescript: true,
      maxNetworkRetries: 2,
      appInfo: { name: "Cited" },
    });
  }
  return client;
}

/** Empty string counts as unset — an unset var in a .env file is often `KEY=`. */
export function priceIdFor(plan: PaidPlanId, interval: BillingInterval): string | null {
  const value = process.env[PRICE_IDS[plan][interval]];
  return value ? value : null;
}

/**
 * The only trustworthy way to learn what somebody bought. A webhook payload
 * can name a plan; only the price id is Stripe's own record of the charge.
 */
export function planFromPriceId(priceId: string): PaidPlanId | null {
  if (!priceId) return null;
  for (const plan of PAID_PLAN_IDS) {
    for (const interval of ["month", "year"] as const) {
      if (priceIdFor(plan, interval) === priceId) return plan;
    }
  }
  return null;
}

export function intervalFromPriceId(priceId: string): BillingInterval | null {
  if (!priceId) return null;
  for (const plan of PAID_PLAN_IDS) {
    for (const interval of ["month", "year"] as const) {
      if (priceIdFor(plan, interval) === priceId) return interval;
    }
  }
  return null;
}

/** First item whose price we recognise. null when none of them is ours. */
export function planForSubscription(subscription: Stripe.Subscription): PaidPlanId | null {
  for (const item of subscription.items.data) {
    const plan = planFromPriceId(item.price.id);
    if (plan) return plan;
  }
  return null;
}

/**
 * `current_period_end` no longer lives on the subscription in this API version
 * — it moved onto the subscription items. The furthest item boundary is the
 * date the customer has paid through.
 */
export function periodEndForSubscription(subscription: Stripe.Subscription): Date | null {
  const ends = subscription.items.data
    .map((item) => item.current_period_end)
    .filter((seconds): seconds is number => typeof seconds === "number");
  if (!ends.length) return null;
  return new Date(Math.max(...ends) * 1000);
}

/**
 * Absolute base for Stripe's return URLs. The configured origin wins because
 * the Host header is caller-controlled; falling back to it keeps preview
 * deployments and `next dev` working.
 */
export function appOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(request.url).origin;
}
