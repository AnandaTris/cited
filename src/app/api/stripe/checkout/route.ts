import { startCheckout } from "@/lib/billing/checkout";

/**
 * POST /api/stripe/checkout — start a subscription.
 *
 *   { "planId": "growth", "interval": "month" | "year" } → { "url": "https://checkout.stripe.com/…" }
 *
 * This is the programmatic entry point. The buttons on /app/billing do **not**
 * use it: they call the Server Actions in src/app/app/billing/actions.ts, which
 * redirect to Stripe instead of answering with a URL a browser would render as
 * a page of raw JSON.
 *
 * Both paths run the same code — src/lib/billing/checkout.ts decides who may
 * buy what, resolves the organization from the session cookie, and returns
 * either a Stripe URL or a refusal. This file only chooses the status code.
 *
 * A form POST is accepted as well as JSON, because a caller who sends
 * `planId=growth` as urlencoded meant the same thing and should get a real
 * answer rather than `invalid_request`. The response is JSON either way.
 */

interface CheckoutBody {
  planId: string;
  interval: string | null;
}

export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) {
    return Response.json(
      {
        error: "invalid_request",
        detail: "Expected a JSON or form body with { planId, interval? }.",
      },
      { status: 400 },
    );
  }

  const result = await startCheckout(body);
  if (!result.ok) {
    return Response.json(
      { error: result.failure.code, detail: result.failure.detail },
      { status: result.failure.status },
    );
  }

  return Response.json({ url: result.url, id: result.id });
}

/**
 * null only when the body is unreadable or carries no plan at all. Everything
 * else — an unknown plan, a nonsense interval — is startCheckout's call to
 * make, so that the API and the UI refuse identically.
 */
async function readBody(request: Request): Promise<CheckoutBody | null> {
  const type = request.headers.get("content-type") ?? "";

  if (type.includes("form")) {
    try {
      const form = await request.formData();
      return fields(form.get("planId"), form.get("interval"));
    } catch {
      return null;
    }
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;

  const record = parsed as Record<string, unknown>;
  return fields(record.planId, record.interval);
}

function fields(planId: unknown, interval: unknown): CheckoutBody | null {
  if (typeof planId !== "string" || planId.trim() === "") return null;
  return { planId, interval: typeof interval === "string" ? interval : null };
}
