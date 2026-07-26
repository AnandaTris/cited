import "server-only";

import { headers } from "next/headers";

import { getCurrentUser, hasRole, type CurrentOrganization } from "../auth/current-user";
import { isDatabaseConfigured } from "../db/client";
import { updateSubscription } from "../db/repositories/organizations";
import { hasLiveSubscription } from "./subscription";
import {
  isBillingConfigured,
  isBillingInterval,
  isPaidPlanId,
  priceIdFor,
  stripe,
  type BillingInterval,
  type PaidPlanId,
} from "./stripe";

/**
 * Everything that turns a click into a Stripe-hosted page.
 *
 * There are two callers — the Server Actions behind the buttons on
 * /app/billing, and POST /api/stripe/checkout for programmatic use — and they
 * share this module rather than each implementing the flow. That is the whole
 * point of the file: the UI and the API cannot disagree about who may buy what,
 * because there is only one answer.
 *
 * Nothing here throws for an expected failure. Every refusal comes back as a
 * `BillingFailure` carrying a sentence written for a customer and a status for
 * an API client, so the action can render it in place and the route can return
 * it as JSON without either of them inventing copy.
 *
 * The organization is always resolved from the session cookie and never read
 * from the caller's input: a caller chooses what to buy, never who to bill.
 */

export type BillingFailureCode =
  | "billing_not_configured"
  | "price_not_configured"
  | "unauthorized"
  | "no_organization"
  | "forbidden"
  | "unknown_plan"
  | "invalid_interval"
  | "already_subscribed"
  | "no_billing_account"
  | "stripe_error";

export interface BillingFailure {
  code: BillingFailureCode;
  /** For the route handler. The UI ignores it. */
  status: number;
  /**
   * Safe to render verbatim. It never quotes a Stripe error, an id, or
   * anything else the caller did not already supply — see `stripeFailure`.
   */
  detail: string;
}

/**
 * The refusal arm on its own. Named because `authorize` and the `fail` helpers
 * return *only* this — typing them as the whole `BillingSession` union would
 * force every caller to re-narrow a success case that cannot occur.
 */
export interface BillingRefusal {
  ok: false;
  failure: BillingFailure;
}

export type BillingSession = { ok: true; url: string; id: string } | BillingRefusal;

export interface CheckoutInput {
  /** Untrusted. Checked against the paid ladder before it reaches Stripe. */
  planId: string;
  /** Untrusted. Absent or empty means monthly. */
  interval?: string | null;
}

/**
 * Statuses where a live subscription already exists at Stripe. Sending one of
 * these customers through Checkout again buys them a *second* subscription at
 * full price rather than changing the one they have, so they go to the portal
 * instead — that is where Stripe prorates an upgrade.
 *
 * `incomplete`, `incomplete_expired` and `canceled` are deliberately absent:
 * those customers have nothing live, and Checkout is exactly what they need.
 */
/**
 * Re-exported so the billing page can ask the same question this module
 * enforces — it offers the portal wherever Checkout would double-bill. The page
 * asking is a courtesy; `startCheckout` refusing below is the rule.
 */
export { hasLiveSubscription } from "./subscription";

function fail(code: BillingFailureCode, status: number, detail: string): BillingRefusal {
  return { ok: false, failure: { code, status, detail } };
}

/**
 * A Stripe call failed. The SDK's message quotes ids and sometimes the request
 * payload back, so it goes to the server log and the customer gets a sentence
 * that tells them what to do instead.
 */
function stripeFailure(operation: string, error: unknown): BillingRefusal {
  console.error(`[billing] ${operation} failed`, error);
  return fail(
    "stripe_error",
    502,
    "Stripe did not accept that request. Nothing was charged. Try again in a moment — " +
      "if it keeps happening the Stripe keys on this deployment are probably wrong.",
  );
}

/**
 * Absolute base for the URLs Stripe sends the customer back to.
 *
 * The configured origin wins because the Host header is caller-controlled and
 * these strings become a redirect target. Falling back to the request's own
 * host is what keeps `next dev` and preview deployments working.
 *
 * null means we cannot name ourselves: Stripe requires absolute return URLs, so
 * that is a misconfigured deployment rather than a customer error.
 */
export async function appBaseUrl(): Promise<string | null> {
  const configured = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL;
  if (configured) return configured.replace(/\/+$/, "");

  const inbound = await headers();
  const host = inbound.get("x-forwarded-host") ?? inbound.get("host");
  if (!host) return null;

  const proto = inbound.get("x-forwarded-proto") ?? (isLoopback(host) ? "http" : "https");
  return `${proto}://${host}`;
}

function isLoopback(host: string): boolean {
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

/**
 * Absent or blank means monthly — a form that omits the field still buys
 * something sensible. null means the caller sent a third thing, which is a
 * refusal rather than a silent fallback: guessing what somebody meant to buy is
 * how people get charged for the wrong term.
 */
function parseInterval(raw: string | null | undefined): BillingInterval | null {
  const value = (raw ?? "").trim();
  if (value === "") return "month";
  return isBillingInterval(value) ? value : null;
}

interface Caller {
  organization: CurrentOrganization;
  email: string;
}

/**
 * The four questions every billing operation asks, in order. Anything that
 * lives in a page instead of here is not a check: a Server Action is reachable
 * by direct POST, and so is the route handler.
 */
async function authorize(): Promise<{ ok: true; caller: Caller } | BillingRefusal> {
  if (!isBillingConfigured() || !isDatabaseConfigured()) {
    return fail(
      "billing_not_configured",
      503,
      "Billing is switched off on this deployment — it has no Stripe keys. " +
        "Nothing here can be bought or changed.",
    );
  }

  const auth = await getCurrentUser();
  if (!auth) {
    return fail("unauthorized", 401, "Sign in again — your session has expired.");
  }
  if (!auth.organization) {
    return fail("no_organization", 403, "This account has no organization to bill.");
  }
  if (!hasRole(auth.organization, "owner", "admin")) {
    return fail(
      "forbidden",
      403,
      "Only an owner or admin can change the subscription. Ask one of them to do it.",
    );
  }

  return { ok: true, caller: { organization: auth.organization, email: auth.user.email } };
}

/**
 * Starts a Stripe Checkout Session for a paid plan.
 *
 * Returns the hosted URL rather than redirecting, so the Server Action can
 * redirect and the route handler can answer with JSON — neither behaviour is
 * baked in here.
 */
export async function startCheckout(input: CheckoutInput): Promise<BillingSession> {
  const authorized = await authorize();
  if (!authorized.ok) return authorized;
  const { organization, email } = authorized.caller;

  const interval = parseInterval(input.interval);
  if (!interval) {
    return fail("invalid_interval", 400, "Pick monthly or annual billing.");
  }

  const planId = input.planId.trim();
  if (!isPaidPlanId(planId)) {
    return fail("unknown_plan", 400, "That plan is not one of the ones we sell.");
  }

  if (hasLiveSubscription(organization)) {
    return fail(
      "already_subscribed",
      409,
      "This organization already has a subscription. Change the plan in the billing portal — " +
        "checking out again would start a second subscription and bill you twice.",
    );
  }

  const price = priceIdFor(planId, interval);
  if (!price) {
    // The plan exists; this deployment just has no price id wired for it.
    return fail(
      "price_not_configured",
      503,
      `No Stripe price is configured for the ${planId} plan billed ${interval}ly, so it ` +
        "cannot be bought here yet.",
    );
  }

  const origin = await appBaseUrl();
  if (!origin) return missingOrigin();

  const customerId = await ensureCustomer(organization, email);
  if (typeof customerId !== "string") return customerId;

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      // What the webhook matches on when the customer is new to us.
      client_reference_id: organization.id,
      line_items: [{ price, quantity: 1 }],
      success_url: `${origin}/app/billing?checkout=success`,
      cancel_url: `${origin}/app/billing?checkout=cancelled`,
      allow_promotion_codes: true,
      // Deliberately no plan in the metadata: the webhook derives the plan from
      // the price id, and a second source of truth is a second thing to spoof.
      subscription_data: { metadata: { organization_id: organization.id } },
      metadata: { organization_id: organization.id },
    });

    if (!session.url) {
      return fail(
        "stripe_error",
        502,
        "Stripe created the checkout but returned no link to it. Nothing was charged.",
      );
    }
    return { ok: true, url: session.url, id: session.id };
  } catch (error) {
    return stripeFailure("checkout.sessions.create", error);
  }
}

/**
 * Starts a Stripe Billing Portal session — cards, invoices, plan changes and
 * cancellation, all hosted by Stripe. We never see a card number.
 */
export async function startPortal(): Promise<BillingSession> {
  const authorized = await authorize();
  if (!authorized.ok) return authorized;
  const { organization } = authorized.caller;

  if (!organization.stripeCustomerId) {
    return fail(
      "no_billing_account",
      409,
      "This organization has never checked out, so Stripe has nothing to show yet. " +
        "Start a subscription first.",
    );
  }

  const origin = await appBaseUrl();
  if (!origin) return missingOrigin();

  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: organization.stripeCustomerId,
      return_url: `${origin}/app/billing`,
    });
    return { ok: true, url: session.url, id: session.id };
  } catch (error) {
    return stripeFailure("billingPortal.sessions.create", error);
  }
}

function missingOrigin(): BillingRefusal {
  return fail(
    "billing_not_configured",
    503,
    "This deployment cannot work out its own URL, and Stripe needs one to send you back to. " +
      "Set NEXT_PUBLIC_APP_URL.",
  );
}

/**
 * Reuses the org's customer when it has one. The idempotency key means a
 * double-clicked upgrade cannot leave two customers pointing at the same
 * organization — the unique index on stripe_customer_id would reject the second
 * one anyway, but only after the money moved.
 *
 * Returns the id, or the failure to hand back untouched.
 */
async function ensureCustomer(
  organization: CurrentOrganization,
  email: string,
): Promise<string | BillingRefusal> {
  if (organization.stripeCustomerId) return organization.stripeCustomerId;

  try {
    const customer = await stripe().customers.create(
      {
        email,
        name: organization.name,
        metadata: { organization_id: organization.id },
      },
      { idempotencyKey: `cited-customer-${organization.id}` },
    );

    await updateSubscription({
      organizationId: organization.id,
      stripeCustomerId: customer.id,
    });
    return customer.id;
  } catch (error) {
    return stripeFailure("customers.create", error);
  }
}

/** Re-exported so callers do not need a second import to name a plan. */
export type { BillingInterval, PaidPlanId };
