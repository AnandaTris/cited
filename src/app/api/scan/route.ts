import { createHash } from "node:crypto";

import type { NextRequest } from "next/server";
import { z } from "zod";

import {
  checkRateLimit,
  clientAddress,
  rateLimitHeaders,
  type RateLimitOptions,
} from "@/lib/rate-limit";
import { toDomain } from "@/lib/scan/provider";
import {
  gradeDomain,
  MAX_PUBLIC_PROMPTS,
  normalizeCategory,
  PUBLIC_SCAN_RUNS_PER_HOUR,
} from "@/lib/scan/public-grader";

/**
 * The free public grader.
 *
 *   POST /api/scan
 *   { "domain": "acme.com", "category": "expense management software",
 *     "brand": "Acme" }          // brand optional, guessed from the domain
 *
 * No account, no key, no cookie. The body is a strict object on purpose: this
 * endpoint takes a domain a stranger typed and nothing else, so a request
 * carrying a `workspace`, `workspaceId` or `organization` field is rejected
 * outright rather than silently ignored. There is no code path from here to
 * another tenant's data — nothing in this file reads a workspace.
 *
 * Each run is five prompts × two model calls, given away. The per-IP limit is
 * the only thing standing between this route and an unbounded bill, so it is
 * checked before any model is touched and it counts every attempt, including
 * the ones that come back 429.
 *
 * Route Handlers are uncached by default and this one reads the request body,
 * so there is nothing to opt out of.
 */

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Three free runs an hour per address. Generous for a person, useless for a bot.
 * Not exported: a route module should expose handlers and segment config only.
 */
const PUBLIC_SCAN_RATE_LIMIT: RateLimitOptions = {
  limit: PUBLIC_SCAN_RUNS_PER_HOUR,
  windowSeconds: 3600,
};

/** A scan request is four short strings. Anything larger is not one. */
const MAX_BODY_BYTES = 4_096;

const MAX_DOMAIN_LENGTH = 253;
const MAX_LABEL_LENGTH = 63;

/** Hostnames that never belong to a public brand. */
const RESERVED_TLDS = new Set([
  "local",
  "localhost",
  "internal",
  "intranet",
  "private",
  "home",
  "lan",
  "corp",
  "test",
  "invalid",
  "onion",
]);

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

const Body = z.strictObject({
  domain: z
    .string({ error: "Enter a domain, like acme.com." })
    .min(1, "Enter a domain, like acme.com.")
    .max(300),
  category: z
    .string({ error: "Enter the category a buyer would search for." })
    .min(2, "Enter the category a buyer would search for.")
    .max(80, "Keep the category under 80 characters."),
  brand: z
    .string({ error: "The brand name must be text." })
    .max(80, "Keep the brand name under 80 characters.")
    .optional(),
});

export async function POST(request: NextRequest) {
  const raw = await request.text().catch(() => null);
  if (raw === null) {
    return fail(400, "invalid_request", "The request body could not be read.");
  }
  if (raw.length > MAX_BODY_BYTES) {
    return fail(413, "payload_too_large", "A scan request is four short strings.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail(400, "invalid_request", "The request body must be JSON.");
  }

  const body = Body.safeParse(parsed);
  if (!body.success) {
    return fail(400, "invalid_request", firstIssue(body.error));
  }

  const domain = validateDomain(body.data.domain);
  if (!domain.ok) return fail(400, "invalid_domain", domain.detail);

  // The grader normalises before it fills the templates, and a category that
  // normalises away ("...", "!!") derives no prompts. Caught here so the caller
  // gets a reason, rather than a 200 carrying an empty report and a null score.
  const category = normalizeCategory(body.data.category);
  if (category.length < 2) {
    return fail(
      400,
      "invalid_category",
      "Enter the category a buyer would search for, in words — like “expense management software”.",
    );
  }

  // Counted before any model call, and counted even when it refuses: a client
  // that ignores 429 must not earn a fresh allowance by hammering.
  const limit = await checkRateLimit(bucketFor(request), PUBLIC_SCAN_RATE_LIMIT);
  const headers = rateLimitHeaders(limit);
  if (!limit.allowed) {
    return fail(
      429,
      "rate_limited",
      `The free scan is limited to ${PUBLIC_SCAN_RATE_LIMIT.limit} runs an hour. Try again in ${limit.retryAfterSeconds}s, or start a trial to run it on a schedule.`,
      headers,
    );
  }

  let grade;
  try {
    grade = await gradeDomain({
      domain: domain.value,
      brand: body.data.brand,
      category,
    });
  } catch {
    // gradeDomain captures per-prompt failures itself, so reaching here means
    // something structural broke. Never echo the underlying message publicly.
    return fail(500, "scan_failed", "The scan could not be completed. Try again shortly.", headers);
  }

  return Response.json(
    {
      ok: true,
      domain: grade.domain,
      brand: grade.brand,
      brand_inferred: grade.brandInferred,
      category: grade.category,
      ran_at: grade.ranAt,
      duration_ms: grade.durationMs,
      // The one field a consumer must never have to infer.
      data_source: {
        kind: grade.source,
        measured: grade.source === "live" && grade.results.length > 0,
        reason: grade.reason,
      },
      coverage: grade.coverage,
      limits: {
        prompts: MAX_PUBLIC_PROMPTS,
        assistant_passes: 1,
        runs_per_hour: PUBLIC_SCAN_RATE_LIMIT.limit,
      },
      summary: {
        visibility_score: grade.score,
        presence_rate: grade.presence,
        citation_rate: grade.citations,
        average_rank: grade.averageRank,
        answers_read: grade.results.length,
        prompts_failed: grade.failures.length,
      },
      prompts: grade.prompts,
      results: grade.results,
      failures: grade.failures,
      rivals: grade.rivals,
      sources: grade.sources,
      storage:
        "Nothing from this request is stored. No account, no cookie, no domain kept — the only thing written is a rate-limit counter keyed by a salted hash of your IP address.",
    },
    { headers },
  );
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

type DomainCheck = { ok: true; value: string } | { ok: false; detail: string };

/**
 * A plausible public hostname and nothing else. IPs, localhost, internal TLDs
 * and anything over 253 characters are refused before the scanner sees them.
 */
function validateDomain(input: string): DomainCheck {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.length === 0) return { ok: false, detail: "Enter a domain, like acme.com." };
  if (trimmed.length > MAX_DOMAIN_LENGTH + 20) {
    return { ok: false, detail: `A hostname cannot exceed ${MAX_DOMAIN_LENGTH} characters.` };
  }
  if (trimmed.includes(":") && !trimmed.includes("://")) {
    return { ok: false, detail: "Enter a hostname, not an address with a port." };
  }
  if (IPV4.test(trimmed) || trimmed.startsWith("[")) {
    return { ok: false, detail: "IP addresses are not supported. Enter the brand's domain." };
  }

  // Strips scheme, credentials, path, port and a leading www. — the same
  // normaliser the scanner uses when deciding whether a citation is yours.
  const domain = toDomain(trimmed);
  if (!domain) {
    return { ok: false, detail: "That does not look like a domain. Try the bare hostname, like acme.com." };
  }
  if (domain.length > MAX_DOMAIN_LENGTH) {
    return { ok: false, detail: `A hostname cannot exceed ${MAX_DOMAIN_LENGTH} characters.` };
  }

  const labels = domain.split(".");
  if (labels.length < 2) {
    return { ok: false, detail: "Enter a full domain, including the extension." };
  }
  for (const label of labels) {
    if (label.length === 0 || label.length > MAX_LABEL_LENGTH) {
      return { ok: false, detail: "That hostname has a part that is empty or too long." };
    }
    if (label.startsWith("-") || label.endsWith("-")) {
      return { ok: false, detail: "A part of a hostname cannot start or end with a hyphen." };
    }
  }
  if (RESERVED_TLDS.has(labels[labels.length - 1])) {
    return { ok: false, detail: "That is a private or reserved hostname, not a public domain." };
  }

  return { ok: true, value: domain };
}

// ---------------------------------------------------------------------------
// Plumbing
// ---------------------------------------------------------------------------

/**
 * Salted SHA-256 of the caller's address. The limiter needs to tell two
 * visitors apart; it does not need to know who they are, and this endpoint
 * promises to store no PII, so the raw address never reaches the table.
 *
 * `clientAddress` returns "unknown" when no forwarded header is present, which
 * on a local machine puts every visitor in one bucket. That is correct: a
 * deployment with no proxy has no way to tell callers apart.
 */
function bucketFor(request: NextRequest): string {
  const salt = process.env.PUBLIC_SCAN_SALT ?? "cited-public-scan";
  const digest = createHash("sha256")
    .update(`${salt}:${clientAddress(request)}`)
    .digest("hex")
    .slice(0, 32);
  return `public-scan:${digest}`;
}

function firstIssue(error: z.ZodError): string {
  const issue = error.issues.at(0);
  if (!issue) return "That request was not valid.";
  const path = issue.path.join(".");
  // Strict object: an unexpected key is the interesting case, so name it.
  if (issue.code === "unrecognized_keys") {
    return "This endpoint accepts only domain, brand and category. It cannot read an existing workspace.";
  }
  return path ? `${path}: ${issue.message}` : issue.message;
}

function fail(
  status: number,
  error: string,
  detail: string,
  headers: Record<string, string> = {},
): Response {
  return Response.json({ ok: false, error, detail }, { status, headers });
}
