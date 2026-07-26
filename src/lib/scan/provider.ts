import type { Anthropic } from "@anthropic-ai/sdk";

import { ASSISTANTS, ASSISTANT_BY_ID, type AssistantId } from "../types";

/**
 * What a live scan is allowed to query.
 *
 * Exactly one surface has an API Cited can measure honestly: Claude, via the
 * Anthropic SDK. Every other entry in ASSISTANTS is reported as unsupported,
 * with the reason, and no row is written for it. The tempting shortcut — ask
 * Claude to answer "as ChatGPT would" and file the result under `chatgpt` —
 * would put invented numbers behind a scans.source of 'live', which is the one
 * thing this product may never do.
 *
 * Adding a real surface means adding a provider here whose `ask` actually
 * reaches that vendor's API. Nothing else in the scanner needs to change.
 */

export const SCAN_MODEL = "claude-opus-5";

const ASK_MAX_TOKENS = 1500;
const ASK_TIMEOUT_MS = 60_000;
/** Also keeps the server-tool loop under its iteration limit, so no pause_turn. */
const MAX_SEARCHES = 4;

export interface ProviderAnswer {
  /** The answer text as the assistant produced it. */
  text: string;
  /** Domains the answer pointed at, in order, deduped. */
  sources: string[];
  latencyMs: number;
}

export interface AssistantProvider {
  id: AssistantId;
  ask(prompt: string, options?: { signal?: AbortSignal }): Promise<ProviderAnswer>;
}

export interface UnsupportedAssistant {
  id: AssistantId;
  /** Shown in the scan summary. Never blank — silence reads as a measurement. */
  reason: string;
}

export class ProviderError extends Error {
  constructor(
    readonly assistant: AssistantId,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ProviderError";
  }
}

// ---------------------------------------------------------------------------
// Anthropic client
// ---------------------------------------------------------------------------

let cachedClient: Anthropic | null = null;

/**
 * Imported lazily: `scanMode()` in engine.ts reaches this module from pages
 * that never scan anything, and the SDK should not ride along into their
 * bundles just to answer a boolean.
 */
export async function anthropicClient(): Promise<Anthropic> {
  if (!cachedClient) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("ANTHROPIC_API_KEY is not set.");
    }
    const { Anthropic: Ctor } = await import("@anthropic-ai/sdk");
    cachedClient = new Ctor({ maxRetries: 1, timeout: ASK_TIMEOUT_MS });
  }
  return cachedClient;
}

// ---------------------------------------------------------------------------
// Domains
// ---------------------------------------------------------------------------

/** Bare registrable host, or null when `value` isn't a host at all. */
export function toDomain(value: string): string | null {
  let host = value.trim().toLowerCase();
  if (!host) return null;

  const scheme = host.indexOf("://");
  if (scheme !== -1) host = host.slice(scheme + 3);
  const at = host.lastIndexOf("@");
  if (at !== -1) host = host.slice(at + 1);
  host = host.split(/[/?#]/)[0].split(":")[0];
  if (host.startsWith("www.")) host = host.slice(4);

  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) ? host : null;
}

/** True when `source` is the brand's domain or a subdomain of it. */
export function domainMatches(source: string, brandDomain: string): boolean {
  const a = toDomain(source);
  const b = toDomain(brandDomain);
  if (!a || !b) return false;
  return a === b || a.endsWith(`.${b}`);
}

// ---------------------------------------------------------------------------
// Claude
// ---------------------------------------------------------------------------

/**
 * Part of the measurement, not copy. Every number in every trend line was
 * produced under this exact wording — changing it is a schema change, and old
 * points stop being comparable to new ones.
 */
const ANSWER_SYSTEM = [
  "Answer as a general-purpose AI assistant would for someone researching this question.",
  "Search the web when current information would change the answer.",
  "Name the specific products, vendors or companies you would actually recommend, best first.",
  "Keep the answer under 200 words.",
].join(" ");

export function claudeProvider(): AssistantProvider {
  return {
    id: "claude",
    async ask(prompt, options) {
      const client = await anthropicClient();
      const startedAt = Date.now();

      let message: Anthropic.Message;
      try {
        message = await client.messages.create(
          {
            model: SCAN_MODEL,
            max_tokens: ASK_MAX_TOKENS,
            system: ANSWER_SYSTEM,
            messages: [{ role: "user", content: prompt }],
            tools: [
              { type: "web_search_20260209", name: "web_search", max_uses: MAX_SEARCHES },
            ],
          },
          { timeout: ASK_TIMEOUT_MS, signal: options?.signal },
        );
      } catch (error) {
        throw new ProviderError("claude", describe(error), { cause: error });
      }

      if (message.stop_reason === "refusal") {
        throw new ProviderError(
          "claude",
          `refused the prompt (${message.stop_details?.category ?? "unspecified"})`,
        );
      }

      const read = readAnswer(message);
      if (!read.text) {
        throw new ProviderError("claude", `returned no answer text (${message.stop_reason})`);
      }
      return { ...read, latencyMs: Date.now() - startedAt };
    },
  };
}

/**
 * Citations are what the answer actually points a reader at; the raw search
 * results are only a fallback, because a result the model never cited is not
 * a source of the answer.
 */
function readAnswer(message: Anthropic.Message): { text: string; sources: string[] } {
  const parts: string[] = [];
  const cited: string[] = [];
  const searched: string[] = [];

  for (const block of message.content) {
    if (block.type === "text") {
      parts.push(block.text);
      for (const citation of block.citations ?? []) {
        if (citation.type === "web_search_result_location") pushDomain(cited, citation.url);
      }
    } else if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
      for (const result of block.content) pushDomain(searched, result.url);
    }
  }

  return {
    text: parts.join("\n").trim(),
    sources: cited.length ? cited : searched,
  };
}

function pushDomain(into: string[], url: string): void {
  const domain = toDomain(url);
  if (domain && !into.includes(domain)) into.push(domain);
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export interface ResolvedProviders {
  providers: AssistantProvider[];
  unsupported: UnsupportedAssistant[];
}

/** Splits ASSISTANTS into what this environment can query and what it cannot. */
export function resolveProviders(): ResolvedProviders {
  const providers: AssistantProvider[] = [];
  const unsupported: UnsupportedAssistant[] = [];

  for (const assistant of ASSISTANTS) {
    if (assistant.id !== "claude") {
      unsupported.push({ id: assistant.id, reason: noClientReason(assistant.id) });
    } else if (!process.env.ANTHROPIC_API_KEY) {
      unsupported.push({ id: assistant.id, reason: "ANTHROPIC_API_KEY is not set." });
    } else {
      providers.push(claudeProvider());
    }
  }

  return { providers, unsupported };
}

export function getProviders(): AssistantProvider[] {
  return resolveProviders().providers;
}

export function unsupportedAssistants(): UnsupportedAssistant[] {
  return resolveProviders().unsupported;
}

/** Whether a scan can be run against a real assistant right now. */
export function liveScanAvailable(): boolean {
  return resolveProviders().providers.length > 0;
}

function noClientReason(id: AssistantId): string {
  return ASSISTANT_BY_ID[id].mode === "proxy"
    ? "No public API. Cited would have to infer this surface, and an inferred number is not a measurement."
    : "No first-party API client is wired in this build, so it is never queried.";
}
