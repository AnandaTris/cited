import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import {
  ButtonLink,
  Keyline,
  Table,
  TableScroll,
  TBody,
  TD,
  TH,
  THead,
  ThemeToggle,
  TR,
} from "@/components/ui";
import {
  MAX_PUBLIC_PROMPTS,
  PUBLIC_PROMPT_TEMPLATES,
  PUBLIC_SCAN_RUNS_PER_HOUR,
  plannedPublicCoverage,
  publicScanIsMeasured,
} from "@/lib/scan/public-grader";
import { ASSISTANTS } from "@/lib/types";

import ScanConsole from "./_components/ScanConsole";

/**
 * The free public grader.
 *
 * Everything above the fold is a Server Component; only the console is a
 * Client Component, because only the console has a form and a clock.
 *
 * `connection()` before reading the environment: whether this deployment can
 * query an assistant decides whether a stranger is about to be shown a
 * measurement or a simulation, and that answer must come from the running
 * server, never from whatever was true at build time.
 *
 * Art direction is DESIGN.md: hairline rules instead of cards, one warm accent
 * on the single CTA per viewport, no gradient, no glow, no icon row, and the
 * coverage table set as a specification sheet rather than three feature tiles.
 */

export const metadata: Metadata = {
  title: "Free AI visibility scan — Cited",
  description:
    "Type a domain and see what an AI assistant actually says when a buyer asks about your category. Five buyer-intent prompts, the answers they returned, and who got named instead of you. No account, nothing stored.",
  openGraph: {
    type: "website",
    url: "/scan",
    siteName: "Cited",
    title: "Free AI visibility scan — Cited",
    description:
      "Five buyer-intent prompts, run against a real assistant, scored with a published formula. No account, nothing stored.",
  },
};

/**
 * Read a domain handed over from the landing page's hero field.
 *
 * Sanitising rather than validating: the field is a convenience, so a value that
 * does not look like a hostname is dropped silently and the form opens empty
 * rather than opening with an error the visitor did not cause. The real
 * validation lives in the scan action, which is the only place it can be
 * trusted.
 *
 * The allowlist is deliberately tight — letters, digits, dots and hyphens — so
 * nothing from the query string can reach the input as markup or a scheme.
 * Nothing is stored either way.
 */
function readDomain(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;

  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");

  if (cleaned.length === 0 || cleaned.length > 253) return undefined;
  if (!/^[a-z0-9.-]+$/.test(cleaned)) return undefined;
  if (!cleaned.includes(".")) return undefined;

  return cleaned;
}

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();

  const initialDomain = readDomain((await searchParams).domain);
  const measured = publicScanIsMeasured();
  const coverage = plannedPublicCoverage();
  const queried = new Set(coverage.assistants.map((assistant) => assistant.id));

  return (
    /* The grader is the front door for a prospect, so it prints on the same
       ground as the marketing page — which is now the reader's choice rather
       than this route's. The console itself stays an instrument on either
       ground: it is the one thing here the machine produced. */
    <main className="flex-1">
      <nav aria-label="Primary" className="border-b border-ink-250">
        <div className="mx-auto flex min-h-topbar w-full max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-2 sm:px-8">
          <Link
            href="/"
            className="press inline-flex items-baseline gap-1.5 text-ink-900 hover:text-ink-max"
          >
            <span className="t-d4">Cited</span>
            <span aria-hidden className="block size-[3px] bg-sodium-300" />
          </Link>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/dashboard" className="press t-ui text-ink-600 hover:text-ink-900">
              Dashboard
            </Link>
            <Link href="/#score" className="press t-ui text-ink-600 hover:text-ink-900">
              The formula
            </Link>
            <Link href="/login" className="press t-ui text-ink-600 hover:text-ink-900">
              Sign in
            </Link>
            <ButtonLink href="/signup" variant="secondary" size="sm">
              Start a trial
            </ButtonLink>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="border-b border-ink-250">
        <div className="mx-auto w-full max-w-page px-5 py-16 sm:px-8 lg:py-20">
          <p className="t-label text-ink-500">Free scan · no account</p>
          <h1 className="t-d1 mt-5 max-w-[18ch] text-ink-900">
            Ask the assistant about your category. See who it names.
          </h1>
          <p className="prose mt-6 text-ink-700">
            Five buyer-intent questions, asked once each, scored with the same published
            formula the paid product uses. You get the answers, the ranks, the brands
            named instead of you, and the pages the assistant cited.
          </p>

          <p className="t-micro mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ink-600">
            <span className="tnum text-ink-800">{MAX_PUBLIC_PROMPTS} prompts</span>
            <span aria-hidden className="text-ink-400">·</span>
            <span className="tnum text-ink-800">
              {coverage.assistants.length} of {ASSISTANTS.length} surfaces
            </span>
            <span aria-hidden className="text-ink-400">·</span>
            <span className="tnum text-ink-800">
              {PUBLIC_SCAN_RUNS_PER_HOUR} runs an hour
            </span>
            <span aria-hidden className="text-ink-400">·</span>
            <span className={measured ? "text-ink-800" : "text-ink-600"}>
              {measured ? "Live query" : "No assistant key — every number will be modelled"}
            </span>
          </p>
        </div>
      </section>

      <section className="border-b border-ink-250 py-12 sm:py-16">
        <ScanConsole
          measured={measured}
          coverage={coverage}
          templates={PUBLIC_PROMPT_TEMPLATES}
          maxPrompts={MAX_PUBLIC_PROMPTS}
          runsPerHour={PUBLIC_SCAN_RUNS_PER_HOUR}
          initialDomain={initialDomain}
        />
      </section>

      {/* Method */}
      <section id="method" className="scroll-mt-8 border-b border-ink-250">
        <div className="mx-auto w-full max-w-page px-5 py-16 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <h2 className="t-d2 text-ink-900">What this is, exactly</h2>
            <p className="t-prose-sm max-w-[48ch] text-ink-600">
              A free tool that overstates its coverage is worse than no tool. Here is the
              whole method, including the parts that make it look smaller than it is.
            </p>
          </div>

          <div className="mt-10 grid gap-x-8 gap-y-8 border-t border-ink-250 pt-8 lg:grid-cols-3">
            <Note index="01" title="The prompts are templates">
              Your category is slotted into {MAX_PUBLIC_PROMPTS} fixed patterns, printed
              in full below and in{" "}
              <code className="t-data-sm text-ink-800">
                src/lib/scan/public-grader.ts
              </code>
              . Nothing was researched about your brand, and this is not a list of the
              questions your buyers actually ask — it is a list of the shapes those
              questions take.
            </Note>
            <Note index="02" title="One assistant pass">
              {coverage.label} A one-assistant scan reported as a one-assistant scan is
              honest; the same scan reported as six would not be.
            </Note>
            <Note index="03" title="Nothing is stored">
              No account, no cookie, no saved domain, no email capture. The only thing
              written anywhere is a rate-limit counter keyed by a salted hash of your IP
              address, which is what keeps {PUBLIC_SCAN_RUNS_PER_HOUR} free runs an hour
              free.
            </Note>
          </div>

          {/* Templates, verbatim */}
          <h3 className="t-d3 mt-16 text-ink-900">The {MAX_PUBLIC_PROMPTS} templates</h3>
          <ol className="mt-6 border-t border-ink-250">
            {PUBLIC_PROMPT_TEMPLATES.map((template, index) => (
              <li
                key={template.id}
                className="grid gap-x-6 gap-y-2 border-b border-ink-250 py-4 sm:grid-cols-[3rem_minmax(0,1.1fr)_minmax(0,1fr)_6rem]"
              >
                <span className="tnum t-label text-ink-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="t-data text-ink-900">{template.pattern}</p>
                <p className="t-prose-sm text-ink-600">{template.why}</p>
                <span className="t-label text-ink-500 sm:text-right">
                  {template.intent}
                </span>
              </li>
            ))}
          </ol>

          {/* Coverage, per surface — a specification table, not a feature row */}
          <h3 className="t-d3 mt-16 text-ink-900">Which surfaces this scan reaches</h3>
          <p className="prose mt-3 text-ink-700">
            The weights are our assumptions about share of answer volume and they drive
            the score. A surface Cited cannot query is reported as not queried, never
            inferred and filed as if it had been.
          </p>

          <TableScroll className="mt-6">
            <Table
              zebra
              className="min-w-[560px]"
              caption="Assistant surfaces, their assumed share of answer volume, and whether this scan reaches them."
            >
              <THead>
                <TR height="tight">
                  <TH>Surface</TH>
                  <TH numeric>Weight</TH>
                  <TH>In this scan</TH>
                </TR>
              </THead>
              <TBody>
                {ASSISTANTS.map((assistant) => {
                  const covered = queried.has(assistant.id);
                  return (
                    <TR key={assistant.id} height="loose">
                      <TD>
                        <span className="flex items-center gap-2.5">
                          <Keyline assistant={assistant.id} />
                          <span className="t-data text-ink-900">{assistant.label}</span>
                        </span>
                      </TD>
                      <TD numeric className="t-metric-sm">
                        {Math.round(assistant.weight * 100)}%
                      </TD>
                      <TD>
                        {covered ? (
                          <span className="t-label text-ink-800">
                            {measured ? "Queried" : "Modelled, not queried"}
                          </span>
                        ) : (
                          /* "Not queried" is the disclosed limit this whole
                             table exists to publish, so it is set in Proof and
                             meant to be read. It used to be grey text behind a
                             grey hatch, which made the differentiator the
                             faintest thing in the row — and worse than faint:
                             the texture costs trust in the very number it
                             qualifies (study cited in
                             src/components/CoverageNote.tsx). The hatch now
                             marks runtime failures only. */
                          <span className="t-label inline-block rounded-0 border border-proof-500 bg-proof-tint px-1.5 py-0.5 text-proof-300">
                            Not queried
                          </span>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </TableScroll>

          <div className="mt-14 rounded-0 border border-ink-250 bg-ink-050 px-5 py-6 sm:px-6">
            <h3 className="t-d3 text-ink-900">What a single run cannot tell you</h3>
            <ul className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-3">
              <Caveat>
                Assistants are non-deterministic. Two identical prompts routinely return
                different brand lists, so one run is a sample, not a rank.
              </Caveat>
              <Caveat>
                {MAX_PUBLIC_PROMPTS} prompts is a probe. Your buyers ask hundreds of
                questions, and the ones you are losing are rarely the obvious ones.
              </Caveat>
              <Caveat>
                A number with no history has no direction. What is actionable is the day
                a placement disappears, which needs a schedule.
              </Caveat>
            </ul>
            <ButtonLink href="/signup" variant="primary" size="md" className="mt-8">
              Track this weekly
            </ButtonLink>
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-page px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-4">
          <Link
            href="/"
            className="press inline-flex items-baseline gap-1.5 text-ink-700 hover:text-ink-900"
          >
            <span className="t-d4">Cited</span>
            <span aria-hidden className="block size-[3px] bg-sodium-300" />
          </Link>
          <p className="t-data-sm max-w-[62ch] text-ink-600">
            The same scan is available as{" "}
            <code className="text-ink-800">POST /api/scan</code> with{" "}
            <code className="text-ink-800">{`{ domain, brand, category }`}</code>. Every
            response carries a <code className="text-ink-800">data_source</code> object
            with <code className="text-ink-800">measured: true | false</code>.
          </p>
        </div>
      </footer>
    </main>
  );
}

function Note({
  index,
  title,
  children,
}: {
  index: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="t-label tnum text-ink-500">{index}</p>
      <h3 className="t-d4 mt-3 text-ink-900">{title}</h3>
      <p className="t-prose-sm mt-3 text-ink-600">{children}</p>
    </div>
  );
}

function Caveat({ children }: { children: React.ReactNode }) {
  return (
    <li className="border-t border-ink-300 pt-3">
      <span className="t-prose-sm text-ink-600">{children}</span>
    </li>
  );
}
