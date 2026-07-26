import { PLAN_BY_ID } from "../plans";
import type { PlanId } from "../types";
import { isDatabaseConfigured } from "../db/client";
import { countCompetitors } from "../db/repositories/competitors";
import { countWorkspaces, getOrganization } from "../db/repositories/organizations";
import { countPrompts } from "../db/repositories/prompts";
import { listWorkspaces } from "../db/repositories/workspaces";

/**
 * Plan enforcement. This runs on the server, against the database, on every
 * write that consumes a limited resource — the UI hiding an "Add prompt"
 * button is a courtesy, this is the rule.
 *
 * Limits are counted per organization because that is what a subscription buys:
 * an agency on one Agency plan pools 350 prompts across ten client workspaces.
 * Competitors are the exception — the plan sells a number of competitors per
 * workspace, so that one is counted per workspace.
 */

export type LimitedResource = "prompts" | "competitors" | "workspaces";

const LABEL: Record<LimitedResource, string> = {
  prompts: "tracked prompts",
  competitors: "competitors per workspace",
  workspaces: "workspaces",
};

export class LimitExceededError extends Error {
  readonly resource: LimitedResource;
  readonly plan: PlanId;
  readonly planName: string;
  readonly limit: number;
  readonly current: number;
  /** Route handlers map this straight onto a response: pay to proceed. */
  readonly status = 402;

  constructor(input: {
    resource: LimitedResource;
    plan: PlanId;
    planName: string;
    limit: number;
    current: number;
  }) {
    super(
      `The ${input.planName} plan includes ${input.limit} ${LABEL[input.resource]}. ` +
        `You are using ${input.current}. Upgrade to add more.`,
    );
    this.name = "LimitExceededError";
    this.resource = input.resource;
    this.plan = input.plan;
    this.planName = input.planName;
    this.limit = input.limit;
    this.current = input.current;
  }
}

export function isLimitExceededError(error: unknown): error is LimitExceededError {
  return error instanceof LimitExceededError;
}

export interface UsageLine {
  used: number;
  limit: number;
  /** Never negative — a limit lowered by a downgrade would otherwise read as -4. */
  remaining: number;
  atLimit: boolean;
}

export interface Usage {
  organizationId: string;
  plan: PlanId;
  planName: string;
  /** Whether the subscription currently entitles the org to anything at all. */
  entitled: boolean;
  resources: Record<LimitedResource, UsageLine>;
}

export interface UsageOptions {
  /**
   * Scopes the competitor count. Without it the busiest workspace is reported,
   * which is the one that hits the ceiling first.
   */
  workspaceId?: string;
}

/**
 * null when there is nothing to measure: demo mode has no organizations, and a
 * caller holding an id that no longer resolves should render nothing rather
 * than a zeroed-out usage bar that looks like a measurement.
 */
export async function getUsage(
  organizationId: string,
  options: UsageOptions = {},
): Promise<Usage | null> {
  if (!isDatabaseConfigured()) return null;

  const organization = await getOrganization(organizationId);
  if (!organization) return null;

  const plan = PLAN_BY_ID[organization.plan];
  const [prompts, workspaces, competitors] = await Promise.all([
    countPrompts(organizationId),
    countWorkspaces(organizationId),
    peakCompetitors(organizationId, options.workspaceId),
  ]);

  return {
    organizationId,
    plan: organization.plan,
    planName: plan.name,
    entitled: hasActiveSubscription(organization),
    resources: {
      prompts: line(prompts, plan.limits.prompts),
      competitors: line(competitors, plan.limits.competitors),
      workspaces: line(workspaces, plan.limits.workspaces),
    },
  };
}

export interface AssertLimitOptions extends UsageOptions {
  /** How many the caller is about to create. Defaults to one. */
  adding?: number;
}

/**
 * Throws LimitExceededError when creating `adding` more would cross the plan's
 * ceiling. Fails closed: an organization it cannot read is not a free pass.
 */
export async function assertWithinLimit(
  organizationId: string,
  resource: LimitedResource,
  options: AssertLimitOptions = {},
): Promise<void> {
  const usage = await getUsage(organizationId, options);
  if (!usage) {
    throw new Error(
      `Cannot enforce plan limits for organization ${organizationId}: no such organization, ` +
        "or DATABASE_URL is not set.",
    );
  }

  const { used, limit } = usage.resources[resource];
  const adding = Math.max(1, Math.trunc(options.adding ?? 1));
  if (used + adding <= limit) return;

  throw new LimitExceededError({
    resource,
    plan: usage.plan,
    planName: usage.planName,
    limit,
    current: used,
  });
}

/** Both shapes in the codebase: the repository's ISO strings and auth's Dates. */
export interface Entitlement {
  subscriptionStatus: string;
  trialEndsAt: string | Date | null;
}

/**
 * Entitled means: paying, or inside a trial that has an end date. A trial with
 * no end date is not an unlimited trial, it is a row we cannot vouch for, so it
 * gets nothing. `past_due`, `canceled`, `unpaid` and `incomplete` are all out —
 * Stripe will send `customer.subscription.updated` the moment that changes.
 */
export function hasActiveSubscription(org: Entitlement, now: Date = new Date()): boolean {
  if (org.subscriptionStatus === "active") return true;
  if (org.subscriptionStatus !== "trialing") return false;
  if (!org.trialEndsAt) return false;
  return new Date(org.trialEndsAt).getTime() > now.getTime();
}

function line(used: number, limit: number): UsageLine {
  return { used, limit, remaining: Math.max(0, limit - used), atLimit: used >= limit };
}

/** One query per workspace, and a plan tops out at ten of them. */
async function peakCompetitors(
  organizationId: string,
  workspaceId?: string,
): Promise<number> {
  if (workspaceId) return countCompetitors(workspaceId);
  const workspaces = await listWorkspaces(organizationId);
  if (!workspaces.length) return 0;
  const counts = await Promise.all(workspaces.map((w) => countCompetitors(w.id)));
  return Math.max(...counts);
}
