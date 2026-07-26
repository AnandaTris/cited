import { db } from "../db/client";

/**
 * Webhook idempotency. Stripe redelivers on any non-2xx and on its own
 * schedule, so "did we already apply this event?" has to be answered by the
 * database, not by hope.
 */

/**
 * Records the event and reports whether it was new. The insert is the claim:
 * two concurrent deliveries of the same event race on the primary key and
 * exactly one of them wins.
 */
export async function claimStripeEvent(id: string, type: string): Promise<boolean> {
  const rows = await db()<{ id: string }[]>`
    INSERT INTO processed_stripe_events (id, type)
    VALUES (${id}, ${type})
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `;
  return rows.length > 0;
}

/**
 * Gives the claim back when handling threw, so Stripe's redelivery retries
 * instead of being swallowed as a duplicate.
 */
export async function releaseStripeEvent(id: string): Promise<void> {
  await db()`DELETE FROM processed_stripe_events WHERE id = ${id}`;
}
