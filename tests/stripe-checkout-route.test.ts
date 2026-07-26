import { afterEach, describe, expect, it, vi } from "vitest";

import type { BillingSession, CheckoutInput } from "@/lib/billing/checkout";

/**
 * The request/response contract of POST /api/stripe/checkout.
 *
 * This file exists because of a specific bug: the billing page used to POST a
 * plain HTML form at this route, which parsed only JSON and answered with
 * `{"url": …}` — so the browser navigated to a page of raw JSON, or to a
 * `400 invalid_request`. The page now uses a Server Action that redirects, and
 * the route stayed as the programmatic entry point. These tests pin down both
 * halves of what that leaves: the route accepts either encoding, and it turns
 * every refusal into JSON with the status the refusal asked for.
 *
 * `startCheckout` is mocked, so nothing here touches Stripe, Postgres, cookies
 * or `server-only`. What is under test is the route's parsing and its mapping
 * of a BillingSession onto a Response — not the billing rules, which are
 * covered in tests/billing-limits.test.ts.
 */

const billing = vi.hoisted(() => ({
  startCheckout: vi.fn<(input: CheckoutInput) => Promise<BillingSession>>(),
}));

vi.mock("@/lib/billing/checkout", () => ({
  startCheckout: billing.startCheckout,
}));

const { POST } = await import("@/app/api/stripe/checkout/route");

const OK: BillingSession = {
  ok: true,
  url: "https://checkout.stripe.com/c/pay/cs_test_123",
  id: "cs_test_123",
};

function json(body: unknown): Request {
  return new Request("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function form(fields: Record<string, string>): Request {
  return new Request("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
}

afterEach(() => {
  vi.resetAllMocks();
});

describe("POST /api/stripe/checkout — accepted encodings", () => {
  it("accepts a JSON body and answers with the Stripe URL", async () => {
    billing.startCheckout.mockResolvedValue(OK);

    const response = await POST(json({ planId: "growth", interval: "month" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: OK.url, id: "cs_test_123" });
    expect(billing.startCheckout).toHaveBeenCalledWith({ planId: "growth", interval: "month" });
  });

  it("accepts a urlencoded form body — the encoding that used to 400", async () => {
    billing.startCheckout.mockResolvedValue(OK);

    const response = await POST(form({ planId: "growth", interval: "year" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: OK.url, id: "cs_test_123" });
    expect(billing.startCheckout).toHaveBeenCalledWith({ planId: "growth", interval: "year" });
  });

  it("accepts multipart form data too", async () => {
    billing.startCheckout.mockResolvedValue(OK);
    const body = new FormData();
    body.set("planId", "agency");

    const response = await POST(
      new Request("http://localhost/api/stripe/checkout", { method: "POST", body }),
    );

    expect(response.status).toBe(200);
    expect(billing.startCheckout).toHaveBeenCalledWith({ planId: "agency", interval: null });
  });

  it("passes a missing interval through as null rather than guessing a term", async () => {
    billing.startCheckout.mockResolvedValue(OK);

    await POST(json({ planId: "starter" }));

    expect(billing.startCheckout).toHaveBeenCalledWith({ planId: "starter", interval: null });
  });

  it("does not forward a non-string interval as if it were one", async () => {
    billing.startCheckout.mockResolvedValue(OK);

    await POST(json({ planId: "starter", interval: 12 }));

    expect(billing.startCheckout).toHaveBeenCalledWith({ planId: "starter", interval: null });
  });
});

describe("POST /api/stripe/checkout — unreadable bodies", () => {
  /** Never reaches startCheckout: there is no plan to check. */
  const unreadable: [string, () => Request][] = [
    ["malformed JSON", () => json("{ not json")],
    ["a JSON array", () => json([1, 2, 3])],
    ["JSON null", () => json(null)],
    ["no planId at all", () => json({ interval: "month" })],
    ["an empty planId", () => json({ planId: "   " })],
    ["a non-string planId", () => json({ planId: 7 })],
    ["a form with no planId", () => form({ interval: "month" })],
  ];

  for (const [name, build] of unreadable) {
    it(`answers 400 invalid_request for ${name}`, async () => {
      const response = await POST(build());

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "invalid_request" });
      expect(billing.startCheckout).not.toHaveBeenCalled();
    });
  }
});

describe("POST /api/stripe/checkout — refusals", () => {
  /**
   * Every refusal carries its own status and a sentence written for a customer.
   * The route reports both verbatim: the UI and the API must not disagree about
   * why something was refused.
   */
  const refusals = [
    { code: "billing_not_configured", status: 503 },
    { code: "price_not_configured", status: 503 },
    { code: "unauthorized", status: 401 },
    { code: "forbidden", status: 403 },
    { code: "no_organization", status: 403 },
    { code: "unknown_plan", status: 400 },
    { code: "invalid_interval", status: 400 },
    { code: "already_subscribed", status: 409 },
    { code: "stripe_error", status: 502 },
  ] as const;

  for (const { code, status } of refusals) {
    it(`maps ${code} onto ${status} with its detail intact`, async () => {
      billing.startCheckout.mockResolvedValue({
        ok: false,
        failure: { code, status, detail: `detail for ${code}` },
      });

      const response = await POST(json({ planId: "growth", interval: "month" }));

      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error: code, detail: `detail for ${code}` });
    });
  }

  it("never answers a refusal with a url a caller could follow", async () => {
    billing.startCheckout.mockResolvedValue({
      ok: false,
      failure: { code: "forbidden", status: 403, detail: "Only an owner or admin." },
    });

    const body: unknown = await (await POST(json({ planId: "growth" }))).json();

    expect(body).not.toHaveProperty("url");
  });
});
