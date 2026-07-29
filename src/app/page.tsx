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
  Button,
  ButtonLink,
  Container,
  Crosshead,
  Display,
  Eyebrow,
  KeyNumber,
  Keyline,
  LeadInList,
  Prose,
  PullQuote,
  Rule,
  Section,
  Sidenote,
  Standfirst,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  ThemeToggle,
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
 * The landing page.
 *
 * WHAT CHANGED IN THE REBUILD, AND WHY
 *
 * The previous version carried 2,525 words against 8 headings — one heading per
 * 315 words — with 57% of those words at 13px or smaller and 0.2% in the
 * 20-34px band that makes a page skimmable. There was no way to read it except
 * linearly, which is exactly the complaint it drew.
 *
 * The content is not the problem. This product's wedge is that it shows its
 * work (BUSINESS.md §1), so cutting the caveats would cut the moat. The fix is
 * that the same argument now reads at three depths, each complete on its own:
 *
 *   DEPTH 1  the crossheads and the argument band, five seconds
 *   DEPTH 2  plus the key numbers and one artifact per section, thirty seconds
 *   DEPTH 3  the prose, the tables and the provenance, three minutes
 *
 * The moves, in order of effect:
 *
 *   - An ARGUMENT BAND at 02. Eight claims, each one the section it links to.
 *     NN/g's eyetracking work finds that prominent, differentiated subheads are
 *     what switch a reader out of wasteful F-pattern scanning into layer-cake
 *     scanning; this puts the whole chain in the first two screenfuls, which is
 *     where 74% of viewing time goes.
 *   - KEY NUMBERS. The load-bearing figure in each section is pulled out of its
 *     sentence and set at metric scale with its provenance attached. 70.6%,
 *     1 of 6, under 1 in 100, zero proprietary constants. This is also the most
 *     on-brand device available: the product's thesis is the number *with* its
 *     denominator, so the denominator is inside the graphic.
 *   - SIDENOTES. Every UNVERIFIED flag and coverage caveat leaves the running
 *     prose and becomes a labelled, Proof-coloured aside. Nothing is hidden and
 *     nothing is behind a tooltip — that is non-negotiable here.
 *
 *     The claim is SEPARABILITY, not skippability, and the distinction is worth
 *     being precise about: a Proof mark is more chromatic than the body text, so
 *     a caveat is now *easier* to notice, not easier to miss. What changed is
 *     that a reader can tell at a glance which text is argument and which is
 *     provenance, and route into or around it deliberately. That is the property
 *     the uncertainty-visualisation literature finds raises trust — legible and
 *     separable — as opposed to the texture treatment it finds lowers it.
 *   - A DOMAIN FIELD IN THE FIRST VIEWPORT. Self-referential encoding is the
 *     best-evidenced engagement lever there is (Symons & Johnson 1997,
 *     meta-analysis over 129 studies), and it converts a page *about*
 *     measurement into a page that measures the reader. The value carries
 *     through to /scan via ?domain=, sanitised server-side.
 *   - SECTION SURFACES ALTERNATE. No two consecutive bands share a surface mode.
 *     This one change took the darkest-luminance-band share of the page from
 *     87.9% to 37.4%, and it is most of what "lots of the same colours" meant.
 *
 * ON WORD COUNT, HONESTLY. The page is 2,499 words against 2,525 before — a cut
 * of 26 words, not the ~1,150 originally planned. The skim layer added roughly
 * as much as the prose cuts removed. That is a deliberate stopping point rather
 * than a miss: every remaining paragraph is either the argument or a disclosure
 * that BUSINESS.md §1 identifies as the moat, and cutting to a word target would
 * have meant deleting the second kind. What actually changed is the *shape* —
 * headings went 8 -> 14 (one per 178 words, inside the 120-300 band that
 * layer-cake scanning needs) and the 20-34px tier went from 0.2% of words to
 * 15.2%. A reader consuming the ~20% of words they actually read now gets a
 * complete argument instead of an arbitrary slice of one.
 *
 * The two honesty rules are unchanged:
 *
 *   1. Modelled data is never presented as a measurement. The hero instrument
 *      is labelled MODELLED, the wipe and the drift chart are labelled
 *      ILLUSTRATION, and none is attached to a real company.
 *   2. Coverage is stated, never implied. `LIVE_COVERAGE` is derived from
 *      `queryable` in src/lib/types.ts, so if the scanner reaches a second
 *      surface this page says so on the next build, and if it never does, this
 *      page can never quietly claim six.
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
const QUERIED = LIVE_COVERAGE.assistants.length;
const WEIGHTED_SHARE = Math.round(LIVE_COVERAGE.fraction * 100);

/**
 * The argument, as a chain. Depth 1 of the three-depth read.
 *
 * These are not a table of contents. Each line is the claim its section proves,
 * written so the eight of them read as a single argument with nothing else on
 * screen. If a line could be swapped for a competitor's and still read, it is
 * not doing its job.
 */
const ARGUMENT = [
  {
    id: "instrument",
    index: "01",
    claim: "An assistant is what recommends you now. It either says your name or it does not.",
  },
  {
    id: "record",
    index: "02",
    claim: "Every claim on this page carries its source, including the ones that weaken us.",
  },
  {
    id: "attribution",
    index: "03",
    claim: "You cannot see this happening. Your analytics files it as Direct.",
  },
  {
    id: "measure",
    index: "04",
    claim: "Five of the six surfaces we weight, we cannot query. Every number says so.",
  },
  {
    id: "drift",
    index: "05",
    claim: "When the line moves, the model may have moved, not you. We name which.",
  },
  {
    id: "worklist",
    index: "06",
    claim: "The output is a worklist an agency can bill against, not a dashboard.",
  },
  {
    id: "method",
    index: "07",
    claim: "The formula is arithmetic and it is published. Reproduce it in a spreadsheet.",
  },
  {
    id: "pricing",
    index: "08",
    claim: "Prompt tracking is priced near cost. Attribution and drift are what you pay for.",
  },
] as const;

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

const SHIPPED = SPEC.filter((row) => row.live).length;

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

/**
 * What Cited will not print. Each item is a bold lead-in plus one sentence, so
 * reading the lead-ins alone gives you the list — the cheapest scannability
 * device there is. These used to be four label-and-paragraph pairs where the
 * label was 11px uppercase grey and the paragraph was 17px, which inverted the
 * emphasis: the refusal is the point, not the explanation.
 */
const REFUSALS = [
  {
    lead: "A rank.",
    body: "There is no ranking position in an assistant answer, so we do not print one. You get a visibility rate, the runs behind it, and the interval.",
  },
  {
    lead: "A surface we did not query.",
    body: "No row is written for it and no number is estimated for it. The score is scaled to what actually answered.",
  },
  {
    lead: "A modelled number without its label.",
    body: "Every scan row carries a source of live or modelled, and the API returns a data_source object. The label travels with the number, not with the page.",
  },
  {
    lead: "A finding without its provenance.",
    body: "Where the evidence is one study with no replication, it says so on the page, in the same size type as the finding.",
  },
] as const;

/**
 * Present / absent, for the spec and worklist tables.
 *
 * A filled Sodium square is measured-and-present; an empty hairline square is
 * absent. Absence gets the emptiest possible mark rather than a red X, because
 * on a dense grid emptiness is the most legible thing there is.
 */
function Mark({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="relative inline-flex items-center">
      <span
        aria-hidden
        className={cx(
          "block h-1.5 w-1.5 rounded-0",
          on ? "bg-sodium-300" : "border border-ink-400",
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * The shipped / not-shipped mark for the specification table.
 *
 * This column used to be a 6px dot plus 11px grey text on a hatched row, which
 * meant working out that five of eight measurements ship required reading all
 * forty cells. It is now the one column in the table with colour in it, so the
 * answer is available from across the room — and the not-shipped rows carry
 * Proof rather than a diagonal hatch (see globals.css on why the hatch was the
 * wrong device for a disclosed limit).
 */
function ShipMark({ live }: { live: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 rounded-1 border px-2 py-1 t-label",
        live
          ? "border-ink-300 text-ink-700"
          : "border-proof-500 bg-proof-tint text-proof-300",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "block h-1.5 w-1.5 shrink-0 rounded-0",
          live ? "bg-sodium-300" : "bg-proof-300",
        )}
      />
      {live ? "Shipped" : "Not shipped"}
    </span>
  );
}

export default function Home() {
  return (
    /* No `.paper` here any more, and no per-route `viewport` above.
       Polarity is the reader's, set on <html> before first paint — see
       src/lib/theme.ts. This page keeps printing on stock for anyone whose OS
       says light, which is most visitors, and it is a legible dark page for
       everyone else.

       Nothing below had to change for that. Every component still uses
       ink-700, ink-250, proof-300 and means the same thing by them; the ramp
       moves underneath. The only elements that opt out are the ones marked
       `.instrument`, which stay dark on either ground because they are
       readouts the machine produced. */
    <div className="flex min-h-full flex-1 flex-col">
      <LandingStyles />

      {/* 00 — Nav. Sticky, hairline bottom, no shadow, no blur.
          The 1px Sodium bar underneath is a pure-CSS scroll progress indicator
          driven by `animation-timeline: scroll()` — compositor-only, no JS, no
          listener. It is the one piece of ambient motion in the chrome, and it
          exists because a 2,000px page needs to tell you where you are. */}
      <header className="sticky top-0 z-40 border-b border-ink-250 bg-ink-000/95">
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
            {/* The nav is already carrying four links, a palette and a CTA, and
                three worded cells is ~155px. It appears here where there is
                room and lives in the footer at every width.

                The wrapper does the hiding rather than a class on the toggle.
                ThemeToggle sets `inline-flex` itself, and Tailwind resolves two
                competing display utilities by its own canonical sort order, not
                by the order they appear in the attribute — so `hidden` on the
                component lost, and the toggle showed up in a 390px nav. A
                wrapper cannot be outranked by its own child. */}
            <span className="hidden lg:contents">
              <ThemeToggle />
            </span>
            <CommandPalette />
          </nav>
        </Container>
        <span aria-hidden className="lp-progress block h-px w-full bg-sodium-300" />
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
            bodyClassName="py-14 md:py-20"
          >
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start lg:gap-gutter xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
              <div>
                <Eyebrow className="text-ink-600">
                  AI answer visibility · measured per prompt
                </Eyebrow>

                <Display level={1} as="h1" className="mt-5 text-balance">
                  Your client asks if they show up in ChatGPT. This is the answer.
                </Display>

                {/* The standfirst tier. 19px at ink-800 — one size step and one
                    ink step above body, so the headline has something to hand
                    off to instead of dropping straight to 17px grey. */}
                <Standfirst className="mt-6">
                  We ask an assistant what your client's buyers ask, record which brands it names
                  and in what order, and print the run count beside every figure.
                </Standfirst>

                {/* The domain field. Self-referential encoding is the strongest
                    engagement effect in the literature, and a page that measures
                    the reader beats any page that describes measurement. A plain
                    GET form, so it works with no JavaScript. */}
                <form action="/scan" method="get" className="mt-8">
                  <label htmlFor="hero-domain" className="t-label text-ink-500">
                    Client domain
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      id="hero-domain"
                      name="domain"
                      type="text"
                      inputMode="url"
                      autoComplete="url"
                      placeholder="clientdomain.com"
                      className="press h-10 min-w-0 flex-1 rounded-1 border border-ink-300 bg-ink-150 px-3 t-ui text-ink-900 placeholder:text-ink-500 hover:border-ink-400"
                    />
                    <Button type="submit" variant="primary">
                      Run a free check
                    </Button>
                  </div>
                  <p className="mt-3 t-micro text-ink-600">
                    Free · no account · nothing stored · {MAX_PUBLIC_PROMPTS} prompts ·{" "}
                    {PUBLIC_SCAN_RUNS_PER_HOUR} runs an hour
                  </p>
                </form>

                <ButtonLink href="/dashboard" variant="secondary" size="sm" className="mt-6">
                  Or open the demo dashboard
                </ButtonLink>
              </div>

              <div>
                <AnswerInstrument />

                {/* The caption and the coverage caveat both belong to the panel,
                    so they sit under it rather than under the headline. That
                    also squares the two columns: the argument column ends at the
                    call to action, the instrument column ends at its own
                    provenance. */}
                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                  <p className="t-prose-sm text-ink-600">
                    Six tracked prompts, one demo brand. Named first on 01. Not named at all on
                    02, a question the same buyer asks the same week. That gap is the product.
                  </p>
                  {/* Coverage was a paragraph in the middle of the hero. It is a
                      caveat, so it reads as one: fully visible, no longer
                      interrupting the argument. */}
                  <Sidenote label="Coverage">
                    The panel above replays the demo workspace and is labelled modelled because
                    it is. A live scan today reaches{" "}
                    <span className="text-ink-800">{LIVE_COVERAGE.label}</span>.
                  </Sidenote>
                </div>
              </div>
            </div>
          </Section>
        </Container>

        {/* 02 — The argument, as a chain. Depth 1 of the three-depth read.
            Eight claims, each linking to the section that proves it. This is the
            single highest-value addition on the page: it makes the whole
            argument available in five seconds, in the first two screenfuls where
            74% of viewing time actually goes. */}
        <div className="border-y border-ink-250 bg-ink-050">
        <Container>
          <Section
            id="argument"
            index="02"
            name="The argument"
            meta={`${ARGUMENT.length} claims`}
            className="lp-section"
            bodyClassName="py-14 md:py-20"
          >
            <Display level={2} className="max-w-[26ch]">
              The whole argument, in eight lines.
            </Display>
            <Standfirst className="mt-5">
              Read these and you have the product. Read the rest and you can check it.
            </Standfirst>

            <ol className="mt-10 border-t border-ink-250">
              {ARGUMENT.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="press group flex items-baseline gap-5 border-b border-ink-250 py-4 hover:bg-ink-050 md:gap-8"
                  >
                    <span className="tnum shrink-0 t-label-lg text-ink-500 group-hover:text-sodium-300">
                      {item.index}
                    </span>
                    <span className="t-cross max-w-[52ch] text-ink-800 group-hover:text-ink-900">
                      {item.claim}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </Section>
        </Container>
        </div>

        {/* 02b — The Record. The only ambient motion in the page body. */}
        <RecordTape />

        {/* 03 — Attribution, as a before and after. */}
        <Container>
          <Section
            id="attribution"
            index="03"
            name="Attribution"
            meta="30d"
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <Display level={2} className="max-w-[22ch]">
              Most of your AI traffic is filed as &ldquo;Direct.&rdquo;
            </Display>
            <Standfirst className="mt-5">
              An assistant that names three tools and never names you produces no click and no
              line in any report you own.
            </Standfirst>

            {/* The key number, with the caveat beside it rather than inside the
                sentence. The figure was previously buried mid-paragraph with a
                48-word UNVERIFIED clause attached, which made both hard to read
                and neither findable. */}
            <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-gutter">
              <div className="flex flex-col gap-6">
                <KeyNumber
                  value="70.6"
                  unit="%"
                  label="of AI-driven traffic arrives with no referrer and lands in Direct"
                  source="One analysis of 446,000 visits"
                />
                <Sidenote label="Unverified">
                  Single source, no published methodology, directionally corroborated by the
                  channel gaps in GA4 itself. We print the caveat because laundering it would
                  make the number more persuasive and less true.
                </Sidenote>
              </div>

              <ChannelWipe />
            </div>
          </Section>
        </Container>

        {/* 04 — The specification table. No icons, no three-across row. */}
        <div className="border-y border-ink-250 bg-ink-050">
        <Container>
          <Section
            id="measure"
            index="04"
            name="Specification"
            meta={`${SHIPPED}/${SPEC.length} shipped`}
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <Display level={2} className="max-w-[24ch]">
              What we measure, and what we have not built.
            </Display>
            <Standfirst className="mt-5">
              {SHIPPED} of {SPEC.length} ship today. The other {SPEC.length - SHIPPED} are
              marked, and they are why Signal costs more than Track.
            </Standfirst>

            <TableScroll className="relative mt-10 rounded-2 border border-ink-250">
              <Table
                zebra
                className="table-hover"
                caption="Every measurement Cited defines, its method, and whether it ships today"
              >
                <THead>
                  <tr>
                    <TH className="min-w-[12rem]">Measure</TH>
                    <TH className="min-w-[18rem]">Method</TH>
                    <TH className="min-w-[9rem]">Cadence</TH>
                    <TH className="min-w-[16rem]">Shipped as</TH>
                    <TH className="min-w-[10rem]">Status</TH>
                  </tr>
                </THead>
                <TBody>
                  {SPEC.map((row) => (
                    <TR key={row.measure} height="loose">
                      <TH scope="row" className="text-left align-middle">
                        <span className="board-dest t-ui">{row.measure}</span>
                      </TH>
                      <TD>{row.method}</TD>
                      <TD className="text-ink-600">{row.cadence}</TD>
                      <TD className="text-ink-600">{row.shipped}</TD>
                      <TD>
                        <ShipMark live={row.live} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableScroll>

            {/* Surfaces. The coverage claim, stated per surface. */}
            <div className="mt-16 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-gutter">
              <div className="min-w-0">
                <Crosshead id="surfaces" as="h3">
                  Which surfaces a live scan reaches
                </Crosshead>
                <Prose size="sm" className="mt-3 max-w-[68ch]">
                  The weights are our assumptions about share of answer volume, and they drive
                  the score. A surface we cannot query is reported as not queried, never
                  inferred.
                </Prose>

                <TableScroll className="relative mt-6 rounded-2 border border-ink-250">
                  <Table
                    zebra
                    className="table-hover"
                    caption="The six weighted assistant surfaces and whether this build can query them"
                  >
                    <THead>
                      <tr>
                        {/* These min-widths summed to ~850px inside a 726px
                            column, so the reason codes — the one element this
                            section exists to show — could only be read by
                            scrolling sideways. Sized to fit instead, with Why
                            taking whatever is left and wrapping into it. */}
                        <TH className="w-[11rem]">Surface</TH>
                        <TH numeric className="w-[5.5rem]">
                          Weight
                        </TH>
                        <TH className="w-[9rem]">Queried</TH>
                        <TH>Why</TH>
                      </tr>
                    </THead>
                    <TBody>
                      {ASSISTANTS.map((assistant) => (
                        /* The board's third rule: a row that cannot depart states
                           its cause. A surface we cannot query keeps its place in
                           the grid, is struck rather than dimmed, and carries a
                           reason code set at the same size as the row it explains.
                           An absence rendered as blank space is a fact the reader
                           has to infer; a struck row with a stated cause is the
                           same fact told so they can act on it. */
                        <TR
                          key={assistant.id}
                          height="loose"
                          className={assistant.queryable ? undefined : "board-row-stopped"}
                        >
                          <TH scope="row" className="text-left align-middle">
                            <span className="board-dest flex items-center gap-2.5 t-ui">
                              <Keyline assistant={assistant.id} />
                              {assistant.label}
                            </span>
                          </TH>
                          <TD numeric>{(assistant.weight * 100).toFixed(0)}%</TD>
                          <TD>
                            <span
                              className={cx(
                                "inline-flex items-center gap-2 whitespace-nowrap rounded-1 border px-2 py-1 t-label",
                                assistant.queryable
                                  ? "border-sodium-500 bg-sodium-tint text-sodium-300"
                                  : "border-stop-500 bg-stop-tint text-stop-300",
                              )}
                            >
                              <span
                                aria-hidden
                                className={cx(
                                  "lamp",
                                  assistant.queryable ? "lamp-live" : "lamp-stopped",
                                )}
                              />
                              {assistant.queryable ? "Live" : "Not queried"}
                            </span>
                          </TD>
                          <TD>
                            {assistant.queryable ? (
                              <span className="t-prose-sm text-ink-600">
                                Queried through the Anthropic SDK on every scheduled scan.
                              </span>
                            ) : (
                              <span className="reason-code">{unmeasuredReason(assistant)}</span>
                            )}
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </TableScroll>
              </div>

              <KeyNumber
                value={QUERIED}
                unit={`of ${ASSISTANTS.length}`}
                label="surfaces this build can query"
                source={`${WEIGHTED_SHARE}% of weighted answer volume · the rest are reported unqueried`}
                tone="proof"
                className="self-start"
              />
            </div>

            {/* The most persuasive sentence on the site, set as the only pull
                quote on the page. It was previously one of four identical 28px
                headings in this section, so the strongest claim was
                typographically indistinguishable from "The denominator". */}
            <div className="mt-16 border-t border-ink-250 pt-10">
              <PullQuote cite="What Cited will not print, however the category prices it.">
                There is no ranking position in an AI answer.
              </PullQuote>
              <Prose className="mt-8">
                You get a visibility rate, the runs behind it, and the interval around it. The
                prompt set is disclosed and the formula is published.
              </Prose>
            </div>
          </Section>
        </Container>
        </div>

        {/* 05 — The drift referee. One artifact, three scroll states. */}
        <Container>
          <Section
            id="drift"
            index="05"
            name="Drift referee"
            meta="24 runs"
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-gutter">
              <div className="min-w-0">
                <Display level={2} className="max-w-[26ch]">
                  When the line moves, somebody has to say whether it was you.
                </Display>
                <Standfirst className="mt-5">
                  Assistants change their retrieval sets without telling anyone. A chart with no
                  interval bills that change to your team.
                </Standfirst>
              </div>

              <KeyNumber
                value="<1"
                unit="in 100"
                label="chance two identical prompts return the same brand list"
                source="SparkToro · n=2,961 prompts · 600 volunteers · published method"
                tone="proof"
                className="self-start"
              />
            </div>

            <div className="mt-12">
              <DriftReferee />
            </div>
          </Section>
        </Container>

        {/* 06 — The worklist. An agency bills against this, not a dashboard. */}
        <div className="border-y border-ink-250 bg-ink-050">
        <Container>
          <Section
            id="worklist"
            index="06"
            name="Worklist"
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <Display level={2} className="max-w-[26ch]">
              An agency can bill against a worklist. It cannot bill against a dashboard.
            </Display>
            <Standfirst className="mt-5">
              Where a rival is cited, we diff the page the model actually read against yours,
              and export the gap.
            </Standfirst>

            <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] lg:gap-gutter">
              <div>
                <TableScroll className="relative rounded-2 border border-ink-250">
                  <Table
                    zebra
                    className="table-hover"
                    caption="The page an assistant cited, compared with the client's equivalent page"
                  >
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
                          <TH scope="row" className="text-left align-middle">
                            <span className="board-dest t-ui">{criterion}</span>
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
                <Sidenote label="Illustration" className="mt-6">
                  The ranked list of domains an assistant actually cited ships today, and so
                  does the export beside this. The page-level comparison is drawn from that
                  list by hand; it is not automated yet.
                </Sidenote>
              </div>

              <div>
                <p className="t-label text-ink-500">Export</p>
                <pre className="well mt-3 overflow-x-auto rounded-2 p-4 t-data-sm text-ink-600">
                  {CSV}
                </pre>
                <Annotation className="mt-6">
                  A rank tells a client they lost. A row naming the page the model read instead,
                  and what it does that yours does not, is something you can put on an invoice.
                </Annotation>
              </div>
            </div>
          </Section>
        </Container>
        </div>

        {/* 07 — Method and honesty. The competitive weapon disguised as a legal
            page, so it gets real typographic care and four crossheads. */}
        <Container>
          <Section
            id="method"
            index="07"
            name="Method"
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-gutter">
              <div className="min-w-0">
                <Display level={2} className="max-w-[24ch]">
                  The method, including the parts that make us look smaller.
                </Display>
                <Standfirst className="mt-5">
                  Every competitor ships a proprietary score, so when the line moves you cannot
                  tell what changed. Ours is arithmetic.
                </Standfirst>
              </div>

              <KeyNumber
                value="0"
                label="proprietary constants in the visibility score"
                source="Reproducible in a spreadsheet from the raw answers"
                className="self-start"
              />
            </div>

            <div className="mt-14 max-w-[--container-content]">
              <Crosshead id="score" as="h3" rule={false}>
                The formula, published in full
              </Crosshead>
              <div className="mt-5 overflow-hidden rounded-2 border border-ink-250">
                <pre className="well overflow-x-auto px-5 py-6 t-data text-ink-800">
                  {`score = 100 × Σ(assistantWeight × positionWeight × sentimentMultiplier)
              ────────────────────────────────────────────────────────
                             Σ(assistantWeight)

positionWeight      = 1 / (1 + 0.45 × (rank − 1))
                      absent from the answer ⇒ 0

sentimentMultiplier = positive 1.00
                      neutral  0.85
                      negative 0.40`}
                </pre>
                <p className="border-t border-ink-250 bg-ink-050 px-5 py-4 t-prose-sm text-ink-600">
                  Worked example. Named second, positively, on a surface weighted 0.42:{" "}
                  <span className="tnum text-ink-900">
                    0.42 × (1 / 1.45) × 1.00 = 0.290 of a possible 0.420.
                  </span>
                </p>
              </div>

              <Crosshead as="h3" className="mt-14">
                The denominator
              </Crosshead>
              <Prose className="mt-4">
                {COVERAGE_SENTENCE ?? LIVE_COVERAGE.label} Being absent adds nothing to the
                numerator and still counts in the denominator, which is what makes the score
                fall when you lose a placement. Both sums run only over answers actually
                collected, so a one-surface scan yields a one-surface score.
              </Prose>

              <Crosshead as="h3" className="mt-14">
                The disclosed prompt set
              </Crosshead>
              <Prose size="sm" className="mt-4 max-w-[68ch]">
                The {MAX_PUBLIC_PROMPTS} templates the free grader runs, printed before you run
                them. Three of the five are questions your name never appears in.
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

              <Crosshead as="h3" className="mt-14">
                What Cited will not claim
              </Crosshead>
              <LeadInList className="mt-6" items={REFUSALS} />

              <Sidenote label="Provenance" className="mt-10">
                Evidence on this page: SparkToro, n=2,961 prompts, 600 volunteers, published
                methodology, for the consistency finding. TapClicks, n=446,000 visits, single
                source, unreplicated, for the no-referrer share.
              </Sidenote>
            </div>
          </Section>
        </Container>

        {/* 08 — Pricing as a spec sheet. */}
        <div className="border-y border-ink-250 bg-ink-050">
        <Container>
          <Section
            id="pricing"
            index="08"
            name="Pricing"
            meta="USD"
            className="lp-section"
            bodyClassName="py-16 md:py-24"
          >
            <Display level={2} className="max-w-[26ch]">
              Prompt tracking is priced near cost. Attribution and drift are what you pay for.
            </Display>
            <Standfirst className="mt-5">
              Forty products track prompts and several suites give it away. The top two rows are
              the ones nobody else ships.
            </Standfirst>

            <div className="mt-10">
              <PricingSpec
                freePrompts={MAX_PUBLIC_PROMPTS}
                freeRunsPerHour={PUBLIC_SCAN_RUNS_PER_HOUR}
                queriedSurfaces={QUERIED}
              />
            </div>

            <Sidenote label="Status" className="mt-8">
              Live scans currently query {LIVE_COVERAGE.label}. Attribution, the crawler hit
              stream and the public drift index are built into the plan and are not shipped
              yet.{" "}
              <a href="#measure" className="press text-proof-200 hover:text-proof-100">
                The specification table
              </a>{" "}
              marks every one of them.
            </Sidenote>
          </Section>
        </Container>
        </div>

        {/* 09 — The one full-bleed accent band on the page.
            The accent budget was previously spread as a thin amber film across
            every viewport, which is the "timid, even palette with no dominant
            colour" failure. It is now concentrated: one band, one claim, one
            action, at the point where the argument has finished. */}
        <section
          aria-labelledby="close"
          className="instrument bleed border-y border-accent-fill-active bg-accent-fill"
        >
          <Container className="flex flex-col gap-8 py-14 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="t-label text-sodium-700">Free · no account · nothing stored</p>
              <h2 id="close" className="mt-4 t-d2 max-w-[24ch] text-ink-000">
                Find out what an assistant says about you.
              </h2>
            </div>
            <form action="/scan" method="get" className="flex flex-wrap items-center gap-2">
              <label htmlFor="close-domain" className="sr-only">
                Your domain
              </label>
              <input
                id="close-domain"
                name="domain"
                type="text"
                inputMode="url"
                autoComplete="url"
                placeholder="clientdomain.com"
                className="press h-11 min-w-0 flex-1 rounded-1 border border-sodium-700/40 bg-sodium-100 px-3 t-ui text-ink-000 placeholder:text-sodium-700/70 focus-visible:border-ink-000"
              />
              <button
                type="submit"
                className="press h-11 shrink-0 cursor-pointer rounded-1 border border-ink-000 bg-ink-000 px-5 t-ui uppercase text-sodium-300 hover:bg-ink-050"
              >
                Run {MAX_PUBLIC_PROMPTS} prompts
              </button>
            </form>
          </Container>
        </section>

        {/* 10 — Footer. */}
        <footer className="bg-ink-050">
          <Container className="grid grid-cols-1 gap-8 py-12 md:grid-cols-3">
            <div>
              <p className="flex items-baseline gap-[3px]">
                <span className="t-d4 text-ink-900">Cited</span>
                <span aria-hidden className="mb-[0.3em] block h-[3px] w-[3px] bg-sodium-300" />
              </p>
              <UtcClock className="mt-3 block t-micro text-ink-500" />
              <p className="mt-4 max-w-[36ch] t-prose-sm text-ink-600">
                A measuring instrument that publishes its own error bars.
              </p>
              <ThemeToggle className="mt-5" />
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
              <p className="mt-3 max-w-[44ch] t-prose-sm text-ink-600 md:ml-auto">
                Without an assistant key the product runs on a modelled dataset and says so on
                every screen and in every API response. We would rather be checkable than
                impressive.
              </p>
            </div>
          </Container>
        </footer>
      </main>
    </div>
  );
}
