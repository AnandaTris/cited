"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import CoverageNote from "@/components/CoverageNote";
import { ButtonLink, buttonClass, inputClass } from "@/components/ui";
import { fmtPct, fmtScore, sentimentColor } from "@/lib/format";
import { PROMPT_INTENTS, type AnswerResult } from "@/lib/types";
import type {
  PublicPromptTemplate,
  PublicScanCoverage,
  PublicScanFailure,
  PublicScanPrompt,
  PublicScanRival,
} from "@/lib/scan/public-grader";

/**
 * The instrument on /scan.
 *
 * Client-side because it has a form, a run, and a clock. It talks to
 * POST /api/scan rather than a Server Function so the public tool and the
 * public API are the same code path with the same rate limit — if the button
 * works, the curl works.
 *
 * The type imports above are erased at compile time, so pulling them from the
 * grader does not drag the Anthropic SDK into the browser bundle. The template
 * *values* arrive as props from the server for the same reason.
 *
 * What is shown while a run is in flight is only what is actually true: the
 * prompts (derived locally, identical to the ones the server derives), the fact
 * that all five were dispatched at once, and a real elapsed clock. There is no
 * fake per-prompt progress bar, because there is no per-prompt progress to
 * report — the running state is a tabular clock that ticks, which is both the
 * honest signal and, per DESIGN.md §2.7, the only kind of motion this system
 * allows on a control: a number that changes because time actually passed.
 */

// ---------------------------------------------------------------------------
// Wire shape — mirrors the JSON in src/app/api/scan/route.ts
// ---------------------------------------------------------------------------

interface ScanSuccess {
  ok: true;
  domain: string;
  brand: string;
  brand_inferred: boolean;
  category: string;
  ran_at: string;
  duration_ms: number;
  data_source: { kind: "live" | "modelled"; measured: boolean; reason: string };
  coverage: PublicScanCoverage;
  limits: { prompts: number; assistant_passes: number; runs_per_hour: number };
  summary: {
    visibility_score: number | null;
    presence_rate: number | null;
    citation_rate: number | null;
    average_rank: number | null;
    answers_read: number;
    prompts_failed: number;
  };
  prompts: PublicScanPrompt[];
  results: AnswerResult[];
  failures: PublicScanFailure[];
  rivals: PublicScanRival[];
  sources: { domain: string; count: number; share: number }[];
  storage: string;
}

interface ScanFailure {
  ok: false;
  error: string;
  detail: string;
}

type ScanState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; grade: ScanSuccess };

const IDLE: ScanState = { status: "idle" };

const INTENT_LABEL = new Map(PROMPT_INTENTS.map((i) => [i.id, i.label]));

export interface ScanConsoleProps {
  /** True when a run right now would query a real assistant. */
  measured: boolean;
  /** Coverage the next run would have — shown before anyone presses the button. */
  coverage: PublicScanCoverage;
  templates: readonly PublicPromptTemplate[];
  maxPrompts: number;
  runsPerHour: number;
  /**
   * A domain carried over from the landing page's hero field, via `?domain=`.
   *
   * The hero asks for a domain because self-referential encoding is the
   * strongest engagement effect in the literature — a page that measures the
   * reader beats any page that describes measurement. That only pays off if the
   * value survives the navigation; asking twice is worse than not asking on the
   * landing page at all.
   *
   * Sanitised on the server before it reaches here. Nothing is stored.
   */
  initialDomain?: string;
}

export default function ScanConsole({
  measured,
  coverage,
  templates,
  maxPrompts,
  runsPerHour,
  initialDomain = "",
}: ScanConsoleProps) {
  const [domain, setDomain] = useState(initialDomain);
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [state, formAction, pending] = useActionState(runScan, IDLE);
  const resultRef = useRef<HTMLDivElement>(null);

  const domainId = useId();
  const categoryId = useId();
  const brandId = useId();

  const effectiveBrand = brand.trim() || brandFromDomain(domain);
  const preview = templates.slice(0, maxPrompts).map((template, index) => ({
    key: template.id,
    index,
    intent: template.intent,
    why: template.why,
    pattern: template.pattern,
    text: fill(template.pattern, {
      brand: effectiveBrand || "{brand}",
      category: category.trim().toLowerCase() || "{category}",
    }),
    ready: Boolean(effectiveBrand) && Boolean(category.trim()),
  }));

  // Send focus to the report when a run lands, so a keyboard or screen-reader
  // visitor is not left at the bottom of a form that appears to have done nothing.
  useEffect(() => {
    if (state.status === "done") resultRef.current?.focus();
  }, [state]);

  return (
    <div className="mx-auto w-full max-w-page px-5 sm:px-8">
      {!measured ? <ModelledBanner reason={coverage.label} /> : null}

      <div className="instrument grid rounded-0 border border-ink-250 bg-ink-050 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* ------------------------------------------------------------- */}
        {/* Input */}
        {/* ------------------------------------------------------------- */}
        <form
          action={formAction}
          className="border-b border-ink-250 px-5 py-6 sm:px-6 lg:border-r lg:border-b-0"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="t-d3 text-ink-900">Run it on your domain</h2>
            <span className="t-label text-ink-500">
              {runsPerHour} runs / hour
            </span>
          </div>
          <p className="t-prose-sm mt-3 max-w-[46ch] text-ink-600">
            No account, no card, no cookie.
          </p>

          <div className="mt-6 flex flex-col gap-4">
            <Field
              id={domainId}
              name="domain"
              label="Domain"
              hint="The bare hostname. We strip http:// and www. for you."
              placeholder="acme.com"
              value={domain}
              onChange={setDomain}
              required
              autoComplete="url"
              disabled={pending}
            />
            <Field
              id={categoryId}
              name="category"
              label="Category"
              hint="How a buyer would say it, not how your marketing says it."
              placeholder="expense management software"
              value={category}
              onChange={setCategory}
              required
              disabled={pending}
            />
            <Field
              id={brandId}
              name="brand"
              label="Brand name"
              hint={
                brand.trim()
                  ? "Every rank below is matched against this exact string."
                  : `Optional. Left blank we will guess “${
                      brandFromDomain(domain) || "Acme"
                    }” from the domain.`
              }
              placeholder={brandFromDomain(domain) || "Acme"}
              value={brand}
              onChange={setBrand}
              disabled={pending}
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending || undefined}
            className={buttonClass("primary", "md", "mt-6 w-full")}
          >
            {pending ? "Running…" : `Run ${maxPrompts} prompts`}
          </button>

          <p className="t-data-sm mt-4 text-ink-500">
            {measured
              ? `Each run asks one assistant ${maxPrompts} questions and reads the answers. It takes 20–60 seconds because the answers are generated live.`
              : "This deployment has no assistant API key, so nothing will be asked. The result will be modelled and labelled as modelled."}
          </p>
        </form>

        {/* ------------------------------------------------------------- */}
        {/* The five prompts, assembling as you type */}
        {/* ------------------------------------------------------------- */}
        <div className="px-5 py-6 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="t-d3 text-ink-900">The {maxPrompts} prompts</h2>
            <span className="t-label text-ink-500">
              {pending ? `in flight · ${maxPrompts}` : "templates, not research"}
            </span>
          </div>
          <p className="t-prose-sm mt-3 max-w-[52ch] text-ink-600">
            These are fixed templates with your category slotted in. Nothing here was
            scraped or inferred about your brand — you can read the patterns and check
            them against the questions we ran.
          </p>

          <ol className="mt-5 border-t border-ink-250">
            {preview.map((prompt) => (
              <li
                key={prompt.key}
                className={`border-b border-ink-250 py-3 ${pending ? "pl-3 shadow-[inset_2px_0_0_var(--color-ink-400)]" : ""}`}
              >
                <div className="flex items-baseline gap-3">
                  <span className="tnum t-label shrink-0 text-ink-500">
                    {String(prompt.index + 1).padStart(2, "0")}
                  </span>
                  <p
                    className={`t-data min-w-0 flex-1 ${
                      prompt.ready ? "text-ink-900" : "text-ink-500"
                    }`}
                  >
                    &ldquo;{prompt.text}&rdquo;
                  </p>
                  <span className="t-label shrink-0 text-ink-500">
                    {INTENT_LABEL.get(prompt.intent) ?? prompt.intent}
                  </span>
                </div>
                <p className="t-data-sm mt-1.5 pl-[calc(0.75rem+1.4ch)] text-ink-600">
                  {prompt.why}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* --------------------------------------------------------------- */}
      {/* Run log + result */}
      {/* --------------------------------------------------------------- */}
      <RunLog pending={pending} state={state} maxPrompts={maxPrompts} measured={measured} />

      {state.status === "error" ? (
        <div role="alert" className="mt-6 flex rounded-0 border border-ink-300 bg-ink-050">
          <span aria-hidden className="hatch w-2 shrink-0 border-r border-ink-300" />
          <div className="min-w-0 px-4 py-3">
            <p className="t-label text-ink-600">Run stopped</p>
            <p className="t-prose-sm mt-1.5 text-ink-700">{state.message}</p>
          </div>
        </div>
      ) : null}

      {state.status === "done" ? (
        <div ref={resultRef} tabIndex={-1} className="mt-6 focus-visible:outline-none">
          <Report grade={state.grade} />
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

async function runScan(_previous: ScanState, formData: FormData): Promise<ScanState> {
  const body = {
    domain: String(formData.get("domain") ?? ""),
    category: String(formData.get("category") ?? ""),
    brand: String(formData.get("brand") ?? "").trim() || undefined,
  };

  let response: Response;
  try {
    response = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { status: "error", message: "The request never reached us. Check your connection and try again." };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { status: "error", message: "The scan returned something unreadable. Try again shortly." };
  }

  if (!response.ok) {
    const failure = payload as Partial<ScanFailure>;
    return {
      status: "error",
      message: failure.detail ?? `The scan failed (HTTP ${response.status}).`,
    };
  }

  return { status: "done", grade: payload as ScanSuccess };
}

// ---------------------------------------------------------------------------
// Run log
// ---------------------------------------------------------------------------

/**
 * The running state.
 *
 * The elapsed clock is set at `metric-lg` in tabular figures, which is the
 * whole design of this block: nothing here is animated, and the only thing that
 * moves is a number that moved because a second actually passed. Tabular
 * figures mean the row never reflows while it counts.
 */
function RunLog({
  pending,
  state,
  maxPrompts,
  measured,
}: {
  pending: boolean;
  state: ScanState;
  maxPrompts: number;
  measured: boolean;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!pending) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [pending]);

  if (!pending && state.status === "idle") return null;

  const lines: string[] = [];
  if (pending) {
    lines.push(`prompts derived — ${maxPrompts}`);
    lines.push(
      measured
        ? `dispatch → ${maxPrompts} prompts, one assistant pass`
        : "no assistant configured — building a modelled result",
    );
    lines.push("awaiting answers");
  } else if (state.status === "done") {
    const g = state.grade;
    lines.push(`prompts derived — ${g.prompts.length}`);
    lines.push(
      `${g.summary.answers_read} answer${g.summary.answers_read === 1 ? "" : "s"} ${
        g.data_source.measured ? "read" : "simulated — nothing was asked"
      }` +
        (g.summary.prompts_failed > 0
          ? `, ${g.summary.prompts_failed} prompt${g.summary.prompts_failed === 1 ? "" : "s"} unreadable`
          : ""),
    );
    lines.push(`scored — ${g.data_source.kind}, ${(g.duration_ms / 1000).toFixed(1)}s`);
    lines.push("nothing written — no account, no cookie, no stored domain");
  } else {
    lines.push("run stopped");
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-6 rounded-0 border border-ink-250 bg-ink-050"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-ink-250 px-5 py-2.5">
        <span className="t-label text-ink-600">
          {pending ? "Run in progress" : "Run log"}
        </span>
        {pending ? (
          <span className="flex items-baseline gap-2">
            <span className="t-label text-ink-500">Elapsed</span>
            <span className="tnum t-metric-md text-ink-900">{clock(elapsed)}</span>
            <span className="t-micro text-ink-500">typical 20–60s</span>
          </span>
        ) : null}
      </div>

      <ol className="flex flex-col px-5 py-4">
        {lines.map((line, i) => (
          <li
            key={line}
            className="t-data-sm flex gap-2.5 py-0.5 text-ink-600"
          >
            <span
              aria-hidden
              className={`mt-1.5 block size-1.5 shrink-0 rounded-0 ${
                pending && i === lines.length - 1
                  ? "border border-ink-400"
                  : "bg-ink-400"
              }`}
            />
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function Report({ grade }: { grade: ScanSuccess }) {
  const modelled = !grade.data_source.measured;
  const byPrompt = new Map(grade.results.map((r) => [r.promptId, r]));
  const failureByPrompt = new Map(grade.failures.map((f) => [f.promptId, f]));
  const maxRival = Math.max(...grade.rivals.map((r) => r.mentions), 1);
  const maxSource = Math.max(...grade.sources.map((s) => s.share), 1);

  return (
    <section aria-label={`Scan report for ${grade.domain}`}>
      {/* Report masthead — this block is what gets screenshotted. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 rounded-0 border border-ink-250 border-b-0 bg-ink-100 px-5 py-2.5">
        <span className="t-label text-ink-600">Scan report</span>
        <span className="tnum t-label flex flex-wrap items-baseline gap-x-3 text-ink-500">
          <span className="text-ink-800">{grade.domain}</span>
          <span aria-hidden className="text-ink-400">·</span>
          <span>{grade.category}</span>
          <span aria-hidden className="text-ink-400">·</span>
          <span>{utcStamp(grade.ran_at)}</span>
        </span>
      </div>

      {/* The disclosure is above the score, always, never collapsible, and it
          is the widest object on the page. It carries no hue on purpose:
          modelled is not an error, it is a provenance fact, and a red banner
          would invite the reader to dismiss it as a warning they can ignore. */}
      {modelled ? <ModelledBanner reason={grade.data_source.reason} attached /> : null}

      <div className="grid rounded-0 border border-ink-250 bg-ink-050 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
        <div className="border-b border-ink-250 px-5 py-6 sm:px-6 lg:border-r lg:border-b-0">
          <p className="t-label text-ink-500">Visibility score</p>
          <p className="tnum t-metric-xl mt-4 text-ink-900">
            {grade.summary.visibility_score === null
              ? "—"
              : fmtScore(grade.summary.visibility_score)}
          </p>
          <p className="t-prose-sm mt-4 text-ink-700">
            {grade.summary.visibility_score === null
              ? "No answer came back readable, so there is no score. A zero here would claim a measured wipeout we did not measure."
              : `${grade.brand} across ${grade.summary.answers_read} ${
                  modelled ? "simulated" : ""
                } answer${grade.summary.answers_read === 1 ? "" : "s"}.`.replace(/\s+/g, " ")}
          </p>

          <p className="t-data-sm mt-5 border-t border-ink-250 pt-4 text-ink-500">
            Scored with the formula published at{" "}
            <Link
              href="/#score"
              className="press text-ink-800 underline decoration-ink-300 underline-offset-4 hover:text-sodium-300"
            >
              cited/#score
            </Link>
            . You can reproduce it from the ranks below.
          </p>
        </div>

        {/* Divided by the grid gap rather than per-cell borders, so nothing
            double-draws against the frame's own hairline. */}
        <div className="grid grid-cols-2 gap-px bg-ink-250 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <Cell label="Presence" value={pct(grade.summary.presence_rate)} note="answers naming you" />
          <Cell
            label="Citations"
            value={pct(grade.summary.citation_rate)}
            note={modelled ? "nothing was cited" : "answers linking you"}
          />
          <Cell
            label="Average rank"
            value={
              grade.summary.average_rank === null ? "—" : `#${fmtScore(grade.summary.average_rank)}`
            }
            note={modelled ? "needs a real answer" : "where you appear"}
          />
          <Cell
            label={modelled ? "Answers modelled" : "Answers read"}
            value={String(grade.summary.answers_read)}
            note={
              grade.summary.prompts_failed > 0
                ? `${grade.summary.prompts_failed} unreadable`
                : `of ${grade.prompts.length} prompts`
            }
          />
        </div>
      </div>

      {/*
        Attached to the metric frame, not filed in a footnote. A score built from
        one surface at weight 0.08 reads as a cross-engine number unless the
        denominator is touching it. Same component the dashboard uses.
      */}
      <CoverageNote coverage={grade.coverage} measured={grade.data_source.measured} />

      {/* Per-prompt outcome */}
      <div className="mt-6 rounded-0 border border-ink-250 bg-ink-050">
        <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-ink-250 px-5 py-3">
          <h3 className="t-d4 text-ink-900">What each prompt returned</h3>
          <span className="t-label text-ink-500">
            {grade.prompts.length} prompts · {grade.summary.answers_read} answers
          </span>
        </header>
        <ol>
          {grade.prompts.map((prompt, index) => (
            <PromptRow
              key={prompt.id}
              index={index}
              prompt={prompt}
              result={byPrompt.get(prompt.id) ?? null}
              failure={failureByPrompt.get(prompt.id) ?? null}
              brand={grade.brand}
              measured={grade.data_source.measured}
            />
          ))}
        </ol>
      </div>

      {/* Rivals + sources */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="rounded-0 border border-ink-250 bg-ink-050">
          <header className="border-b border-ink-250 px-5 py-3">
            <h3 className="t-d4 text-ink-900">Named instead of you</h3>
          </header>
          <div className="p-5">
            {grade.rivals.length === 0 ? (
              <p className="t-prose-sm text-ink-600">
                {modelled
                  ? "A modelled run cannot know which brands an assistant would actually name. Printing plausible-looking competitors here would be a fabrication, so it names none. A tracked workspace returns the real list."
                  : "No other brand was named in these answers."}
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {grade.rivals.map((rival) => (
                  <li key={rival.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="t-data truncate text-ink-900">{rival.name}</span>
                      <span className="tnum t-metric-sm shrink-0 text-ink-800">
                        {rival.mentions}
                        <span className="t-data-sm text-ink-500">×</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-0.5 w-full bg-ink-200">
                      <div
                        className="h-full bg-ink-400"
                        style={{ width: `${(rival.mentions / maxRival) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="rounded-0 border border-ink-250 bg-ink-050">
          <header className="border-b border-ink-250 px-5 py-3">
            <h3 className="t-d4 text-ink-900">Sources the answers cited</h3>
          </header>
          <div className="p-5">
            {modelled ? (
              <p className="t-prose-sm text-ink-600">
                Empty by design. Nothing was asked, so nothing cited anyone — and the
                model can only fill this panel by naming real publishers as having
                written about {grade.brand}, which would be a fabrication rather than a
                simulation. Same reason the rival list beside it is empty.
              </p>
            ) : grade.sources.length === 0 ? (
              <p className="t-prose-sm text-ink-600">
                These answers pointed at no sources.
              </p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {grade.sources.map((source) => (
                  <li key={source.domain}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span
                        className={`t-data truncate ${
                          source.domain === grade.domain ? "text-sodium-300" : "text-ink-700"
                        }`}
                      >
                        {source.domain}
                        {source.domain === grade.domain ? " · you" : ""}
                      </span>
                      <span className="tnum t-data-sm shrink-0 text-ink-600">
                        {fmtPct(source.share)}
                      </span>
                    </div>
                    <div className="mt-1 h-px w-full bg-ink-200">
                      <div
                        className={`h-px ${
                          source.domain === grade.domain ? "bg-sodium-300" : "bg-ink-400"
                        }`}
                        style={{ width: `${(source.share / maxSource) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      {/* Next step */}
      <div className="mt-6 rounded-0 border border-ink-250 bg-ink-050 px-5 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h3 className="t-d3 max-w-[26ch] text-ink-900">
              One run is a snapshot. The number that matters is the trend.
            </h3>
            <p className="prose mt-3 max-w-[58ch] text-ink-700">
              {modelled
                ? `This run was modelled, so it measured nothing. A tracked workspace asks the real question on a schedule, on your own prompt list, and tells you the day a placement disappears.`
                : `This is a single pass on ${grade.prompts.length} prompts against ${
                    grade.coverage.assistants.length === 1
                      ? "one assistant"
                      : `${grade.coverage.assistants.length} assistants`
                  }. Tracking runs it on a schedule, on your own prompt list, and tells you the day a placement disappears.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href="/signup" variant="primary" size="md">
              Track this weekly
            </ButtonLink>
            <ButtonLink href="/dashboard" variant="secondary" size="md">
              See the full dashboard
            </ButtonLink>
          </div>
        </div>
        <p className="t-data-sm mt-6 border-t border-ink-250 pt-4 text-ink-500">
          {grade.storage}
        </p>
      </div>
    </section>
  );
}

function PromptRow({
  index,
  prompt,
  result,
  failure,
  brand,
  measured,
}: {
  index: number;
  prompt: PublicScanPrompt;
  result: AnswerResult | null;
  failure: PublicScanFailure | null;
  brand: string;
  /** False when nothing was asked. Every claim in this row is scoped by it. */
  measured: boolean;
}) {
  const present = result !== null && result.rank !== null;

  return (
    <li className="border-b border-ink-250 px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="tnum t-label text-ink-500">
          {String(index + 1).padStart(2, "0")}
        </span>
        <p className="t-data min-w-0 flex-1 text-ink-900">
          &ldquo;{prompt.text}&rdquo;
        </p>
        <span className="t-label text-ink-500">
          {INTENT_LABEL.get(prompt.intent) ?? prompt.intent}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-[calc(0.75rem+1.4ch)]">
        {/* Simulated is a disclosed limit (Proof); a failed request is a fault
            (hatch). Two different claims, two different marks. */}
        {!measured && !failure ? <Tag tone="proof">Simulated</Tag> : null}
        {failure ? (
          <Tag tone="hatch">Could not run</Tag>
        ) : present && result ? (
          <>
            {/* Present is a filled Sodium cell; the rank sits beside it, never
                inside a coloured pill. */}
            <Tag tone="present">Named #{result.rank}</Tag>
            {/* A 2x12 tick, not a badge: the colour annotates, it does not
                fill. aria-hidden because the word beside it already says it —
                a labelled tick would announce the sentiment twice. */}
            <span className="t-data-sm flex items-center gap-2 text-ink-600">
              <span
                aria-hidden
                style={{ background: sentimentColor(result.sentiment) }}
                className="block h-3 w-0.5 shrink-0 rounded-0"
              />
              {result.sentiment} sentiment
            </span>
            {/* A modelled row cites nothing, so "did not link your domain" would
                be a finding about the brand rather than a fact about the run. */}
            {measured ? (
              <span className="t-data-sm text-ink-600">
                {result.cited ? "linked your domain" : "did not link your domain"}
              </span>
            ) : null}
          </>
        ) : (
          <>
            <Tag tone="absent">Not named</Tag>
            <span className="t-data-sm text-ink-600">
              {measured
                ? `the answer came back and ${brand} was not in it`
                : "no answer was asked for — the model put this prompt in the absent column"}
            </span>
          </>
        )}
      </div>

      {failure ? (
        <p className="t-data-sm mt-2 pl-[calc(0.75rem+1.4ch)] text-ink-600">
          {failure.reason} It is not counted as a zero — a failed request is not an
          absence.
        </p>
      ) : null}

      {result && result.namedBrands.length > 0 ? (
        <p className="t-data-sm mt-2 flex flex-wrap items-baseline gap-x-2 pl-[calc(0.75rem+1.4ch)] text-ink-600">
          <span className="t-label text-ink-500">Named</span>
          <span>{result.namedBrands.join(" · ")}</span>
        </p>
      ) : null}

      {result && result.excerpt ? (
        <figure className="mt-3 ml-[calc(0.75rem+1.4ch)]">
          <figcaption className="t-label text-ink-500">
            {measured ? "Verbatim from the answer" : "Simulated — not a quote from anyone"}
          </figcaption>
          {/* Serif, because this is a sentence a model wrote — not a
              measurement. DESIGN.md §2.9: the answer excerpt is the most
              persuasive object in the product and it is the one place running
              prose belongs. */}
          <blockquote className="t-prose-sm mt-2 border-l border-ink-300 pl-4 text-ink-700">
            {result.excerpt}
          </blockquote>
        </figure>
      ) : null}
    </li>
  );
}

// ---------------------------------------------------------------------------
// Bits
// ---------------------------------------------------------------------------

/**
 * The one thing on this page that must never be missed.
 *
 * It is the full width of the report, it sits directly above the score with no
 * gap when `attached`, it is not collapsible, and it is set in Proof — the
 * system's mark for a limit we chose and disclosed.
 *
 * WHY THIS IS PROOF AND NOT THE HATCH IT USED TO BE
 *
 * The old reasoning was that a hue would read as an alarm: red would look like
 * a failure the visitor can dismiss, Sodium would look like a badge, and the
 * hatch read as "not what you think it is". The instinct was right and the
 * execution was measurably wrong — a texture over unreliable data lowers trust
 * in it *and* the odds of reading it correctly (study cited in
 * src/components/CoverageNote.tsx), which is the exact opposite of what a
 * banner whose whole job is to be believed needs to do.
 *
 * Proof keeps the half that mattered: cyan is nowhere in the up/down
 * vocabulary, so "this is a simulation" still cannot be misread as "you lost".
 * The solid 6px dot replaces the texture as the thing that catches the eye, and
 * the hatch stays behind for runs that actually failed — "Could not run" above.
 */
function ModelledBanner({
  reason,
  attached = false,
}: {
  reason: string;
  /** Butt it against the metric frame below, so nothing can come between them. */
  attached?: boolean;
}) {
  return (
    <div
      className={`rounded-0 border border-proof-500 bg-proof-tint px-5 py-4 ${
        attached ? "border-b-0" : "mb-6"
      }`}
    >
      <p className="t-label-lg flex items-center gap-2 text-proof-300">
        <span aria-hidden className="block h-1.5 w-1.5 shrink-0 bg-proof-300" />
        Modelled — not a measurement
      </p>
      <p className="t-prose-sm mt-2 max-w-[80ch] text-ink-700">{reason}</p>
    </div>
  );
}

function Field({
  id,
  name,
  label,
  hint,
  placeholder,
  value,
  onChange,
  required = false,
  autoComplete,
  disabled = false,
}: {
  id: string;
  name: string;
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  autoComplete?: string;
  disabled?: boolean;
}) {
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="t-label text-ink-500">
        {label}
        {required ? (
          <>
            {" "}
            <span className="text-sodium-300" aria-hidden>
              *
            </span>
            <span className="sr-only">(required)</span>
          </>
        ) : null}
      </label>
      <input
        id={id}
        name={name}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={hintId}
        className={`${inputClass} h-10`}
      />
      <p id={hintId} className="t-data-sm text-ink-500">
        {hint}
      </p>
    </div>
  );
}

function Cell({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-ink-050 px-5 py-5">
      <p className="t-label text-ink-500">{label}</p>
      <p className="tnum t-metric-lg mt-3 text-ink-900">{value}</p>
      <p className="t-data-sm mt-2 text-ink-600">{note}</p>
    </div>
  );
}

/**
 * Four states, four marks: present is Sodium, absent is an empty hairline cell,
 * a limit we disclosed is Proof, and something that actually went wrong at
 * runtime keeps the hatch. Absence is never a red X — an empty cell on a dense
 * grid is the most legible thing there is.
 *
 * `proof` and `hatch` used to be the same tone, and splitting them is the whole
 * point. "Simulated" is a limit this product chose and published; "Could not
 * run" is an accident. Rendering the first as a grey texture cost us trust in
 * the row it was qualifying — see src/components/CoverageNote.tsx for the study
 * — while the second is genuinely a fault and reads correctly as one.
 */
function Tag({
  tone,
  children,
}: {
  tone: "present" | "absent" | "proof" | "hatch";
  children: React.ReactNode;
}) {
  const style =
    tone === "present"
      ? "border-sodium-500 bg-sodium-tint text-sodium-300"
      : tone === "absent"
        ? "border-ink-300 text-ink-600"
        : tone === "proof"
          ? "border-proof-500 bg-proof-tint text-proof-300"
          : "hatch border-ink-300 text-ink-600";

  return (
    <span className={`t-label inline-flex items-center rounded-1 border px-1.5 py-0.5 ${style}`}>
      {children}
    </span>
  );
}

function pct(value: number | null): string {
  return value === null ? "—" : fmtPct(value);
}

/**
 * "2026-07-26T14:22:31.000Z" -> "26 JUL 14:22 UTC".
 *
 * Sliced, never parsed: `new Date()` in a render path produces a different
 * string on the server than in the browser, and this string is rendered in
 * both. The value already arrived as a UTC ISO timestamp from the API.
 */
const MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function utcStamp(iso: string): string {
  const month = MONTHS[Number(iso.slice(5, 7)) - 1];
  const day = iso.slice(8, 10);
  const time = iso.slice(11, 16);
  if (!month || day.length !== 2 || time.length !== 5) return iso;
  return `${day} ${month} ${time} UTC`;
}

/**
 * Preview only. The server derives the prompts it actually ran and returns
 * them, so this never becomes the authority on what was asked — it just lets
 * the panel assemble itself while someone is still typing.
 */
function fill(pattern: string, values: { brand: string; category: string }): string {
  return pattern.replaceAll("{brand}", values.brand).replaceAll("{category}", values.category);
}

/** Mirrors brandFromDomain in the grader; the server's guess is the one used. */
function brandFromDomain(domain: string): string {
  const host = domain.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "");
  const label = host.split("/")[0].split(".")[0] ?? "";
  const words = label.split(/[-_]+/).filter(Boolean);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
