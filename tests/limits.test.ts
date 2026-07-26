import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLAN_BY_ID } from "@/lib/plans";
import type { PlanId, Workspace } from "@/lib/types";
import type { Organization } from "@/lib/db/rows";

/**
 * Plan enforcement, with every repository call stubbed. Nothing in this file
 * may open a connection: `db()` is mocked to throw, so a limits check that
 * quietly starts querying will fail here rather than in production.
 */

const repo = vi.hoisted(() => ({
  getOrganization: vi.fn<(id: string) => Promise<unknown>>(),
  countWorkspaces: vi.fn<(id: string) => Promise<number>>(),
  countPrompts: vi.fn<(id: string) => Promise<number>>(),
  countCompetitors: vi.fn<(workspaceId: string) => Promise<number>>(),
  listWorkspaces: vi.fn<(organizationId: string) => Promise<unknown[]>>(),
  isDatabaseConfigured: vi.fn<() => boolean>(),
}));

vi.mock("@/lib/db/client", () => ({
  db: () => {
    throw new Error("a limits check must not open a database connection");
  },
  newConnection: () => {
    throw new Error("a limits check must not open a database connection");
  },
  isDatabaseConfigured: repo.isDatabaseConfigured,
  healthcheck: async () => false,
}));

vi.mock("@/lib/db/repositories/organizations", () => ({
  getOrganization: repo.getOrganization,
  countWorkspaces: repo.countWorkspaces,
}));

vi.mock("@/lib/db/repositories/prompts", () => ({
  countPrompts: repo.countPrompts,
}));

vi.mock("@/lib/db/repositories/competitors", () => ({
  countCompetitors: repo.countCompetitors,
}));

vi.mock("@/lib/db/repositories/workspaces", () => ({
  listWorkspaces: repo.listWorkspaces,
}));

const {
  LimitExceededError,
  assertWithinLimit,
  getUsage,
  hasActiveSubscription,
  isLimitExceededError,
} = await import("@/lib/billing/limits");

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const WORKSPACE_ID = "22222222-2222-4222-8222-222222222222";

function organization(plan: PlanId, overrides: Partial<Organization> = {}): Organization {
  return {
    id: ORG_ID,
    name: "Test Org",
    ownerUserId: "33333333-3333-4333-8333-333333333333",
    plan,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    subscriptionStatus: "active",
    trialEndsAt: null,
    currentPeriodEnd: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function workspace(id: string): Workspace {
  return {
    id,
    name: "Workspace",
    brand: "Northwind",
    domain: "northwind.io",
    category: "analytics",
    plan: "growth",
    createdAt: "2026-01-01",
  };
}

/** Puts the whole stubbed world into a known state. */
function given(options: {
  plan?: PlanId;
  prompts?: number;
  workspaces?: number;
  competitors?: number | Record<string, number>;
  workspaceIds?: string[];
  organization?: Organization | null;
  databaseConfigured?: boolean;
}): void {
  repo.isDatabaseConfigured.mockReturnValue(options.databaseConfigured ?? true);
  repo.getOrganization.mockResolvedValue(
    options.organization === undefined ? organization(options.plan ?? "starter") : options.organization,
  );
  repo.countPrompts.mockResolvedValue(options.prompts ?? 0);
  repo.countWorkspaces.mockResolvedValue(options.workspaces ?? 0);
  repo.listWorkspaces.mockResolvedValue((options.workspaceIds ?? [WORKSPACE_ID]).map(workspace));

  const competitors = options.competitors ?? 0;
  repo.countCompetitors.mockImplementation(async (id: string) =>
    typeof competitors === "number" ? competitors : (competitors[id] ?? 0),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------

describe("assertWithinLimit", () => {
  it("passes below the limit", async () => {
    given({ plan: "starter", prompts: 24 });
    await expect(assertWithinLimit(ORG_ID, "prompts")).resolves.toBeUndefined();

    given({ plan: "starter", prompts: 0 });
    await expect(assertWithinLimit(ORG_ID, "prompts")).resolves.toBeUndefined();
  });

  it("throws once the next item would cross the limit", async () => {
    given({ plan: "starter", prompts: 25 }); // Track allows 25
    await expect(assertWithinLimit(ORG_ID, "prompts")).rejects.toBeInstanceOf(LimitExceededError);
  });

  it("throws when the organization is already over the limit", async () => {
    // e.g. after a downgrade from Signal to Track with 100 prompts in place.
    given({ plan: "starter", prompts: 100 });
    await expect(assertWithinLimit(ORG_ID, "prompts")).rejects.toBeInstanceOf(LimitExceededError);
  });

  it("checks each plan's own ceiling, at the boundary, in both directions", async () => {
    for (const plan of ["starter", "growth", "agency"] as PlanId[]) {
      const limit = PLAN_BY_ID[plan].limits.prompts;

      given({ plan, prompts: limit - 1 });
      await expect(assertWithinLimit(ORG_ID, "prompts"), `${plan} at ${limit - 1}`).resolves
        .toBeUndefined();

      given({ plan, prompts: limit });
      await expect(assertWithinLimit(ORG_ID, "prompts"), `${plan} at ${limit}`).rejects.toThrow(
        LimitExceededError,
      );
    }
  });

  it("honours `adding` for a bulk import", async () => {
    given({ plan: "starter", prompts: 20 });
    await expect(assertWithinLimit(ORG_ID, "prompts", { adding: 5 })).resolves.toBeUndefined();
    await expect(assertWithinLimit(ORG_ID, "prompts", { adding: 6 })).rejects.toBeInstanceOf(
      LimitExceededError,
    );
  });

  it("treats a zero or negative `adding` as one", async () => {
    given({ plan: "starter", prompts: 25 });
    await expect(assertWithinLimit(ORG_ID, "prompts", { adding: 0 })).rejects.toBeInstanceOf(
      LimitExceededError,
    );
    await expect(assertWithinLimit(ORG_ID, "prompts", { adding: -10 })).rejects.toBeInstanceOf(
      LimitExceededError,
    );
  });

  it("enforces workspaces and competitors, not only prompts", async () => {
    given({ plan: "starter", workspaces: 1 }); // Track allows 1 workspace
    await expect(assertWithinLimit(ORG_ID, "workspaces")).rejects.toBeInstanceOf(
      LimitExceededError,
    );

    given({ plan: "starter", competitors: 3 }); // Track allows 3 competitors
    await expect(assertWithinLimit(ORG_ID, "competitors")).rejects.toBeInstanceOf(
      LimitExceededError,
    );

    given({ plan: "starter", competitors: 2 });
    await expect(assertWithinLimit(ORG_ID, "competitors")).resolves.toBeUndefined();
  });

  it("scopes the competitor count to one workspace when told which", async () => {
    given({
      plan: "starter",
      workspaceIds: [WORKSPACE_ID, "44444444-4444-4444-8444-444444444444"],
      competitors: { [WORKSPACE_ID]: 1, "44444444-4444-4444-8444-444444444444": 3 },
    });

    // The quiet workspace still has room...
    await expect(
      assertWithinLimit(ORG_ID, "competitors", { workspaceId: WORKSPACE_ID }),
    ).resolves.toBeUndefined();
    expect(repo.listWorkspaces).not.toHaveBeenCalled();

    // ...but unscoped, the busiest workspace is the one that decides.
    await expect(assertWithinLimit(ORG_ID, "competitors")).rejects.toBeInstanceOf(
      LimitExceededError,
    );
  });

  it("fails closed when the organization cannot be read", async () => {
    given({ organization: null });
    await expect(assertWithinLimit(ORG_ID, "prompts")).rejects.toThrow();
    // Not a limit error — nobody should render an upsell for this.
    await expect(assertWithinLimit(ORG_ID, "prompts")).rejects.not.toBeInstanceOf(
      LimitExceededError,
    );
  });

  it("fails closed in demo mode rather than granting an unlimited plan", async () => {
    given({ databaseConfigured: false });
    await expect(assertWithinLimit(ORG_ID, "prompts")).rejects.toThrow(/DATABASE_URL/);
    expect(repo.getOrganization).not.toHaveBeenCalled();
  });

  it("never touches the database directly", async () => {
    given({ plan: "growth", prompts: 10 });
    await assertWithinLimit(ORG_ID, "prompts");
    expect(repo.countPrompts).toHaveBeenCalledWith(ORG_ID);
  });
});

describe("LimitExceededError", () => {
  it("carries everything an upsell needs, and a 402", async () => {
    given({ plan: "starter", prompts: 25 });
    const error = await assertWithinLimit(ORG_ID, "prompts").catch((e: unknown) => e);

    expect(isLimitExceededError(error)).toBe(true);
    if (!isLimitExceededError(error)) throw new Error("unreachable");

    expect(error.resource).toBe("prompts");
    expect(error.plan).toBe("starter");
    expect(error.planName).toBe("Track");
    expect(error.limit).toBe(25);
    expect(error.current).toBe(25);
    expect(error.status).toBe(402);
    expect(error.message).toContain("Track");
    expect(error.message).toContain("25");
    expect(error.message).toMatch(/prompt/i);
  });

  it("is distinguishable from an ordinary Error", () => {
    expect(isLimitExceededError(new Error("nope"))).toBe(false);
    expect(isLimitExceededError(null)).toBe(false);
    expect(isLimitExceededError("LimitExceededError")).toBe(false);
  });
});

describe("getUsage", () => {
  it("returns null in demo mode — a zeroed bar would read as a measurement", async () => {
    given({ databaseConfigured: false });
    expect(await getUsage(ORG_ID)).toBeNull();
  });

  it("returns null for an organization that does not resolve", async () => {
    given({ organization: null });
    expect(await getUsage(ORG_ID)).toBeNull();
  });

  it("reports used, limit, remaining and atLimit per resource", async () => {
    given({ plan: "growth", prompts: 40, workspaces: 2, competitors: 10 });
    const usage = await getUsage(ORG_ID);

    expect(usage?.plan).toBe("growth");
    expect(usage?.planName).toBe("Signal");
    expect(usage?.resources.prompts).toEqual({
      used: 40,
      limit: 100,
      remaining: 60,
      atLimit: false,
    });
    expect(usage?.resources.competitors).toEqual({
      used: 10,
      limit: 10,
      remaining: 0,
      atLimit: true,
    });
    expect(usage?.resources.workspaces.remaining).toBe(1);
  });

  it("never reports negative remaining after a downgrade", async () => {
    given({ plan: "starter", prompts: 100 }); // was on Signal
    const usage = await getUsage(ORG_ID);

    expect(usage?.resources.prompts.used).toBe(100);
    expect(usage?.resources.prompts.limit).toBe(25);
    expect(usage?.resources.prompts.remaining).toBe(0);
    expect(usage?.resources.prompts.atLimit).toBe(true);
  });

  it("reports zero competitors when the org has no workspaces yet", async () => {
    given({ plan: "starter", workspaceIds: [] });
    const usage = await getUsage(ORG_ID);
    expect(usage?.resources.competitors.used).toBe(0);
  });

  it("carries the entitlement flag alongside the counts", async () => {
    given({ plan: "growth", organization: organization("growth", { subscriptionStatus: "past_due" }) });
    expect((await getUsage(ORG_ID))?.entitled).toBe(false);
  });
});

describe("hasActiveSubscription", () => {
  const now = new Date("2026-07-26T00:00:00.000Z");

  it("is true while paying", () => {
    expect(hasActiveSubscription({ subscriptionStatus: "active", trialEndsAt: null }, now)).toBe(
      true,
    );
  });

  it("is true inside a trial with an end date, as a string or a Date", () => {
    expect(
      hasActiveSubscription({ subscriptionStatus: "trialing", trialEndsAt: "2026-08-01" }, now),
    ).toBe(true);
    expect(
      hasActiveSubscription(
        { subscriptionStatus: "trialing", trialEndsAt: new Date("2026-08-01") },
        now,
      ),
    ).toBe(true);
  });

  it("is false once the trial has expired", () => {
    expect(
      hasActiveSubscription({ subscriptionStatus: "trialing", trialEndsAt: "2026-07-25" }, now),
    ).toBe(false);
  });

  it("is false for a trial with no end date — that is a row we cannot vouch for", () => {
    expect(hasActiveSubscription({ subscriptionStatus: "trialing", trialEndsAt: null }, now)).toBe(
      false,
    );
  });

  it.each(["past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "", "paused"])(
    "is false for subscription status %s",
    (status) => {
      expect(hasActiveSubscription({ subscriptionStatus: status, trialEndsAt: null }, now)).toBe(
        false,
      );
      // even with a future trial date attached
      expect(
        hasActiveSubscription({ subscriptionStatus: status, trialEndsAt: "2027-01-01" }, now),
      ).toBe(false);
    },
  );

  it("ignores a trial end date when the subscription is already active", () => {
    expect(
      hasActiveSubscription({ subscriptionStatus: "active", trialEndsAt: "2020-01-01" }, now),
    ).toBe(true);
  });
});
