import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { PlanId } from "../types";
import { db, isDatabaseConfigured } from "../db/client";
import { SESSION_COOKIE, getSessionUser, type SessionUser } from "./session";

/**
 * Who is asking, resolved from the request cookie.
 *
 * Server-only: it reads `cookies()` and talks to Postgres. The `server-only`
 * import turns an accidental client import into a build error rather than a
 * runtime one.
 *
 * `cookies()` is async in this version of Next.js and must be awaited. Reading
 * it opts the calling route into runtime rendering, which is correct — an
 * authenticated page is never a static shell.
 *
 * In demo mode (no DATABASE_URL) there are no accounts, so this resolves to
 * null rather than throwing. Callers that need to distinguish "signed out" from
 * "this deployment has no accounts" should check `isDatabaseConfigured()`.
 */

/** Selects the active organization for users who belong to more than one. */
export const ORGANIZATION_COOKIE = "cited_org";

export type MembershipRole = "owner" | "admin" | "member" | "client";

export interface CurrentOrganization {
  id: string;
  name: string;
  /** This user's role in this organization. */
  role: MembershipRole;
  plan: PlanId;
  subscriptionStatus: string;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

export interface AuthContext {
  user: SessionUser;
  /** Every organization the user belongs to. Owned organizations first. */
  organizations: CurrentOrganization[];
  /** The one the UI is currently scoped to. Null only if the user has none. */
  organization: CurrentOrganization | null;
}

/** Memoized per request, so a layout and its pages share one round trip. */
export const getCurrentUser = cache(async (): Promise<AuthContext | null> => {
  // Read the jar before the demo-mode check, not after. `cookies()` is what
  // opts the route into dynamic rendering, and returning early without it lets
  // a build with no DATABASE_URL prerender /app as a static redirect to /login
  // — which is then served to signed-in users at runtime, where the proxy sees
  // their cookie and bounces them straight back. Authenticated pages are never
  // a static shell, in either mode.
  const jar = await cookies();
  if (!isDatabaseConfigured()) return null;

  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const user = await getSessionUser(token);
  if (!user) return null;

  const organizations = await organizationsForUser(user.id);
  const requestedId = jar.get(ORGANIZATION_COOKIE)?.value;
  // Fall back rather than 403: a stale org cookie after leaving a team should
  // not lock someone out of their remaining organizations.
  const organization =
    organizations.find((o) => o.id === requestedId) ?? organizations.at(0) ?? null;

  return { user, organizations, organization };
});

export async function requireUser(): Promise<AuthContext> {
  const context = await getCurrentUser();
  if (!context) redirect("/login");
  return context;
}

/** For pages that cannot render without an organization — billing, workspaces, scans. */
export async function requireOrganization(): Promise<
  AuthContext & { organization: CurrentOrganization }
> {
  const context = await requireUser();
  if (!context.organization) redirect("/login");
  return { ...context, organization: context.organization };
}

export function hasRole(
  organization: CurrentOrganization,
  ...roles: MembershipRole[]
): boolean {
  return roles.includes(organization.role);
}

async function organizationsForUser(userId: string): Promise<CurrentOrganization[]> {
  const rows = await db()<
    {
      id: string;
      name: string;
      role: string;
      plan: string;
      subscription_status: string;
      trial_ends_at: Date | null;
      current_period_end: Date | null;
      stripe_customer_id: string | null;
      stripe_subscription_id: string | null;
    }[]
  >`
    SELECT o.id,
           o.name,
           m.role,
           o.plan,
           o.subscription_status,
           o.trial_ends_at,
           o.current_period_end,
           o.stripe_customer_id,
           o.stripe_subscription_id
    FROM memberships m
    JOIN organizations o ON o.id = m.organization_id
    WHERE m.user_id = ${userId}
    ORDER BY (m.role = 'owner') DESC, o.created_at ASC
  `;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    role: toRole(row.role),
    plan: toPlanId(row.plan),
    subscriptionStatus: row.subscription_status,
    trialEndsAt: row.trial_ends_at,
    currentPeriodEnd: row.current_period_end,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
  }));
}

// Both columns carry CHECK constraints, so these only narrow the driver's
// `string` back to the domain type. The fallbacks are the least-privileged value.
function toRole(value: string): MembershipRole {
  return value === "owner" || value === "admin" || value === "member" ? value : "client";
}

function toPlanId(value: string): PlanId {
  return value === "starter" || value === "growth" || value === "agency" ? value : "trial";
}
