"use server";

import { redirect } from "next/navigation";

import { failed, type ActionState } from "@/app/app/_lib/action-state";
import { startCheckout, startPortal } from "@/lib/billing/checkout";

/**
 * The two buttons on /app/billing.
 *
 * Both are Server Actions rather than a client `fetch` of /api/stripe/*. Three
 * reasons, in order of how much they matter:
 *
 *   1. The success path is a redirect to Stripe, and `redirect()` performs it
 *      from the server. The old form POSTed to a route handler that answered
 *      with `{"url": …}`, which a browser renders as a page of raw JSON.
 *   2. Next.js checks Origin against Host on every action POST, so these are
 *      CSRF-protected by the framework. A plain route handler is not.
 *   3. Failures come back as ActionState and render next to the button that
 *      caused them, instead of replacing the page with an error document.
 *
 * Authorization is *not* done here. It lives in src/lib/billing/checkout.ts,
 * which the route handler shares, because an action is reachable by direct POST
 * and a check in the caller is not a check.
 *
 * `redirect()` throws a control-flow exception, so it is called outside any
 * try/catch — see the Next.js redirect API reference.
 */

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Starts Stripe Checkout for `planId` on `interval`, then redirects to it.
 *
 * Returns only when something refused. On success it never returns — the
 * redirect ends the action.
 */
export async function startCheckoutAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = await startCheckout({
    planId: field(formData, "planId"),
    interval: field(formData, "interval"),
  });

  if (!result.ok) return failed(result.failure.detail);

  redirect(result.url);
}

/** Opens the Stripe billing portal. Same shape, same rules. */
export async function openBillingPortalAction(
  _prev: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  const result = await startPortal();

  if (!result.ok) return failed(result.failure.detail);

  redirect(result.url);
}
