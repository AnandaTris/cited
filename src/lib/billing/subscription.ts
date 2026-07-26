/**
 * What Stripe's subscription statuses mean to us.
 *
 * Pure and dependency-free on purpose — the same reason `hasActiveSubscription`
 * sits in limits.ts rather than inside a repository. checkout.ts is
 * `server-only` and reaches for the network; the rule that decides whether
 * somebody gets billed twice should be readable, and testable, without any of
 * that.
 *
 * Entitlement (`hasActiveSubscription`, in ./limits.ts) answers a different
 * question: *may this organization use the product*. This one answers *does
 * Stripe already hold a subscription for it*. A past-due customer is not
 * entitled but very much has a subscription, and sending them through Checkout
 * would charge them for a second one.
 */

export interface SubscriptionState {
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
}

/**
 * Statuses where a subscription exists at Stripe and is not finished with.
 *
 * `incomplete`, `incomplete_expired` and `canceled` are deliberately absent:
 * those customers have nothing live, and Checkout is exactly what they need.
 */
export const LIVE_SUBSCRIPTION_STATUSES: ReadonlySet<string> = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "paused",
]);

/**
 * Whether Stripe already holds a subscription for this organization.
 *
 * Both halves matter. A fresh signup is `trialing` with no subscription id —
 * that is *our* 14-day trial, recorded in Postgres, not one Stripe knows about
 * — so it reads false and Checkout is open to it. An id with a `canceled`
 * status is a spent subscription, and also false.
 */
export function hasLiveSubscription(organization: SubscriptionState): boolean {
  return (
    Boolean(organization.stripeSubscriptionId) &&
    LIVE_SUBSCRIPTION_STATUSES.has(organization.subscriptionStatus)
  );
}
