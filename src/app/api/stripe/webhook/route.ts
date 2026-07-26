import type Stripe from "stripe";

import { claimStripeEvent, releaseStripeEvent } from "@/lib/billing/events";
import {
  isBillingConfigured,
  periodEndForSubscription,
  planForSubscription,
  stripe,
} from "@/lib/billing/stripe";
import { isDatabaseConfigured } from "@/lib/db/client";
import {
  getOrganizationByStripeCustomer,
  updateSubscription,
} from "@/lib/db/repositories/organizations";
import { isUuid } from "@/lib/db/rows";

/**
 * POST /api/stripe/webhook — the only writer of subscription state.
 *
 * Three rules, in order:
 *
 *   1. Verify the signature against the RAW body. `request.json()` would parse
 *      and re-serialise, and the reserialised bytes never match the signature.
 *   2. Claim the event id before doing anything, and return 200 if it was
 *      already claimed. Stripe redelivers freely; applying an event twice must
 *      be free.
 *   3. Never read a plan out of the payload. The plan is whatever the price id
 *      says it is, because the price id is what the customer was charged for.
 *
 * Anything we do not handle still returns 200 — a 500 on an event we chose to
 * ignore just teaches Stripe to retry it forever.
 */

// Signature verification uses node:crypto.
export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isBillingConfigured() || !isDatabaseConfigured()) {
    return Response.json({ error: "billing_not_configured" }, { status: 503 });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json({ error: "webhook_secret_missing" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "missing_signature" }, { status: 400 });
  }

  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    // The verifier's message quotes the payload back; an unauthenticated caller
    // learns nothing from us beyond "no".
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }

  if (!(await claimStripeEvent(event.id, event.type))) {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    const handled = await apply(event);
    return Response.json({ received: true, handled });
  } catch {
    await releaseStripeEvent(event.id).catch(() => undefined);
    return Response.json({ error: "handler_failed" }, { status: 500 });
  }
}

/** false means acknowledged but not acted on — an ignored type, or no matching org. */
async function apply(event: Stripe.Event): Promise<boolean> {
  switch (event.type) {
    case "checkout.session.completed":
      return applyCheckout(event.data.object);
    case "customer.subscription.created":
    case "customer.subscription.updated":
      return applySubscription(event.data.object, false);
    case "customer.subscription.deleted":
      return applySubscription(event.data.object, true);
    case "invoice.payment_failed":
      return applyPaymentFailure(event.data.object);
    default:
      return false;
  }
}

async function applyCheckout(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.mode !== "subscription") return false;

  const stripeCustomerId = idOf(session.customer);
  if (!stripeCustomerId) return false;

  // The session itself carries no price, and its metadata is only as good as
  // whoever created it. Re-read the subscription from Stripe instead.
  const subscriptionId = idOf(session.subscription);
  const subscription = subscriptionId
    ? await stripe().subscriptions.retrieve(subscriptionId)
    : null;

  const organizationId =
    session.client_reference_id && isUuid(session.client_reference_id)
      ? session.client_reference_id
      : undefined;

  const updated = await updateSubscription({
    organizationId,
    stripeCustomerId,
    stripeSubscriptionId: subscriptionId ?? null,
    plan: subscription ? (planForSubscription(subscription) ?? undefined) : undefined,
    status: subscription?.status,
    currentPeriodEnd: subscription ? periodEndForSubscription(subscription) : null,
  });

  return updated !== null;
}

async function applySubscription(
  subscription: Stripe.Subscription,
  deleted: boolean,
): Promise<boolean> {
  const stripeCustomerId = idOf(subscription.customer);
  if (!stripeCustomerId) return false;

  // The customer id is the binding checkout already persisted; metadata is only
  // the fallback for a subscription created outside our checkout flow.
  const known = await getOrganizationByStripeCustomer(stripeCustomerId);
  const organizationId = known?.id ?? metadataOrganizationId(subscription.metadata);

  // A price we do not recognise leaves the plan alone rather than downgrading
  // somebody because a price id was rotated in the dashboard.
  const plan = deleted ? "trial" : (planForSubscription(subscription) ?? undefined);

  const updated = await updateSubscription({
    organizationId,
    stripeCustomerId,
    stripeSubscriptionId: subscription.id,
    plan,
    status: subscription.status,
    currentPeriodEnd: periodEndForSubscription(subscription),
  });

  return updated !== null;
}

/**
 * Marks the org past_due and touches nothing else. Stripe retries the payment
 * on its own schedule and will send customer.subscription.updated when the
 * outcome is known; the plan stays put so a recovered card restores access
 * without a second checkout.
 */
async function applyPaymentFailure(invoice: Stripe.Invoice): Promise<boolean> {
  const stripeCustomerId = idOf(invoice.customer);
  if (!stripeCustomerId) return false;

  // `invoice.subscription` is gone in this API version — the subscription now
  // hangs off `invoice.parent`. A one-off invoice has none and gates nothing.
  if (!invoice.parent?.subscription_details?.subscription) return false;

  const updated = await updateSubscription({ stripeCustomerId, status: "past_due" });
  return updated !== null;
}

function idOf(value: string | { id: string } | null | undefined): string | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.id;
}

function metadataOrganizationId(metadata: Stripe.Metadata | null): string | undefined {
  const value = metadata?.organization_id;
  return value && isUuid(value) ? value : undefined;
}
