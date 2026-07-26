import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { Panel } from "@/components/ui";
import { hasRole, requireUser } from "@/lib/auth/current-user";
import { hasLiveSubscription } from "@/lib/billing/checkout";
import { getUsage, type UsageLine } from "@/lib/billing/limits";
import { isBillingConfigured } from "@/lib/billing/stripe";
import { fmtDateLong } from "@/lib/format";
import { PLANS, PLAN_BY_ID } from "@/lib/plans";

import ActionForm from "../_components/ActionForm";
import BillingButton from "../_components/BillingButton";
import PageHeader, { MetaItem } from "../_components/PageHeader";
import { isoDay } from "../_lib/dates";
import { openBillingPortalAction, startCheckoutAction } from "./actions";
import { sellableIntervals } from "./_lib/pricing";
import { daysUntil, trialCountdown } from "./_lib/trial";

export const metadata = {
  title: "Billing — Cited",
};

const STATUS_LABEL: Record<string, string> = {
  trialing: "Trial",
  active: "Active",
  past_due: "Payment failed",
  canceled: "Cancelled",
  unpaid: "Unpaid",
  incomplete: "Checkout not finished",
  incomplete_expired: "Checkout expired",
  paused: "Paused",
};

/** A subscription in one of these is spent; the date is access, not a renewal. */
const LAPSED_STATUSES = new Set(["canceled", "unpaid", "incomplete_expired"]);

/**
 * Billing.
 *
 * Every number on this page is read from the organization row and from
 * getUsage(), never assumed: plan, subscription status, trial end, period end,
 * and usage against the plan's ceilings.
 *
 * Cited runs with or without Stripe. Without STRIPE_SECRET_KEY there is no
 * checkout and no portal, so the page says exactly that and renders no buttons
 * — a button that cannot work is worse than an explanation. The same rule
 * applies one level down: a plan whose price id is missing gets a sentence
 * saying so, not a button that always fails.
 *
 * The buttons are Server Actions (./actions.ts). They redirect to Stripe on
 * success and return a message on failure, which ActionForm renders next to the
 * button that caused it. Authorization is not decided here — src/lib/billing/
 * checkout.ts owns it, because a Server Action is reachable by direct POST and
 * a check in the caller is not a check.
 *
 * No "Most popular" badge and no tick glyphs (DESIGN.md §2.11). The plan you
 * are on gets a Sodium hairline; that is the entire emphasis vocabulary.
 */
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string | string[] }>;
}) {
  const { organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const params = await searchParams;
  // `?checkout=success&checkout=x` arrives as an array. Take the first rather
  // than string-comparing an array into `false` and silently dropping the notice.
  const checkout = Array.isArray(params.checkout) ? params.checkout[0] : params.checkout;

  const usage = await getUsage(organization.id);
  const plan = PLAN_BY_ID[organization.plan];
  const configured = isBillingConfigured();
  const canManage = hasRole(organization, "owner", "admin");
  const subscribed = hasLiveSubscription(organization);

  /**
   * The trial countdown is the one number here that needs "now", and
   * `connection()` is this version's way to say so: it marks the point where
   * prerendering stops, so the clock is read per request instead of being
   * baked into a shell. The route is already dynamic (it reads cookies), so
   * this changes nothing at runtime — it documents the dependency and keeps the
   * page correct if the segment is ever prerendered.
   *
   * Read once, here, and passed down. The value is rendered to HTML and never
   * recomputed on the client, so there is nothing for hydration to disagree
   * with. The arithmetic lives in ./_lib/trial.ts and is pure.
   */
  await connection();
  const now = new Date();

  const trialEnds = isoDay(organization.trialEndsAt);
  const periodEnd = isoDay(organization.currentPeriodEnd);
  const status = STATUS_LABEL[organization.subscriptionStatus] ?? organization.subscriptionStatus;

  // Shown whenever a trial date is what governs access — including after it has
  // lapsed, which is exactly when somebody needs to see it. Suppressed once
  // Stripe holds a live subscription, where the trial date is history.
  const showTrial = trialEnds !== null && !subscribed;
  const trialDays = showTrial && trialEnds ? daysUntil(trialEnds, now) : null;
  const trialLabel = trialDays !== null && trialDays < 0 ? "Trial ended" : "Trial ends";

  // "Renews" is a promise; a spent subscription does not keep one.
  const periodLabel = LAPSED_STATUSES.has(organization.subscriptionStatus)
    ? "Access until"
    : "Renews";

  return (
    <>
      <PageHeader
        kicker={organization.name}
        title="Billing"
        meta={
          <>
            <MetaItem label="Plan">{plan.name}</MetaItem>
            <MetaItem label="Status">{status}</MetaItem>
            {showTrial && trialEnds ? (
              <MetaItem label={trialLabel}>
                {fmtDateLong(trialEnds)}
                {trialDays !== null ? ` · ${trialCountdown(trialDays)}` : ""}
              </MetaItem>
            ) : null}
            {periodEnd ? (
              <MetaItem label={periodLabel}>{fmtDateLong(periodEnd)}</MetaItem>
            ) : null}
            <MetaItem label="Stripe">{configured ? "Configured" : "Off"}</MetaItem>
          </>
        }
      />

      {checkout === "success" ? (
        <Notice heading="Checkout completed">
          Stripe has your payment. The plan below changes when Stripe&rsquo;s webhook
          reaches us, which is normally immediate — if it still says {plan.name} in a
          minute, the webhook has not arrived and nothing has been applied yet.
        </Notice>
      ) : null}

      {checkout === "cancelled" ? (
        <Notice heading="Checkout cancelled">
          You closed Stripe before paying. Nothing was charged and nothing changed.
        </Notice>
      ) : null}

      {!configured ? (
        <Notice heading="Billing not configured">
          This deployment has no STRIPE_SECRET_KEY, so checkout and the customer portal
          are switched off and there are no buttons below to press. The plan shown
          above is whatever the database says; nothing here can be changed until Stripe
          is wired up.
        </Notice>
      ) : null}

      {configured && !canManage ? (
        <Notice heading="Read only">
          You are a {organization.role} on {organization.name}. Only an owner or admin
          can change the subscription.
        </Notice>
      ) : null}

      {configured && usage && !usage.entitled ? (
        <Notice heading="Subscription not active">
          Scheduled scans only run for an active subscription or a trial that has not
          expired, so this organization is not being scanned right now. Existing data
          stays where it is.
        </Notice>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Panel square title="Usage against your plan" label="Now" meta={plan.name}>
          {usage ? (
            <ul className="flex flex-col gap-5">
              <UsageBar
                label="Tracked prompts"
                note="Pooled across every workspace in this organization."
                line={usage.resources.prompts}
              />
              <UsageBar
                label="Competitors"
                note="Counted per workspace — this is the busiest one."
                line={usage.resources.competitors}
              />
              <UsageBar
                label="Workspaces"
                note="One brand each."
                line={usage.resources.workspaces}
              />
            </ul>
          ) : (
            <p className="t-data-sm text-ink-600">
              Usage is unavailable — this deployment has no database.
            </p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ink-250 pt-5">
            <Fact label="Assistants">{plan.limits.assistants} of 6</Fact>
            <Fact label="Scan cadence">
              {plan.limits.cadence === 1 ? "Weekly" : `${plan.limits.cadence}× a week`}
            </Fact>
            <Fact label="Seats">
              {plan.limits.seats >= 99 ? "Unlimited" : plan.limits.seats}
            </Fact>
            <Fact label="Customer">
              {organization.stripeCustomerId ? "On file" : "None yet"}
            </Fact>
          </dl>
        </Panel>

        <Panel square title="Manage" label="Stripe">
          {!configured ? (
            <p className="t-data-sm text-ink-600">
              The billing portal needs STRIPE_SECRET_KEY. There is nothing to manage on
              this deployment.
            </p>
          ) : !canManage ? (
            <p className="t-data-sm text-ink-600">
              Ask an owner or admin to open the billing portal.
            </p>
          ) : !organization.stripeCustomerId ? (
            <p className="t-data-sm text-ink-600">
              Stripe has no customer for {organization.name} yet, so there is nothing
              for the portal to show. Start a subscription below and it opens after
              checkout.
            </p>
          ) : (
            <>
              <p className="prose text-ink-700">
                Cards, invoices, plan changes and cancellation are handled by
                Stripe&rsquo;s portal — we never see a card number.
              </p>
              <ActionForm action={openBillingPortalAction} className="mt-4">
                <BillingButton label="Manage billing" className="w-full" />
              </ActionForm>
            </>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3 lg:items-start">
        {PLANS.map((option) => {
          const current = option.id === organization.plan;
          const sellable = configured ? sellableIntervals(option.id) : [];
          return (
            <Panel
              key={option.id}
              square
              tone={current ? "accent" : "default"}
              title={option.name}
              label={current ? "Current plan" : undefined}
              meta={
                <span className="flex items-baseline gap-1.5">
                  <span className="tnum t-metric-md text-ink-900">${option.monthly}</span>
                  <span className="t-micro text-ink-500">/mo</span>
                </span>
              }
            >
              <p className="prose text-ink-700">{option.blurb}</p>

              <ul className="mt-5 flex flex-col gap-2">
                {option.features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    {/* An included line is a filled 6px square; there are no
                        tick glyphs in this system. */}
                    <span
                      aria-hidden
                      className="mt-1.5 block size-1.5 shrink-0 rounded-0 bg-sodium-300"
                    />
                    <span className="t-data-sm text-ink-600">{feature}</span>
                  </li>
                ))}
              </ul>

              <p className="tnum t-micro mt-5 text-ink-500">
                ${option.annual}/mo billed annually
              </p>

              {current ? (
                <p className="t-label mt-5 rounded-0 border border-sodium-500 bg-sodium-tint px-3 py-2 text-center text-sodium-300">
                  Your plan
                </p>
              ) : !configured ? (
                <p className="t-data-sm mt-5 rounded-0 border border-ink-250 px-3 py-2 text-ink-600">
                  Checkout is off on this deployment.
                </p>
              ) : !canManage ? (
                <p className="t-data-sm mt-5 rounded-0 border border-ink-250 px-3 py-2 text-ink-600">
                  Owner or admin only.
                </p>
              ) : subscribed ? (
                // Checkout would open a second subscription and bill twice.
                // startCheckout() refuses this too; the copy just gets there first.
                <p className="t-data-sm mt-5 rounded-0 border border-ink-250 px-3 py-2 text-ink-600">
                  Use <span className="text-ink-900">Manage billing</span> to move to{" "}
                  {option.name} — Stripe prorates the change against your current
                  subscription.
                </p>
              ) : sellable.length === 0 ? (
                // Stripe is wired up, this plan's price id is not. Say which.
                //
                // Proof, not the hatch. Nothing failed here — no request was
                // made and none was refused; this plan simply is not on sale on
                // this deployment yet, which is a limit we chose and are
                // disclosing. That is the Proof category. The hatch is now
                // reserved for things that went wrong at runtime, and a texture
                // over a disclosed limit measurably lowers trust in the very
                // sentence doing the disclosing (study cited in
                // src/components/CoverageNote.tsx).
                <p className="t-data-sm mt-5 rounded-0 border border-proof-500/60 px-3 py-2 text-proof-300">
                  No Stripe price is configured for {option.name} on this deployment, so
                  it cannot be bought here yet.
                </p>
              ) : (
                <>
                  <ActionForm
                    action={startCheckoutAction}
                    className="mt-5 flex flex-wrap gap-2"
                  >
                    <input type="hidden" name="planId" value={option.id} />
                    {sellable.map((interval) => (
                      <BillingButton
                        key={interval}
                        name="interval"
                        value={interval}
                        label={
                          interval === "month"
                            ? `Monthly · $${option.monthly}`
                            : `Annual · $${option.annual}`
                        }
                        tone={
                          interval === "month" && option.highlight ? "primary" : "secondary"
                        }
                        className="min-w-[9rem] flex-1"
                      />
                    ))}
                  </ActionForm>
                  {sellable.length === 1 ? (
                    <p className="t-data-sm mt-2 text-ink-500">
                      {sellable[0] === "month" ? "Annual" : "Monthly"} billing has no
                      Stripe price on this deployment.
                    </p>
                  ) : null}
                </>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="t-label text-ink-500">{label}</dt>
      <dd className="tnum t-data mt-1.5 text-ink-900">{children}</dd>
    </div>
  );
}

/**
 * A standing notice. One treatment for all of them: hatch rail, label, sentence.
 * DESIGN.md §2.3 keeps colour for values — "checkout cancelled" and "billing not
 * configured" are neither good nor bad, they are facts about the deployment, and
 * a green box and an amber box side by side would say otherwise.
 */
function Notice({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="mb-6 flex rounded-0 border border-ink-300 bg-ink-050">
      <span aria-hidden className="hatch w-2 shrink-0 border-r border-ink-300" />
      <div className="min-w-0 px-4 py-3">
        <p className="t-label text-ink-600">{heading}</p>
        <p className="t-prose-sm mt-1.5 max-w-[80ch] text-ink-700">{children}</p>
      </div>
    </div>
  );
}

function UsageBar({ label, note, line }: { label: string; note: string; line: UsageLine }) {
  // Clamped: a downgrade can leave `used` above `limit`, and a bar that
  // overflows its track reads as a rendering bug rather than an overage.
  const pct = line.limit === 0 ? 100 : Math.min(100, (line.used / line.limit) * 100);
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="t-data text-ink-900">{label}</span>
        <span className="flex items-baseline gap-2">
          {/* The ceiling you bought, reached. A disclosed limit, not a fault,
              so Proof rather than the hatch — matching the "Limit" chip in the
              app top bar. Quiet border because it sits beside the number it
              annotates and must not outweigh it. */}
          {line.atLimit ? (
            <span className="t-micro rounded-0 border border-proof-500/60 px-1 text-proof-300">
              At limit
            </span>
          ) : null}
          <span className="tnum t-metric-sm text-ink-800">
            {line.used}
            <span className="t-data-sm text-ink-500"> / {line.limit}</span>
          </span>
        </span>
      </div>
      <div className="mt-2 h-0.5 w-full bg-ink-200">
        <div className="h-full bg-ink-700" style={{ width: `${pct}%` }} />
      </div>
      <p className="t-data-sm mt-1.5 text-ink-500">{note}</p>
    </li>
  );
}
