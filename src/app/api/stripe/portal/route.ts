import { appOrigin, isBillingConfigured, stripe } from "@/lib/billing/stripe";
import { getCurrentUser, hasRole } from "@/lib/auth/current-user";
import { isDatabaseConfigured } from "@/lib/db/client";

/**
 * POST /api/stripe/portal — hand the customer to Stripe to manage their own
 * card, invoices and cancellation. → { "url": "https://billing.stripe.com/..." }
 */

export async function POST(request: Request) {
  if (!isBillingConfigured() || !isDatabaseConfigured()) {
    return Response.json(
      {
        error: "billing_not_configured",
        detail: "This deployment has no Stripe keys — it runs in demo mode.",
      },
      { status: 503 },
    );
  }

  const auth = await getCurrentUser();
  if (!auth) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const organization = auth.organization;
  if (!organization) {
    return Response.json(
      { error: "no_organization", detail: "This account has no organization to bill." },
      { status: 403 },
    );
  }
  if (!hasRole(organization, "owner", "admin")) {
    return Response.json(
      { error: "forbidden", detail: "Only an owner or admin can manage billing." },
      { status: 403 },
    );
  }

  if (!organization.stripeCustomerId) {
    return Response.json(
      {
        error: "no_billing_account",
        detail: "This organization has never checked out — there is nothing to manage yet.",
      },
      { status: 409 },
    );
  }

  // Stripe is a network call and can fail for reasons the caller did nothing
  // wrong to cause — a revoked key, a deleted customer, an outage. Uncaught, it
  // returns a 500 HTML page to a fetch() that is expecting JSON, so the billing
  // page shows nothing at all rather than a reason.
  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: organization.stripeCustomerId,
      return_url: `${appOrigin(request)}/app/billing`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error("stripe billing portal failed", error);
    return Response.json(
      {
        error: "stripe_error",
        detail:
          error instanceof Error
            ? error.message
            : "Stripe rejected the billing portal request.",
      },
      { status: 502 },
    );
  }
}
