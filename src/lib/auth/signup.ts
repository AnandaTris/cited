import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { PlanId } from "../types";
import { db, isDatabaseConfigured } from "../db/client";
import { hashPassword, validatePasswordStrength, verifyPassword } from "./password";
import type { SessionUser } from "./session";

/**
 * Registration and sign-in.
 *
 * A signup is one transaction: user, organization, owner membership. A partial
 * signup — a user with no organization, or an organization with no owner row —
 * is worse than a failed one, because every later query assumes the triple
 * exists.
 *
 * New organizations start on `trial`, not on a paid plan. Stripe fills in the
 * rest; `organizations.plan` is a local cache of what Stripe says.
 */

export const TRIAL_DAYS = 14;
const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 120;
const MAX_ORGANIZATION_NAME_LENGTH = 120;

const emailSchema = z.email();

/** The user shape every auth entry point returns. */
export type AuthUser = SessionUser;

export interface RegisteredOrganization {
  id: string;
  name: string;
  plan: PlanId;
  subscriptionStatus: string;
  trialEndsAt: Date | null;
}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string | null;
  organizationName?: string | null;
}

export type RegisterErrorCode =
  | "database_unavailable"
  | "invalid_email"
  | "weak_password"
  | "invalid_name"
  | "invalid_organization"
  | "duplicate_email";

export interface RegisterError {
  code: RegisterErrorCode;
  /** Safe to show a user verbatim. */
  message: string;
  /** Which form field to attach the message to, when there is one. */
  field?: "email" | "password" | "name" | "organizationName";
}

export type RegisterResult =
  | { ok: true; user: AuthUser; organization: RegisteredOrganization }
  | { ok: false; error: RegisterError };

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  if (!isDatabaseConfigured()) {
    return fail(
      "database_unavailable",
      "Accounts are unavailable — this deployment is running in demo mode.",
    );
  }

  const email = input.email.trim();
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH || !emailSchema.safeParse(email).success) {
    return fail("invalid_email", "Enter a valid email address.", "email");
  }

  const strength = validatePasswordStrength(input.password);
  if (!strength.ok) {
    return fail("weak_password", strength.reason, "password");
  }

  const name = trimToNull(input.name);
  if (name !== null && name.length > MAX_NAME_LENGTH) {
    return fail("invalid_name", `Keep your name under ${MAX_NAME_LENGTH} characters.`, "name");
  }

  const organizationName = trimToNull(input.organizationName) ?? defaultOrganizationName(name, email);
  if (organizationName.length > MAX_ORGANIZATION_NAME_LENGTH) {
    return fail(
      "invalid_organization",
      `Keep the organization name under ${MAX_ORGANIZATION_NAME_LENGTH} characters.`,
      "organizationName",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const lowerEmail = email.toLowerCase();

  try {
    const created = await db().begin(async (sql) => {
      const clash = await sql<{ id: string }[]>`
        SELECT id FROM users WHERE lower(email) = ${lowerEmail} LIMIT 1
      `;
      if (clash.length > 0) return { kind: "duplicate" as const };

      const users = await sql<
        { id: string; email: string; name: string | null; created_at: Date }[]
      >`
        INSERT INTO users (email, password_hash, name)
        VALUES (${email}, ${passwordHash}, ${name})
        RETURNING id, email, name, created_at
      `;
      const user = users.at(0);
      if (!user) throw new Error("User insert returned no row.");

      const organizations = await sql<
        {
          id: string;
          name: string;
          plan: string;
          subscription_status: string;
          trial_ends_at: Date | null;
        }[]
      >`
        INSERT INTO organizations (name, owner_user_id, plan, subscription_status, trial_ends_at)
        VALUES (
          ${organizationName},
          ${user.id},
          'trial',
          'trialing',
          now() + make_interval(days => ${TRIAL_DAYS})
        )
        RETURNING id, name, plan, subscription_status, trial_ends_at
      `;
      const organization = organizations.at(0);
      if (!organization) throw new Error("Organization insert returned no row.");

      await sql`
        INSERT INTO memberships (organization_id, user_id, role)
        VALUES (${organization.id}, ${user.id}, 'owner')
      `;

      return { kind: "created" as const, user, organization };
    });

    if (created.kind === "duplicate") return duplicateEmail();

    return {
      ok: true,
      user: {
        id: created.user.id,
        email: created.user.email,
        name: created.user.name,
        createdAt: created.user.created_at,
      },
      organization: {
        id: created.organization.id,
        name: created.organization.name,
        plan: toPlanId(created.organization.plan),
        subscriptionStatus: created.organization.subscription_status,
        trialEndsAt: created.organization.trial_ends_at,
      },
    };
  } catch (error) {
    // Two signups for the same address in the same instant: the SELECT above
    // misses and `users_email_lower_key` catches it. Same user-facing answer.
    if (isUniqueViolation(error)) return duplicateEmail();
    throw error;
  }
}

/**
 * Returns the user on a correct email/password pair, null otherwise.
 *
 * The miss path still runs a full scrypt verification against a decoy hash.
 * Without it, "no such user" would return in microseconds while "wrong
 * password" took ~100ms, which is a free account-enumeration oracle.
 */
export async function authenticateUser(input: {
  email: string;
  password: string;
}): Promise<AuthUser | null> {
  if (!isDatabaseConfigured()) return null;

  const lowerEmail = input.email.trim().toLowerCase();
  if (lowerEmail.length === 0 || lowerEmail.length > MAX_EMAIL_LENGTH) {
    await verifyPassword(input.password, await decoyHash());
    return null;
  }

  const rows = await db()<
    {
      id: string;
      email: string;
      name: string | null;
      password_hash: string;
      created_at: Date;
    }[]
  >`
    SELECT id, email, name, password_hash, created_at
    FROM users
    WHERE lower(email) = ${lowerEmail}
    LIMIT 1
  `;

  const row = rows.at(0);
  if (!row) {
    await verifyPassword(input.password, await decoyHash());
    return null;
  }

  if (!(await verifyPassword(input.password, row.password_hash))) return null;

  return { id: row.id, email: row.email, name: row.name, createdAt: row.created_at };
}

// ---------------------------------------------------------------------------

let decoy: Promise<string> | null = null;

/** Hash of a value nobody holds, so verification against it always fails. */
function decoyHash(): Promise<string> {
  if (!decoy) decoy = hashPassword(randomBytes(32).toString("base64url"));
  return decoy;
}

function duplicateEmail(): RegisterResult {
  return {
    ok: false,
    error: {
      code: "duplicate_email",
      message: "That email already has an account. Sign in instead.",
      field: "email",
    },
  };
}

function fail(
  code: RegisterErrorCode,
  message: string,
  field?: RegisterError["field"],
): RegisterResult {
  return { ok: false, error: { code, message, field } };
}

function trimToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length === 0 ? null : trimmed;
}

function defaultOrganizationName(name: string | null, email: string): string {
  if (name) return name;
  const local = email.split("@")[0];
  return local.length > 0 ? local : "My organization";
}

function toPlanId(value: string): PlanId {
  return value === "starter" || value === "growth" || value === "agency" ? value : "trial";
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "code" in error && error.code === "23505"
  );
}
