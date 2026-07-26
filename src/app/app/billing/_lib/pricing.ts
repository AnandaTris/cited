import {
  isPaidPlanId,
  priceIdFor,
  type BillingInterval,
} from "@/lib/billing/stripe";

/**
 * Which intervals of a plan this deployment can actually sell.
 *
 * A Stripe price id is per plan, per interval and per Stripe mode, so a
 * deployment can easily have monthly wired up and annual not — the env var is
 * simply absent, or present and blank. Asking this question while rendering
 * means an interval with no price is never drawn as a button: `startCheckout`
 * would refuse it with `price_not_configured`, and a button whose only possible
 * outcome is an error message is a dead button.
 *
 * The UI asking is a courtesy; src/lib/billing/checkout.ts refusing is the
 * rule. Both read the same env vars through the same `priceIdFor`, so they
 * cannot disagree about what is for sale.
 *
 * Reads `process.env` and is therefore server-only in practice. It is pure with
 * respect to its argument and does not read the clock or the network, which is
 * what makes it testable.
 */
export function sellableIntervals(planId: string): BillingInterval[] {
  if (!isPaidPlanId(planId)) return [];
  return (["month", "year"] as const).filter((interval) => priceIdFor(planId, interval) !== null);
}
