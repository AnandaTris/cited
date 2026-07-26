import type { PlanId } from "../../types";
import { db } from "../client";
import {
  isUuid,
  organizationRowToOrganization,
  type Organization,
  type OrganizationRow,
} from "../rows";

/**
 * Organizations own money and identity. Plan limits are counted here and never
 * per workspace — an agency buys one subscription and splits it across ten
 * client workspaces.
 */

export interface CreateOrganizationInput {
  name: string;
  ownerUserId: string;
  plan?: PlanId;
  /** Trial length in days, measured by the database clock. */
  trialDays?: number;
}

export async function createOrganization(
  input: CreateOrganizationInput,
): Promise<Organization> {
  const plan = input.plan ?? "trial";
  const trialDays = input.trialDays ?? 14;

  const org = await db().begin(async (tx) => {
    const rows = await tx<OrganizationRow[]>`
      INSERT INTO organizations (name, owner_user_id, plan, trial_ends_at)
      VALUES (
        ${input.name},
        ${input.ownerUserId},
        ${plan},
        now() + make_interval(days => ${trialDays})
      )
      RETURNING *
    `;
    // Without this the owner cannot see the org they just created.
    await tx`
      INSERT INTO memberships (organization_id, user_id, role)
      VALUES (${rows[0].id}, ${input.ownerUserId}, 'owner')
      ON CONFLICT (organization_id, user_id) DO NOTHING
    `;
    return rows[0];
  });

  return organizationRowToOrganization(org);
}

export async function getOrganization(id: string): Promise<Organization | null> {
  if (!isUuid(id)) return null;
  const rows = await db()<OrganizationRow[]>`
    SELECT * FROM organizations WHERE id = ${id}
  `;
  return rows.length ? organizationRowToOrganization(rows[0]) : null;
}

export async function getOrganizationByStripeCustomer(
  stripeCustomerId: string,
): Promise<Organization | null> {
  const rows = await db()<OrganizationRow[]>`
    SELECT * FROM organizations WHERE stripe_customer_id = ${stripeCustomerId}
  `;
  return rows.length ? organizationRowToOrganization(rows[0]) : null;
}

export async function getOrganizationsForUser(userId: string): Promise<Organization[]> {
  if (!isUuid(userId)) return [];
  const rows = await db()<OrganizationRow[]>`
    SELECT o.* FROM organizations o
    JOIN memberships m ON m.organization_id = o.id
    WHERE m.user_id = ${userId}
    ORDER BY o.created_at ASC
  `;
  return rows.map(organizationRowToOrganization);
}

export interface UpdateSubscriptionInput {
  /** Known at first checkout, when the row has no customer id yet. */
  organizationId?: string;
  stripeCustomerId: string;
  stripeSubscriptionId?: string | null;
  plan?: PlanId;
  status?: string;
  currentPeriodEnd?: Date | string | null;
}

/**
 * The one write a Stripe webhook makes. Matches on organizationId when the
 * caller knows it and on the customer id otherwise, so the first checkout and
 * every later subscription event land on the same row.
 */
export async function updateSubscription(
  input: UpdateSubscriptionInput,
): Promise<Organization | null> {
  const orgId = input.organizationId && isUuid(input.organizationId) ? input.organizationId : null;
  const periodEnd =
    input.currentPeriodEnd === undefined || input.currentPeriodEnd === null
      ? null
      : new Date(input.currentPeriodEnd);

  const rows = await db()<OrganizationRow[]>`
    UPDATE organizations SET
      stripe_customer_id     = ${input.stripeCustomerId},
      stripe_subscription_id = COALESCE(${input.stripeSubscriptionId ?? null}, stripe_subscription_id),
      plan                   = COALESCE(${input.plan ?? null}, plan),
      subscription_status    = COALESCE(${input.status ?? null}, subscription_status),
      current_period_end     = COALESCE(${periodEnd}, current_period_end)
    WHERE CASE
      WHEN ${orgId}::uuid IS NOT NULL THEN id = ${orgId}::uuid
      ELSE stripe_customer_id = ${input.stripeCustomerId}
    END
    RETURNING *
  `;
  return rows.length ? organizationRowToOrganization(rows[0]) : null;
}

export async function setPlan(
  organizationId: string,
  plan: PlanId,
): Promise<Organization | null> {
  if (!isUuid(organizationId)) return null;
  const rows = await db()<OrganizationRow[]>`
    UPDATE organizations SET plan = ${plan} WHERE id = ${organizationId} RETURNING *
  `;
  return rows.length ? organizationRowToOrganization(rows[0]) : null;
}

export async function countWorkspaces(organizationId: string): Promise<number> {
  if (!isUuid(organizationId)) return 0;
  const rows = await db()<{ count: number }[]>`
    SELECT count(*)::int AS count FROM workspaces WHERE organization_id = ${organizationId}
  `;
  return rows[0]?.count ?? 0;
}
