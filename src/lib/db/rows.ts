import type {
  AnswerResult,
  AssistantId,
  Competitor,
  PlanId,
  PromptIntent,
  Sentiment,
  TrackedPrompt,
  Workspace,
} from "../types";
import { ASSISTANTS } from "../types";

/**
 * The seam between Postgres and the domain. Rows are snake_case and mirror
 * src/lib/db/schema.sql column for column; everything above this file speaks
 * camelCase and the types in src/lib/types.ts.
 *
 * Mappers are deliberately tolerant of a row that violates an assumption the
 * schema does not enforce (an unknown assistant id, a plan string added by a
 * future migration) — a repository returns null rather than handing the
 * scoring code a value it will index into and crash on.
 */

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string | null;
  created_at: Date;
}

export interface SessionRow {
  id: string;
  user_id: string;
  expires_at: Date;
  created_at: Date;
}

export interface OrganizationRow {
  id: string;
  name: string;
  owner_user_id: string;
  plan: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string;
  trial_ends_at: Date | null;
  current_period_end: Date | null;
  created_at: Date;
}

export interface MembershipRow {
  organization_id: string;
  user_id: string;
  role: string;
  created_at: Date;
}

export interface WorkspaceRow {
  id: string;
  organization_id: string;
  name: string;
  brand: string;
  domain: string;
  category: string;
  created_at: Date;
}

/** `workspaces` joined to its organization's plan — Workspace.plan lives there. */
export type WorkspaceWithPlanRow = WorkspaceRow & { plan: string };

export interface CompetitorRow {
  id: string;
  workspace_id: string;
  name: string;
  domain: string;
  created_at: Date;
}

export interface PromptRow {
  id: string;
  workspace_id: string;
  text: string;
  intent: string;
  active: boolean;
  created_at: Date;
}

export interface ScanRow {
  id: string;
  workspace_id: string;
  scan_date: Date;
  source: string;
  status: string;
  started_at: Date;
  finished_at: Date | null;
  error: string | null;
}

export interface AnswerRow {
  id: string;
  scan_id: string;
  prompt_id: string;
  assistant: string;
  rank: number | null;
  sentiment: string;
  cited: boolean;
  named_brands: unknown;
  sources: unknown;
  excerpt: string;
  latency_ms: number | null;
  created_at: Date;
}

export interface ApiKeyRow {
  id: string;
  organization_id: string;
  name: string;
  key_hash: string;
  prefix: string;
  last_used_at: Date | null;
  revoked_at: Date | null;
  created_at: Date;
}

export interface ProcessedStripeEventRow {
  id: string;
  type: string;
  processed_at: Date;
}

export interface RateLimitRow {
  bucket: string;
  window_start: Date;
  count: number;
}

// ---------------------------------------------------------------------------
// Domain shapes that have no home in types.ts (billing, plumbing)
// ---------------------------------------------------------------------------

/** Mirrors scans.source. The whole two-mode promise rests on this column. */
export type ScanSource = "live" | "modelled";
export type ScanStatus = "running" | "complete" | "failed";
export type MembershipRole = "owner" | "admin" | "member" | "client";

export interface Organization {
  id: string;
  name: string;
  ownerUserId: string;
  plan: PlanId;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  createdAt: string;
}

export interface Membership {
  organizationId: string;
  userId: string;
  role: MembershipRole;
  createdAt: string;
}

export interface ScanRecord {
  id: string;
  workspaceId: string;
  /** ISO date, YYYY-MM-DD */
  date: string;
  source: ScanSource;
  status: ScanStatus;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
}

/** Never carries key_hash: a hash that never leaves this layer cannot leak. */
export interface ApiKeyRecord {
  id: string;
  organizationId: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

const ASSISTANT_IDS = new Set<string>(ASSISTANTS.map((a) => a.id));
const PLAN_IDS = new Set<string>(["trial", "starter", "growth", "agency"]);
const INTENTS = new Set<string>(["discovery", "comparison", "evaluation", "brand"]);
const SENTIMENTS = new Set<string>(["positive", "neutral", "negative"]);
const ROLES = new Set<string>(["owner", "admin", "member", "client"]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Postgres errors on a malformed uuid, and route params are user input. */
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isAssistantId(value: string): value is AssistantId {
  return ASSISTANT_IDS.has(value);
}

export function isPlanId(value: string): value is PlanId {
  return PLAN_IDS.has(value);
}

export function isPromptIntent(value: string): value is PromptIntent {
  return INTENTS.has(value);
}

export function isSentiment(value: string): value is Sentiment {
  return SENTIMENTS.has(value);
}

export function isScanSource(value: string): value is ScanSource {
  return value === "live" || value === "modelled";
}

export function isScanStatus(value: string): value is ScanStatus {
  return value === "running" || value === "complete" || value === "failed";
}

export function isMembershipRole(value: string): value is MembershipRole {
  return ROLES.has(value);
}

// ---------------------------------------------------------------------------
// Scalars
// ---------------------------------------------------------------------------

/** YYYY-MM-DD. postgres parses both `date` and `timestamptz` into a Date. */
export function toIsoDate(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function toIsoTimestamp(value: Date | string): string {
  return typeof value === "string" ? value : value.toISOString();
}

export function toIsoTimestampOrNull(value: Date | string | null): string | null {
  return value === null ? null : toIsoTimestamp(value);
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function organizationRowToOrganization(row: OrganizationRow): Organization {
  return {
    id: row.id,
    name: row.name,
    ownerUserId: row.owner_user_id,
    plan: isPlanId(row.plan) ? row.plan : "trial",
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    subscriptionStatus: row.subscription_status,
    trialEndsAt: toIsoTimestampOrNull(row.trial_ends_at),
    currentPeriodEnd: toIsoTimestampOrNull(row.current_period_end),
    createdAt: toIsoTimestamp(row.created_at),
  };
}

export function membershipRowToMembership(row: MembershipRow): Membership {
  return {
    organizationId: row.organization_id,
    userId: row.user_id,
    role: isMembershipRole(row.role) ? row.role : "member",
    createdAt: toIsoTimestamp(row.created_at),
  };
}

export function workspaceRowToWorkspace(row: WorkspaceWithPlanRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    domain: row.domain,
    category: row.category,
    plan: isPlanId(row.plan) ? row.plan : "trial",
    createdAt: toIsoDate(row.created_at),
  };
}

export function competitorRowToCompetitor(row: CompetitorRow): Competitor {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    domain: row.domain,
  };
}

export function promptRowToTrackedPrompt(row: PromptRow): TrackedPrompt {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    text: row.text,
    intent: isPromptIntent(row.intent) ? row.intent : "discovery",
    active: row.active,
    createdAt: toIsoDate(row.created_at),
  };
}

/**
 * null when the row names an assistant this build doesn't know: scoring keys
 * straight into ASSISTANT_BY_ID, so a stray id would throw mid-render.
 */
export function answerRowToAnswerResult(row: AnswerRow): AnswerResult | null {
  if (!isAssistantId(row.assistant)) return null;
  return {
    promptId: row.prompt_id,
    assistant: row.assistant,
    rank: row.rank,
    sentiment: isSentiment(row.sentiment) ? row.sentiment : "neutral",
    cited: row.cited,
    namedBrands: stringArray(row.named_brands),
    sources: stringArray(row.sources),
    excerpt: row.excerpt,
  };
}

export function scanRowToScanRecord(row: ScanRow): ScanRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    date: toIsoDate(row.scan_date),
    source: isScanSource(row.source) ? row.source : "modelled",
    status: isScanStatus(row.status) ? row.status : "failed",
    startedAt: toIsoTimestamp(row.started_at),
    finishedAt: toIsoTimestampOrNull(row.finished_at),
    error: row.error,
  };
}

export function apiKeyRowToApiKeyRecord(row: ApiKeyRow): ApiKeyRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    prefix: row.prefix,
    lastUsedAt: toIsoTimestampOrNull(row.last_used_at),
    revokedAt: toIsoTimestampOrNull(row.revoked_at),
    createdAt: toIsoTimestamp(row.created_at),
  };
}

export function userRowToUser(row: UserRow): {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
} {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: toIsoTimestamp(row.created_at),
  };
}
