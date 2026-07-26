"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  failed,
  ok,
  type ActionState,
  type NewApiKeyState,
} from "@/app/app/_lib/action-state";
import {
  WORKSPACE_COOKIE,
  workspaceCookieOptions,
} from "@/app/app/_lib/active-workspace";
import { starterPrompts } from "@/app/app/_lib/starter-prompts";
import { requireOrganization } from "@/lib/auth/current-user";
import {
  SESSION_COOKIE,
  destroySession,
  expiredSessionCookieOptions,
} from "@/lib/auth/session";
import { assertWithinLimit, isLimitExceededError } from "@/lib/billing/limits";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/db/repositories/apiKeys";
import {
  createCompetitor,
  deleteCompetitor,
  listCompetitors,
} from "@/lib/db/repositories/competitors";
import {
  createPrompt,
  deletePrompt,
  listPrompts,
  setPromptActive,
  updatePrompt,
} from "@/lib/db/repositories/prompts";
import {
  createWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "@/lib/db/repositories/workspaces";
import type { PromptIntent, Workspace } from "@/lib/types";

/**
 * Every mutation the signed-in app makes.
 *
 * Each action does the same four things before it touches Postgres, in this
 * order, and none of them are optional:
 *
 *   1. resolve the caller from their session cookie (`requireOrganization`);
 *   2. prove the caller can reach the target — an id in a FormData field is an
 *      untrusted string until `authorizeWorkspace` says otherwise, and an
 *      organization id is never read from the client at all;
 *   3. check the plan limit for anything being created;
 *   4. validate with zod.
 *
 * Server Functions are reachable by direct POST, not only through our forms, so
 * a check that lives in the page instead of here is not a check.
 *
 * Expected failures are returned as ActionState. Only bugs throw.
 */

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

const INTENT_IDS = [
  "discovery",
  "comparison",
  "evaluation",
  "brand",
] as const satisfies readonly PromptIntent[];

const intentSchema = z.enum(INTENT_IDS);

/** A domain, not a URL: no scheme, no path, no port. */
const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

const workspaceSchema = z.object({
  name: z.string().min(1, "Give the workspace a name.").max(80, "Workspace name is too long."),
  brand: z.string().min(1, "Which brand should we measure?").max(80, "Brand name is too long."),
  domain: z
    .string()
    .min(3, "Add the brand's own domain, e.g. example.com")
    .max(253, "That domain is too long.")
    .regex(DOMAIN_RE, "That doesn't look like a domain. Try example.com"),
  category: z
    .string()
    .max(120, "Keep the category to a short phrase — it gets written into prompts."),
});

const competitorSchema = z.object({
  name: z.string().min(1, "Name the competitor.").max(80, "That name is too long."),
  domain: z
    .string()
    .min(3, "Add the competitor's domain, e.g. example.com")
    .max(253, "That domain is too long.")
    .regex(DOMAIN_RE, "That doesn't look like a domain. Try example.com"),
});

const promptSchema = z.object({
  text: z
    .string()
    .min(3, "A prompt needs to be a real question a buyer would type.")
    .max(300, "Keep prompts under 300 characters."),
  intent: intentSchema,
});

const apiKeyNameSchema = z
  .string()
  .max(60, "Keep the label under 60 characters.");

const uuidSchema = z.uuid("That record no longer exists.");

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** People paste "https://www.example.com/pricing". Take the host. */
function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "That input isn't valid.";
}

/**
 * LimitExceededError carries a message written for the customer. Anything else
 * out of assertWithinLimit — an unreadable organization, a dead connection —
 * is a bug and rethrows rather than being shown as a plan problem.
 */
function planLimitMessage(error: unknown): string | null {
  return isLimitExceededError(error) ? error.message : null;
}

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

const NO_ACCESS = "That workspace isn't available on this account.";

/**
 * Resolves the caller and proves they can reach `workspaceId`. Returns null
 * rather than throwing so the caller renders a message instead of a stack.
 *
 * Deliberately matched against the *active* organization's own workspaces, not
 * merely against the caller's memberships: someone in two organizations must
 * not be able to spend organization A's plan allowance on a workspace that
 * organization B pays for. Switch organizations, then the workspace resolves.
 */
async function authorizeWorkspace(
  workspaceId: string,
): Promise<{ organizationId: string; workspace: Workspace } | null> {
  if (!uuidSchema.safeParse(workspaceId).success) return null;
  const { organization } = await requireOrganization();
  const workspace = (await listWorkspaces(organization.id)).find((w) => w.id === workspaceId);
  if (!workspace) return null;
  return { organizationId: organization.id, workspace };
}

/**
 * `/app` and everything under it read the layout's usage badge, so a single
 * layout-level revalidation is both correct and cheaper than listing paths.
 */
function revalidateApp(): void {
  revalidatePath("/app", "layout");
}

// ---------------------------------------------------------------------------
// Workspaces
// ---------------------------------------------------------------------------

export async function selectWorkspaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, workspaceCookieOptions());
  revalidateApp();
  return ok("Switched workspace.");
}

export async function createWorkspaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { organization } = await requireOrganization();

  const parsed = workspaceSchema.safeParse({
    name: field(formData, "name"),
    brand: field(formData, "brand"),
    domain: normalizeDomain(field(formData, "domain")),
    category: field(formData, "category"),
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));

  try {
    await assertWithinLimit(organization.id, "workspaces");
  } catch (error) {
    const message = planLimitMessage(error);
    if (message === null) throw error;
    return failed(message);
  }

  const workspace = await createWorkspace({
    organizationId: organization.id,
    name: parsed.data.name,
    brand: parsed.data.brand,
    domain: parsed.data.domain,
    category: parsed.data.category,
  });

  // Setting a cookie in an action re-renders the current page and its layouts,
  // so onboarding advances to step two without a redirect.
  (await cookies()).set(WORKSPACE_COOKIE, workspace.id, workspaceCookieOptions());
  revalidateApp();
  return ok(`${workspace.name} created. Now tell us who you compete with.`);
}

export async function updateWorkspaceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  const parsed = workspaceSchema.safeParse({
    name: field(formData, "name"),
    brand: field(formData, "brand"),
    domain: normalizeDomain(field(formData, "domain")),
    category: field(formData, "category"),
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));

  const updated = await updateWorkspace(workspaceId, parsed.data);
  if (!updated) return failed(NO_ACCESS);

  revalidateApp();
  return ok("Saved.");
}

// ---------------------------------------------------------------------------
// Competitors
// ---------------------------------------------------------------------------

export async function createCompetitorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  const parsed = competitorSchema.safeParse({
    name: field(formData, "name"),
    domain: normalizeDomain(field(formData, "domain")),
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));

  try {
    await assertWithinLimit(access.organizationId, "competitors", { workspaceId });
  } catch (error) {
    const message = planLimitMessage(error);
    if (message === null) throw error;
    return failed(message);
  }

  const competitor = await createCompetitor({
    workspaceId,
    name: parsed.data.name,
    domain: parsed.data.domain,
  });

  revalidateApp();
  return ok(`Tracking ${competitor.name}.`);
}

export async function deleteCompetitorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const competitorId = field(formData, "competitorId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  // The id came from the client. It only counts if it is in this workspace.
  const owned = (await listCompetitors(workspaceId)).some((c) => c.id === competitorId);
  if (!owned) return failed("That competitor is already gone.");

  await deleteCompetitor(competitorId);
  revalidateApp();
  return ok("Removed.");
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

export async function createPromptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  const parsed = promptSchema.safeParse({
    text: field(formData, "text"),
    intent: field(formData, "intent") || "discovery",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));

  try {
    await assertWithinLimit(access.organizationId, "prompts");
  } catch (error) {
    const message = planLimitMessage(error);
    if (message === null) throw error;
    return failed(message);
  }

  await createPrompt({
    workspaceId,
    text: parsed.data.text,
    intent: parsed.data.intent,
  });

  revalidateApp();
  return ok("Prompt added. It joins the next scan.");
}

/**
 * Onboarding's "add the suggested prompts" button. The client sends indexes,
 * not text: the suggestions are derived from the workspace's own brand and
 * category, so the server derives them again rather than trusting a payload.
 */
export async function addStarterPromptsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  const suggestions = starterPrompts(access.workspace.brand, access.workspace.category);
  const tracked = new Set((await listPrompts(workspaceId)).map((p) => p.text.toLowerCase()));

  const chosen = formData
    .getAll("index")
    .map((v) => (typeof v === "string" ? Number.parseInt(v, 10) : Number.NaN))
    .filter((i) => Number.isInteger(i) && i >= 0 && i < suggestions.length)
    .map((i) => suggestions[i])
    // A resubmitted form would otherwise spend plan slots on duplicates.
    .filter((s) => !tracked.has(s.text.toLowerCase()));

  if (chosen.length === 0) return failed("Pick at least one prompt you don't already track.");

  let added = 0;
  for (const suggestion of chosen) {
    try {
      await assertWithinLimit(access.organizationId, "prompts");
    } catch (error) {
      const message = planLimitMessage(error);
      if (message === null) throw error;
      revalidateApp();
      return failed(
        added === 0 ? message : `Added ${added} of ${chosen.length}. ${message}`,
      );
    }
    await createPrompt({
      workspaceId,
      text: suggestion.text,
      intent: suggestion.intent,
    });
    added += 1;
  }

  revalidateApp();
  return ok(`Added ${added} prompt${added === 1 ? "" : "s"}.`);
}

export async function updatePromptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const promptId = field(formData, "promptId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);
  if (!(await promptBelongsTo(workspaceId, promptId))) return failed("That prompt is gone.");

  const parsed = promptSchema.safeParse({
    text: field(formData, "text"),
    intent: field(formData, "intent") || "discovery",
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));

  await updatePrompt(promptId, parsed.data);
  revalidateApp();
  return ok("Saved.");
}

export async function togglePromptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const promptId = field(formData, "promptId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);

  const prompt = (await listPrompts(workspaceId)).find((p) => p.id === promptId);
  if (!prompt) return failed("That prompt is gone.");

  // A paused prompt keeps its slot against the plan limit, so no limit check.
  await setPromptActive(promptId, !prompt.active);
  revalidateApp();
  return ok(prompt.active ? "Paused." : "Resumed.");
}

export async function deletePromptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const workspaceId = field(formData, "workspaceId");
  const promptId = field(formData, "promptId");
  const access = await authorizeWorkspace(workspaceId);
  if (!access) return failed(NO_ACCESS);
  if (!(await promptBelongsTo(workspaceId, promptId))) return failed("That prompt is gone.");

  await deletePrompt(promptId);
  revalidateApp();
  return ok("Deleted. Its history stays on past scans.");
}

async function promptBelongsTo(workspaceId: string, promptId: string): Promise<boolean> {
  return (await listPrompts(workspaceId)).some((p) => p.id === promptId);
}

// ---------------------------------------------------------------------------
// API keys
// ---------------------------------------------------------------------------

/**
 * The only response that ever carries the plaintext key. It is not logged, not
 * revalidated into a cache, and not recoverable — the caller shows it once.
 */
export async function createApiKeyAction(
  _prev: NewApiKeyState,
  formData: FormData,
): Promise<NewApiKeyState> {
  const { organization } = await requireOrganization();

  const parsed = apiKeyNameSchema.safeParse(field(formData, "name"));
  if (!parsed.success) return failed(firstIssue(parsed.error));

  const name = parsed.data.length > 0 ? parsed.data : "default";
  const { plaintext, record } = await createApiKey({
    organizationId: organization.id,
    name,
  });

  revalidatePath("/app/api-keys");
  return {
    status: "ok",
    message: "Copy this key now. It is stored hashed and cannot be shown again.",
    secret: plaintext,
    prefix: record.prefix,
  };
}

export async function revokeApiKeyAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { organization } = await requireOrganization();
  const keyId = field(formData, "keyId");
  if (!uuidSchema.safeParse(keyId).success) return failed("That key is already gone.");

  // Scoped by org in SQL, so a key id from another tenant matches nothing.
  const revoked = await revokeApiKey(keyId, organization.id);
  if (!revoked) return failed("That key is already gone.");

  // Read back so the message reflects what the list will show.
  const remaining = (await listApiKeys(organization.id)).filter((k) => k.revokedAt === null);
  revalidatePath("/app/api-keys");
  return ok(
    `Revoked ${revoked.prefix}… — ${remaining.length} key${remaining.length === 1 ? "" : "s"} still live.`,
  );
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  jar.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  redirect("/");
}
