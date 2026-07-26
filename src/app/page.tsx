import Link from "next/link";

import AnswerInstrument from "@/components/landing/AnswerInstrument";
import ChannelWipe from "@/components/landing/ChannelWipe";
import CommandPalette from "@/components/landing/CommandPalette";
import DriftReferee from "@/components/landing/DriftReferee";
import LandingStyles from "@/components/landing/LandingStyles";
import PricingSpec from "@/components/landing/PricingSpec";
import RecordTape from "@/components/landing/RecordTape";
import UtcClock from "@/components/landing/UtcClock";
import {
  Annotation,
  ButtonLink,
  Container,
  Display,
  Eyebrow,
  Keyline,
  Prose,
  Rule,
  Section,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  cx,
} from "@/components/ui";
import { coverageOf, coverageWarning, unmeasuredReason } from "@/lib/coverage";
import {
  MAX_PUBLIC_PROMPTS,
  PUBLIC_PROMPT_TEMPLATES,
  PUBLIC_SCAN_RUNS_PER_HOUR,
} from "@/lib/scan/public-grader";
import { ASSISTANTS, type AnswerResult } from "@/lib/types";

/**
 * The landing page — DESIGN.md §2.8, sections 00 through 09.
 *
 * Everything here is a Server Component except four artifacts that genuinely
 * need the client: the answer instrument, the channel wipe, the command
 * palette and the clock. Nothing else ships JavaScript.
 *
 * The structure is the argument, in order: what a buyer sees (01), what we can
 * cite (02), the loss your analytics cannot show you (03), what we measure and
 * what we have not built (04), why a moving line needs a referee (05), what an
 * agency bills against (06), the method with its caveats intact (07), and the
 * price (08).
 *
 * Two rules govern every claim on this page:
 *
 *   1. Modelled data is never presented as a measurement. The hero instrument
 *      is labelled MODELLED in its header, the channel wipe and the drift chart
 *      are labelled ILLUSTRATION, and none of them is attached to a real
 *      company's name.
 *   2. Coverage is stated, never implied. `LIVE_COVERAGE` below is derived from
 *      `queryable` in src/lib/types.ts, so if the scanner ever reaches a second
 *      surface this page starts saying so on the next build, and if it never
 *      does, this page can never quietly claim six.
 */

/**
 * What a live scan on this build actually covers. Derived from `queryable` —
 * never from `mode`, which describes the market's API posture rather than this
 * scanner's reach — and routed through the same `coverageOf` the dashboard and
 * /api/v1 use, so the sentence on the marketing page is the sentence in the
 * product.
 */
const LIVE_COVERAGE = coverageOf(
  ASSISTANTS.filter((assistant) => assistant.queryable).map<AnswerResult>((assistant) => ({
    promptId: "",
    assistant: assistant.id,
    rank: null,
    sentiment: "neutral",
    cited: false,
    namedBrands: [],
    sources: [],
    excerpt: "",
  })),
);

const COVERAGE_SENTENCE = coverageWarning(LIVE_COVERAGE);

interface SpecRow {
  measure: string;
  method: string;
  cadence: string;
  shipped: string;
  live: boolean;
}

const SPEC: readonly SpecRow[] = [
  {
    measure: "Answer presence",
    method: "Prompt runs against a disclosed set",
    cadence: "Weekly, by cron",
    shipped: "Rate, with the run count beside it",
    live: true,
  },
  {
    measure: "Answer position",
    method: "First-mention rank among the brands named",
    cadence: "Weekly",
    shipped: "Ordinal, plus the three-state tape",
    live: true,
  },
  {
    measure: "Sentiment",
    method: "Read from the answer text, three states",
    cadence: "Weekly",
    shipped: "A 2px tick, never a badge",
    live: true,
  },
  {
    measure: "Cited sources",
    method: "The domains the answer actually linked",
    cadence: "Weekly",
    shipped: "Ranked domain list",
    live: true,
  },
  {
    measure: "Visibility score",
    method: "The published formula over the four rows above",
    cadence: "Weekly",
    shipped: "A score scaled to whatever answered",
    live: true,
  },
  {
    measure: "Crawler hits",
    method: "Server log or edge worker",
    cadence: "Real time",
    shipped: "Hit stream",
    live: false,
  },
  {
    measure: "No-referrer sessions",
    method: "Session reconstruction",
    cadence: "Real time",
    shipped: "Channel decomposition",
    live: false,
  },
  {
    measure: "Drift",
    method: "A fixed control prompt set, re-run daily",
    cadence: "Daily",
    shipped: "A dated annotation on the chart",
    live: false,
  },
];

const WORKLIST = [
  "Answers the question inside an H2",
  "Names the alternatives explicitly",
  "Carries product and FAQ schema",
  "Updated in the last 90 days",
  "Direct answer in the first 40 words",
] as const;

/** Which of the five criteria each page satisfies. Illustration, per §06. */
const WORKLIST_CITED = [true, true, true, true, true] as const;
const WORKLIST_YOURS = [false, false, true, false, false] as const;

const CSV = `prompt,rank,cited,source_domain
p1,1,true,ledgerline.example
p2,,false,review-site.example
p3,3,false,forum.example
p4,,false,review-site.example
p5,2,false,forum.example
p6,1,true,ledgerline.example`;

const REFUSALS = [
  {
    head: "A rank",
    body: "There is no ranking position in an assistant answer, so we do not print one. You get a visibility rate, the number of runs behind it, and the interval.",
  },
  {
    head: "A surface we did not query",
    body: "Five of the six weighted surfaces have no answer API this build can reach. No row is written for them, no number is estimated for them, and the score is scaled to what actually answered.",
  },
  {
    head: "A modelled number without its label",
    body: "Every scan row carries a source of live or modelled, and the API returns a data_source object with measured true or false. The label travels with the number, not with the page.",
  },
  {
    head: "A finding without its provenance",
    body: "Where the evidence is one study with no replication, it says so on the page, in the same size type as the finding.",
  },
] as const;

function Mark({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="relative inline-flex items-center">
      <span
        aria-hidden
        className={cx("block h-1.5 w-1.5 rounded-0", on ? "bg-sodium-300" : "border border-ink-400")}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export default function Home() {
  return (
    <>
      <LandingStyles />

      {/* 00 — Nav. 44px, hairline bottom, no shadow, no blur. */}
      <header className="sticky top-0 z-40 border-b border-ink-250 bg-ink-000">
        <Container className="flex h-topbar items-center justify-between gap-6">
          <Link href="/" className="press flex items-baseline gap-[3px]">
            <span className="t-d4 text-ink-900">Cited</span>
            <span
              aria-hidden
              className="mb-[0.3em] block h-[3px] w-[3px] shrink-0 bg-sodium-300"
            />
            <span className="sr-only">home</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
            <a
              href="#measure"
              className="press hidden t-ui text-ink-600 hover:text-ink-900 sm:inline"
            >
              What we measure
            </a>
            <a
              href="#method"
              className="press hidden t-ui text-ink-600 hover:text-ink-900 sm:inline"
            >
              Method
            </a>
            <a href="#pricing" className="press t-ui text-ink-600 hover:text-ink-900">
              Pricing
            </a>
            <Link
              href="/login"
              className="press hidden t-ui text-ink-600 hover:text-ink-900 md:inline"
            >
              Sign in
            </Link>
            <ButtonLink
              href="/scan"
              size="sm"
              variant="secondary"
              className="border-sodium-500 text-sodium-300 hover:border-sodium-300 hover:text-sodium-200"
            >
              Run a free check
            </ButtonLink>
            <CommandPalette />
          </nav>
        </Container>
      </header>

      <main className="flex-1">
        {/* 01 — The Answer Instrument. This is the page; the rest is support. */}
        <Container>
          <Section
            id="instrument"
            index="01"
            name="Answer instrument"
            meta={<UtcClock />}
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-gutter xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
              <div>
                <Eyebrow className="text-ink-600">AI search visibility · every number carries its source</Eyebrow>

                <Display level={1} as="h1" className="mt-5">
                  When a buyer asks an AI which tool to use, does it say your name?
                </Display>

                <Prose className="mt-6">
                  Cited asks an assistant the questions your buyers ask, records which brands it
                  names and in what order, and publishes the run count behind every figure. Not
                  being named is recorded as not being named, never as a zero.
                </Prose>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <ButtonLink href="/scan" variant="primary">
                    Run a free check
                  </ButtonLink>
                  <ButtonLink href="/dashboard" variant="secondary">
                    Open the demo dashboard
                  </ButtonLink>
                </div>

                <p className="mt-4 t-micro text-ink-600">
                  Free · no account · nothing stored · {MAX_PUBLIC_PROMPTS} prompts ·{" "}
                  {PUBLIC_SCAN_RUNS_PER_HOUR} runs an hour
                </p>

                <p className="mt-6 border-t border-ink-250 pt-4 t-data-sm text-ink-600">
                  The panel opposite is a replay of the demo workspace, and it is labelled
                  modelled because it is. What a live scan reaches:{" "}
                  <span className="text-ink-800">{LIVE_COVERAGE.label}</span>.
                </p>
              </div>

              <div>
                <AnswerInstrument />
                <p className="mt-3 t-data-sm text-ink-600">
                  Six tracked prompts, one demo brand. On prompt 01 it is named first. On prompt
                  02, a question the same buyer asks the same week, it is not named at all. That
                  gap is the product.
                </p>
              </div>
            </div>
          </Section>
        </Container>

        {/* 02 — The Record. The only ambient motion on the page. */}
        <RecordTape />

        {/* 03 — Attribution, as a before and after. */}
        <Container>
          <Section
            id="attribution"
            index="03"
            name="Attribution"
            meta="30d"
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <Display level={2} className="max-w-[22ch]">
              Most of your AI traffic is filed as &ldquo;Direct.&rdquo;
            </Display>

            <div className="mt-10">
              <ChannelWipe />
            </div>

            <Prose className="mt-10">
              One analysis of 446,000 visits found that 70.6% of AI-driven traffic arrives with no
              referrer and lands in the Direct bucket, where it is indistinguishable from someone
              typing your URL.{" "}
              <span className="t-prose-sm text-ink-600">
                UNVERIFIED: single source, no published methodology, directionally corroborated by
                the channel gaps in GA4 itself. We publish the caveat because laundering it would
                make the number more persuasive and less true.
              </span>
            </Prose>

            <Prose className="mt-5">
              An assistant that names three tools and never names you produces no click, no
              session, and no line in any report you own. The loss is invisible by construction,
              which is why it has to be measured on the supply side, one prompt at a time.
            </Prose>
          </Section>
        </Container>

        <Rule />

        {/* 04 — The specification table. No icons, no three-across row. */}
        <Container>
          <Section
            id="measure"
            index="04"
            name="Specification"
            meta={`${SPEC.filter((row) => row.live).length}/${SPEC.length} shipped`}
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <Display level={2} className="max-w-[24ch]">
              What we measure, and what we have not built.
            </Display>

            <TableScroll className="relative mt-10 border border-ink-250">
              <Table caption="Every measurement Cited defines, its method, and whether it ships today">
                <THead>
                  <tr>
                    <TH className="min-w-[12rem]">Measure</TH>
                    <TH className="min-w-[18rem]">Method</TH>
                    <TH className="min-w-[9rem]">Cadence</TH>
                    <TH className="min-w-[16rem]">Shipped as</TH>
                    <TH className="min-w-[9rem]">Status</TH>
                  </tr>
                </THead>
                <TBody>
                  {SPEC.map((row) => (
                    <TR key={row.measure} height="loose" className={cx(!row.live && "hatch")}>
                      <TH scope="row" className="text-left align-middle text-ink-800">
                        {row.measure}
                      </TH>
                      <TD>{row.method}</TD>
                      <TD className="text-ink-600">{row.cadence}</TD>
                      <TD className="text-ink-600">{row.shipped}</TD>
                      <TD>
                        <span className="flex items-center gap-2">
                          <Mark on={row.live} label={row.live ? "shipped" : "not shipped"} />
                          <span className="t-label text-ink-600">
                            {row.live ? "Shipped" : "Not shipped"}
                          </span>
                        </span>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableScroll>

            <p className="mt-3 t-data-sm text-ink-600">
              The hatched rows are not shipped. They are on the roadmap and they are the reason
              Signal costs more than Track, so printing them without the hatch would be a sale
              made on something you cannot use today.
            </p>

            {/* Surfaces. The coverage claim, stated per surface. */}
            <h3 id="surfaces" className="mt-16 scroll-mt-topbar t-d3 text-ink-900">
              Which surfaces a live scan reaches
            </h3>
            <Prose size="sm" className="mt-3 max-w-[68ch]">
              The weights are our assumptions about share of answer volume and they drive the
              score. A surface Cited cannot query is reported as not queried, never inferred and
              filed as though it had been.
            </Prose>

            <TableScroll className="relative mt-6 border border-ink-250">
              <Table caption="The six weighted assistant surfaces and whether this build can query them">
                <THead>
                  <tr>
                    <TH className="min-w-[14rem]">Surface</TH>
                    <TH numeric className="min-w-[7rem]">
                      Weight
                    </TH>
                    <TH className="min-w-[10rem]">Queried</TH>
                    <TH className="min-w-[26rem]">Why</TH>
                  </tr>
                </THead>
                <TBody>
                  {ASSISTANTS.map((assistant) => (
                    <TR key={assistant.id} height="loose">
                      <TH scope="row" className="text-left align-middle text-ink-800">
                        <span className="flex items-center gap-2.5">
                          <Keyline assistant={assistant.id} />
                          {assistant.label}
                        </span>
                      </TH>
                      <TD numeric>{(assistant.weight * 100).toFixed(0)}%</TD>
                      <TD>
                        <span className="flex items-center gap-2">
                          <Mark
                            on={assistant.queryable}
                            label={assistant.queryable ? "queried" : "not queried"}
                          />
                          <span className="t-label text-ink-600">
                            {assistant.queryable ? "Live" : "Not queried"}
                          </span>
                        </span>
                      </TD>
                      <TD className="text-ink-600">
                        {assistant.queryable
                          ? "Queried through the Anthropic SDK on every scheduled scan."
                          : unmeasuredReason(assistant)}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableScroll>

            {/* The most persuasive forty words on the site get the biggest type. */}
            <div className="mt-16 border-t border-ink-250 pt-8">
              <h3 className="t-d3 text-ink-900">What we do not measure: a rank.</h3>
              <Prose className="mt-4">
                There is no ranking position in an AI answer. We publish a visibility rate, the
                number of runs behind it, and the interval around it. The prompt set is disclosed,
                the formula is published, and you can reproduce the number in a spreadsheet from
                the raw answers we show you.
              </Prose>
            </div>
          </Section>
        </Container>

        <Rule />

        {/* 05 — The drift referee. One artifact, three scroll states. */}
        <Container>
          <Section
            id="drift"
            index="05"
            name="Drift referee"
            meta="24 runs"
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <Display level={2} className="max-w-[26ch]">
              When the line moves, somebody has to say whether it was you.
            </Display>
            <Prose className="mt-6">
              Assistants change their retrieval sets without telling anyone. A visibility chart
              with no interval and no annotation quietly bills that change to your team.
            </Prose>

            <div className="mt-12">
              <DriftReferee />
            </div>
          </Section>
        </Container>

        <Rule />

        {/* 06 — The worklist. An agency bills against this, not a dashboard. */}
        <Container>
          <Section
            id="worklist"
            index="06"
            name="Worklist"
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <Display level={2} className="max-w-[26ch]">
              An agency can bill against a worklist. It cannot bill against a dashboard.
            </Display>

            <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] lg:gap-gutter">
              <div>
                <TableScroll className="relative border border-ink-250">
                  <Table caption="The page an assistant cited, compared with the client's equivalent page">
                    <THead>
                      <tr>
                        <TH className="min-w-[18rem]">Criterion</TH>
                        <TH className="min-w-[9rem]">Cited page</TH>
                        <TH className="min-w-[9rem]">Your page</TH>
                      </tr>
                    </THead>
                    <TBody>
                      {WORKLIST.map((criterion, i) => (
                        <TR key={criterion} height="base">
                          <TH scope="row" className="text-left align-middle text-ink-700">
                            {criterion}
                          </TH>
                          <TD>
                            <Mark
                              on={WORKLIST_CITED[i]}
                              label={WORKLIST_CITED[i] ? "present" : "absent"}
                            />
                          </TD>
                          <TD>
                            <Mark
                              on={WORKLIST_YOURS[i]}
                              label={WORKLIST_YOURS[i] ? "present" : "absent"}
                            />
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </TableScroll>
                <p className="mt-3 t-data-sm text-ink-600">
                  Illustration. The ranked list of domains an assistant actually cited ships
                  today, and so does the export beside this. The page-level comparison is drawn
                  from that list by hand; it is not automated yet.
                </p>
              </div>

              <div>
                <p className="t-label text-ink-600">Export</p>
                <pre className="mt-3 overflow-x-auto t-data-sm text-ink-600">{CSV}</pre>
                <Annotation className="mt-6">
                  A rank tells a client they lost. A row saying which page the model read instead,
                  and what that page does that yours does not, is something an account manager can
                  put on an invoice.
                </Annotation>
              </div>
            </div>
          </Section>
        </Container>

        <Rule />

        {/* 07 — Method and honesty. A single narrow measure, so it reads signed. */}
        <Container>
          <Section
            id="method"
            index="07"
            name="Method"
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <div className="lg:pl-24">
              <Display level={2} className="max-w-[24ch]">
                The method, including the parts that make us look smaller.
              </Display>

              <Prose className="mt-8">
                Every competitor in this category ships a proprietary score, so when the line moves
                you cannot tell whether your visibility changed or their model did. Ours is
                arithmetic. Being absent from an answer adds nothing to the numerator and still
                counts in the denominator, which is exactly what makes the score fall when you lose
                a placement.
              </Prose>

              <div id="score" className="mt-8 scroll-mt-topbar border border-ink-250 bg-ink-050">
                <p className="border-b border-ink-250 px-5 py-3 t-label text-ink-600">
                  Visibility score · published in full
                </p>
                <pre className="overflow-x-auto px-5 py-6 t-data text-ink-800">
                  {`score = 100 × Σ(assistantWeight × positionWeight × sentimentMultiplier)
              ────────────────────────────────────────────────────────
                             Σ(assistantWeight)

positionWeight      = 1 / (1 + 0.45 × (rank − 1))
                      absent from the answer ⇒ 0

sentimentMultiplier = positive 1.00
                      neutral  0.85
                      negative 0.40`}
                </pre>
                <p className="border-t border-ink-250 px-5 py-4 t-data-sm text-ink-600">
                  Worked example. Named second, positively, on a surface weighted 0.42:
                  <br />
                  <span className="tnum text-ink-800">
                    0.42 × (1 / 1.45) × 1.00 = 0.290 of a possible 0.420.
                  </span>
                </p>
              </div>

              <h3 className="mt-14 t-d3 text-ink-900">The denominator</h3>
              <Prose className="mt-4">{COVERAGE_SENTENCE ?? LIVE_COVERAGE.label}</Prose>
              <Prose size="sm" className="mt-4 max-w-[68ch]">
                Both sums run only over the answers actually collected, so a one-surface scan
                yields a one-surface score. That is correct arithmetic and a presentation hazard,
                which is why every score in this product is rendered next to the list of surfaces
                behind it.
              </Prose>

              <h3 className="mt-14 t-d3 text-ink-900">The disclosed prompt set</h3>
              <Prose size="sm" className="mt-4 max-w-[68ch]">
                These are the {MAX_PUBLIC_PROMPTS} templates the free grader runs, printed before
                you run them and printed again in the source. Your category is slotted into fixed
                shapes; nothing is researched about your brand, and three of the five are questions
                your name never appears in.
              </Prose>
              <ol className="mt-6 border-t border-ink-250">
                {PUBLIC_PROMPT_TEMPLATES.map((template, i) => (
                  <li
                    key={template.id}
                    className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-ink-250 py-3"
                  >
                    <span className="tnum t-micro text-ink-500">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="t-data text-ink-800">{template.pattern}</span>
                    <span className="t-label text-ink-600">{template.intent}</span>
                  </li>
                ))}
              </ol>

              <h3 className="mt-14 t-d3 text-ink-900">What Cited will not claim</h3>
              <ol className="mt-6 border-t border-ink-250">
                {REFUSALS.map((refusal) => (
                  <li key={refusal.head} className="border-b border-ink-250 py-5">
                    <p className="t-label text-ink-600">{refusal.head}</p>
                    <Prose className="mt-2">{refusal.body}</Prose>
                  </li>
                ))}
              </ol>

              <Prose size="sm" className="mt-8 max-w-[68ch]">
                Evidence used on this page: SparkToro, n=2,961 prompts, 600 volunteers, published
                methodology, for the consistency finding. TapClicks, n=446,000 visits, single
                source, unreplicated, for the no-referrer share. Where we could not find a first
                party source we say so rather than rounding the caveat off.
              </Prose>
            </div>
          </Section>
        </Container>

        <Rule />

        {/* 08 — Pricing as a spec sheet. */}
        <Container>
          <Section
            id="pricing"
            index="08"
            name="Pricing"
            meta="USD"
            className="lp-section"
            bodyClassName="py-20 md:py-32"
          >
            <Display level={2} className="max-w-[26ch]">
              Prompt tracking is priced near cost. Attribution and drift are what you pay for.
            </Display>
            <Prose className="mt-6">
              Forty products track prompts and several suites give it away, so charging for it
              would be charging for the commodity. The two rows at the top of this table are the
              ones nobody else ships.
            </Prose>

            <div className="mt-10">
              <PricingSpec
                freePrompts={MAX_PUBLIC_PROMPTS}
                freeRunsPerHour={PUBLIC_SCAN_RUNS_PER_HOUR}
                queriedSurfaces={LIVE_COVERAGE.assistants.length}
              />
            </div>

            <p className="mt-6 max-w-[76ch] t-data-sm text-ink-600">
              Status, so the table is not read as a promise: live scans currently query{" "}
              {LIVE_COVERAGE.label}. Attribution, the crawler hit stream and the public drift index
              are built into the plan and are not shipped yet.{" "}
              <a href="#measure" className="press text-ink-800 hover:text-sodium-300">
                The specification table
              </a>{" "}
              marks every one of them.
            </p>
          </Section>
        </Container>

        <Rule />

        {/* 09 — Footer. */}
        <footer className="bg-ink-050">
          <Container className="grid grid-cols-1 gap-8 py-12 md:grid-cols-3">
            <div>
              <p className="flex items-baseline gap-[3px]">
                <span className="t-d4 text-ink-900">Cited</span>
                <span aria-hidden className="mb-[0.3em] block h-[3px] w-[3px] bg-sodium-300" />
              </p>
              <UtcClock className="mt-3 block t-micro text-ink-500" />
              <p className="mt-4 max-w-[36ch] t-data-sm text-ink-600">
                A measuring instrument that publishes its own error bars.
              </p>
            </div>

            <nav aria-label="Footer" className="grid grid-cols-2 gap-8">
              <div>
                <p className="t-label text-ink-600">Product</p>
                <ul className="mt-3 flex flex-col gap-2">
                  <li>
                    <Link href="/scan" className="press t-ui text-ink-600 hover:text-ink-900">
                      Free check
                    </Link>
                  </li>
                  <li>
                    <Link href="/dashboard" className="press t-ui text-ink-600 hover:text-ink-900">
                      Demo dashboard
                    </Link>
                  </li>
                  <li>
                    <a href="#pricing" className="press t-ui text-ink-600 hover:text-ink-900">
                      Pricing
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="t-label text-ink-600">Method</p>
                <ul className="mt-3 flex flex-col gap-2">
                  <li>
                    <a href="#score" className="press t-ui text-ink-600 hover:text-ink-900">
                      The formula
                    </a>
                  </li>
                  <li>
                    <a href="#surfaces" className="press t-ui text-ink-600 hover:text-ink-900">
                      Coverage
                    </a>
                  </li>
                  <li>
                    <a href="#record" className="press t-ui text-ink-600 hover:text-ink-900">
                      The record
                    </a>
                  </li>
                </ul>
              </div>
            </nav>

            <div className="md:text-right">
              <p className="t-micro text-ink-600">
                Prompt sets disclosed · formula published · sources cited
              </p>
              <p className="mt-3 max-w-[44ch] t-data-sm text-ink-600 md:ml-auto">
                Without an assistant key the product runs on a deterministic modelled dataset and
                says so on every screen and in every API response. We would rather be checkable
                than impressive.
              </p>
            </div>
          </Container>
        </footer>
      </main>
    </>
  );
}
