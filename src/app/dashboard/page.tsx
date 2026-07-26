import Link from "next/link";

import TrendChart from "@/components/TrendChart";
import {
  ButtonLink,
  Delta,
  Keyline,
  Panel,
  Stat,
  StatBand,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  TapeCell,
  ThemeToggle,
  cx,
} from "@/components/ui";
import {
  coverageOf,
  coverageWarning,
  missingAssistants,
  scopedMetricLabel,
  unmeasuredReason,
  type Coverage,
} from "@/lib/coverage";
import { fmtDate, fmtDateLong, fmtPct, fmtScore, rankLabel } from "@/lib/format";
import {
  averageRank,
  citationRate,
  presenceRate,
  promptRollups,
  recommendations,
  shareOfVoice,
  topSources,
  trend,
  visibilityScore,
} from "@/lib/scoring";
import { ASSISTANTS, PROMPT_INTENTS, type AssistantId, type PromptIntent } from "@/lib/types";
import { getWorkspace } from "@/lib/workspace";

/**
 * The instrument.
 *
 * Art direction is DESIGN.md §2.9: full-bleed, no max-width, chrome at 44px, a
 * ruled KPI band rather than four cards, and a prompt matrix that reads as a
 * spec sheet — hairlines, zero radius, tabular numerals, 28px rows.
 *
 * Three rules this page exists to hold:
 *
 *   1. Modelled data is never typeset as a measurement. The band under the
 *      chrome is the loudest object above the fold and every KPI cell carries
 *      "MODELLED". Both are set in Proof, the system's hue for a limit we chose
 *      and disclosed, which replaced the diagonal hatch this page used to use.
 *   2. The denominator travels with the number. `scopedMetricLabel` scopes each
 *      tile to the surfaces actually behind it, and the coverage strip below
 *      the band names what is missing and why, per surface.
 *   3. Absence is a first-class state, and there are two kinds of it. A prompt
 *      that was asked and came back without the brand renders as an empty ink
 *      cell; a surface that was never queried renders as an empty Proof cell.
 *      Same emptiness, different hue, because "not mentioned" and "we did not
 *      look" are different claims and must never share a glyph.
 *
 * Nothing here computes a number. Every figure comes from src/lib/scoring.ts
 * and every provenance claim from src/lib/coverage.ts.
 */

export const metadata = {
  title: "Dashboard — Cited",
  description: "AI search visibility for the demo workspace.",
};

const WINDOW = 30;

/** Engine names, shortened for a column head. Presentation only. */
const SHORT_LABEL: Record<AssistantId, string> = {
  chatgpt: "ChatGPT",
  "ai-overviews": "AI Overviews",
  gemini: "Gemini",
  perplexity: "Perplexity",
  claude: "Claude",
  copilot: "Copilot",
};

/**
 * Intent is four steps of ink, not four hues. Colour is scarce enough in this
 * system that spending it on a taxonomy would leave none for the data, and the
 * ordering is real: discovery is where a brand is won, brand prompts are a
 * defensive check.
 */
const INTENT_STEP: Record<PromptIntent, string> = {
  discovery: "var(--color-ink-700)",
  comparison: "var(--color-ink-600)",
  evaluation: "var(--color-ink-500)",
  brand: "var(--color-ink-400)",
};

/**
 * Severity is carried by a 1px left rule and a word. Two of the three states
 * are losses and one is an upside, so only those two ends earn a semantic hue;
 * the middle gets a hairline, which is what the system does with warnings.
 */
const SEVERITY: Record<
  "critical" | "warning" | "opportunity",
  { rule: string; text: string }
> = {
  critical: { rule: "var(--color-sig-down)", text: "text-sig-down" },
  warning: { rule: "var(--color-ink-400)", text: "text-ink-600" },
  opportunity: { rule: "var(--color-sig-up)", text: "text-sig-up" },
};

// The bundle's own mode, not scanMode(): this page always renders modelled
// numbers, so the banner must describe the data, not the environment.
export default function DashboardPage() {
  const { workspace, competitors, prompts, days, mode } = getWorkspace();

  const window = days.slice(-WINDOW);
  const latest = window[window.length - 1];
  const first = window[0];

  const score = visibilityScore(latest.results);
  const scoreDelta = round1(score - visibilityScore(first.results));
  const presence = presenceRate(latest.results);
  const presenceDelta = round1(presence - presenceRate(first.results));
  const citations = citationRate(latest.results);
  const citationsDelta = round1(citations - citationRate(first.results));
  const rank = averageRank(latest.results);
  const firstRank = averageRank(first.results);
  // Rank improves as it falls, so invert the delta for colouring.
  const rankDelta = rank !== null && firstRank !== null ? round1(firstRank - rank) : 0;

  // What the four numbers above are actually made of. Derived from the answers
  // themselves, so it describes this data rather than the deployment's hopes.
  const coverage = coverageOf(latest.results);
  const measuredHere = new Set(coverage.assistants.map((a) => a.id));

  const points = trend(window);

  const sov = shareOfVoice(latest.results, workspace.brand, competitors);
  const maxShare = Math.max(...sov.map((s) => s.share), 1);
  const sources = topSources(latest.results);
  const maxSource = Math.max(...sources.map((s) => s.share), 1);

  const promptById = new Map(prompts.map((p) => [p.id, p]));
  const intentLabel = new Map(PROMPT_INTENTS.map((i) => [i.id, i.label]));
  const rollups = promptRollups(window).sort((a, b) => a.score - b.score);
  const recs = recommendations(
    window,
    prompts.map((p) => ({ id: p.id, text: p.text, intent: p.intent })),
    workspace.brand,
  );

  const since = `vs ${WINDOW}d ago`;

  return (
    <main className="flex-1">
      {/* Chrome — 44px, per §2.9. Sticky, because on an instrument the run
          status is the one thing that must never scroll away. */}
      <header className="sticky top-0 z-20 flex h-topbar items-center justify-between gap-x-6 gap-y-1 border-b border-ink-250 bg-ink-050 px-4">
        <Link
          href="/"
          className="press flex items-baseline gap-1 t-ui uppercase text-ink-900 hover:text-sodium-300"
        >
          Cited
          <span aria-hidden className="block h-[3px] w-[3px] bg-sodium-300" />
        </Link>

        <p className="flex min-w-0 items-center gap-2 t-micro tnum text-ink-600">
          <span
            aria-hidden
            className="block h-1.5 w-1.5 shrink-0 bg-ink-400"
            title="Idle — this workspace is not scanning"
          />
          <span className="truncate">
            Last scan {fmtDateLong(latest.date)} · {latest.results.length} answers ·{" "}
            {window.length}d window
          </span>
        </p>

        <ThemeToggle />
      </header>

      {mode.kind === "modelled" ? <ModelledBanner reason={mode.reason} /> : null}

      {/* Header block, §2.9: the workspace name in Newsreader, then a metadata
          line that is always present whatever the state of the data. */}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-ink-250 px-4 py-6">
        <div className="min-w-0">
          <h1 className="t-d3 text-ink-900">{workspace.brand}</h1>
          <p className="mt-2 t-micro tnum text-ink-500">
            {workspace.domain} · {workspace.category} · prompts {prompts.length} ·
            surfaces {coverage.assistants.length}/{ASSISTANTS.length} · window{" "}
            {window.length}d · answers {latest.results.length} · formula published
          </p>
        </div>

        <div className="flex max-w-[52ch] flex-col items-start gap-3">
          <p className="t-prose-sm text-ink-600">
            {workspace.brand} is a fictional company, here so the product is
            explorable without an account. Your own numbers are one form away.
          </p>
          <ButtonLink href="/scan" variant="primary" size="sm">
            Scan your domain — free
          </ButtonLink>
        </div>
      </div>

      {/* Row 1 — the KPI band. One ruled band, not four cards: the vertical
          rules come from the grid gap, so the outer edges stay clean. */}
      <StatBand columns={4}>
        <Stat
          label={scopedMetricLabel("Visibility score", coverage)}
          value={fmtScore(score)}
          delta={scoreDelta}
          since={since}
          measured={false}
          size="xl"
        >
          <Sparkline
            values={points.map((p) => p.score)}
            label={`Visibility score across the last ${points.length} days`}
          />
        </Stat>
        <Stat
          label={scopedMetricLabel("Presence rate", coverage)}
          value={fmtPct(presence)}
          delta={presenceDelta}
          since={since}
          measured={false}
        />
        <Stat
          label={scopedMetricLabel("Citation rate", coverage)}
          value={fmtPct(citations)}
          delta={citationsDelta}
          since={since}
          measured={false}
        />
        <Stat
          label={scopedMetricLabel("Average rank", coverage)}
          value={rank === null ? "—" : `#${fmtScore(rank)}`}
          delta={rankDelta}
          since={since}
          measured={false}
        />
      </StatBand>

      {/* This page is always the modelled demo bundle, so never `measured`. */}
      <CoverageStrip coverage={coverage} measured={false} />

      <div className="flex min-w-0 flex-col gap-4 p-4">
        <div className="grid min-w-0 gap-4 lg:grid-cols-3">
          <Panel
            square
            bleed
            title="Visibility over time"
            label={`${window.length}d`}
            className="min-w-0 lg:col-span-2"
            meta={
              <span className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="block h-0.5 w-4 bg-sodium-300" />
                  Score
                </span>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="block h-px w-4 bg-ink-400" />
                  Presence
                </span>
              </span>
            }
          >
            <TrendChart points={points} />
          </Panel>

          <Panel
            square
            className="min-w-0"
          title="Share of voice"
            label="Latest scan"
            meta={`vs ${competitors.length} tracked`}
          >
            <ol className="flex flex-col">
              {sov.map((row, i) => (
                <li
                  key={row.name}
                  className="flex flex-col gap-2 border-t border-ink-250 py-2.5 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="tnum t-micro text-ink-500">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={cx(
                          "truncate t-data",
                          row.isBrand ? "text-ink-900" : "text-ink-700",
                        )}
                      >
                        {row.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-baseline gap-2">
                      <span className="tnum t-micro text-ink-600">
                        {row.mentions} mentions
                      </span>
                      <span className="tnum t-metric-sm text-ink-800">
                        {fmtPct(row.share)}
                      </span>
                    </span>
                  </div>
                  <span aria-hidden className="block h-0.5 w-full bg-ink-200">
                    <span
                      className={cx(
                        "block h-0.5",
                        row.isBrand ? "bg-sodium-300" : "bg-ink-400",
                      )}
                      style={{ width: `${(row.share / maxShare) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        {/* Row 2 — the matrix. Prompts down, engines across; the product's
            centre of gravity, and the reason this page is full-bleed. */}
        <Panel
          square
          bleed
          className="min-w-0"
          title="Tracked prompts"
          label="Worst first"
          bodyClassName="bg-ink-000"
          meta={
            <span className="flex flex-wrap items-baseline gap-x-4">
              <span>
                {rollups.length} prompts × {coverage.assistants.length}/
                {ASSISTANTS.length} surfaces
              </span>
              <span className="flex items-baseline gap-1.5">
                <TapeCell state="cited" className="translate-y-[2px]" />
                <span className="t-micro text-ink-500">Cited</span>
                <TapeCell state="absent" className="ml-2 translate-y-[2px]" />
                <span className="t-micro text-ink-500">Absent</span>
              </span>
            </span>
          }
        >
          {/* `relative`, and it is load-bearing: the per-cell `sr-only` labels
              are absolutely positioned, so without a positioned ancestor their
              containing block is the viewport and they escape this scroller's
              clip — which pushes the whole document ~740px wide on a phone. */}
          <TableScroll className="relative">
            <Table
              zebra
              className="min-w-[1120px] [&_tbody_td]:py-1"
              caption="Visibility per tracked prompt, worst performing first, with the rank each assistant gave the brand."
            >
              <THead>
                <TR height="loose">
                  <TH className="w-[34%]">Prompt</TH>
                  <TH>Intent</TH>
                  {ASSISTANTS.map((a) => {
                    const asked = measuredHere.has(a.id);
                    return (
                      <TH
                        key={a.id}
                        numeric
                        className="align-bottom"
                        title={asked ? undefined : unmeasuredReason(a)}
                      >
                        <span className="flex flex-col items-end gap-1">
                          <Keyline
                            assistant={a.id}
                            orientation="horizontal"
                            className="w-4"
                          />
                          <span className={asked ? undefined : "text-proof-300"}>
                            {SHORT_LABEL[a.id]}
                          </span>
                          <span
                            className={cx(
                              "tnum t-micro font-normal",
                              asked ? "text-ink-500" : "text-proof-300",
                            )}
                          >
                            {asked
                              ? `·${Math.round(a.weight * 100)}%`
                              : "not queried"}
                          </span>
                        </span>
                      </TH>
                    );
                  })}
                  <TH numeric>Rank</TH>
                  <TH className="text-center">Cited</TH>
                  <TH numeric>Δ</TH>
                  <TH numeric>Score</TH>
                </TR>
              </THead>
              <TBody>
                {rollups.map((r) => {
                  const prompt = promptById.get(r.promptId);
                  return (
                    <TR key={r.promptId} height="tight">
                      <th
                        scope="row"
                        className="max-w-[380px] px-4 py-1 text-left align-middle"
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            aria-hidden
                            className="block h-3 w-0.5 shrink-0"
                            style={{
                              background: prompt
                                ? INTENT_STEP[prompt.intent]
                                : "var(--color-ink-400)",
                            }}
                          />
                          <span
                            className="truncate t-data font-normal text-ink-800"
                            title={prompt?.text}
                          >
                            {prompt?.text ?? r.promptId}
                          </span>
                        </span>
                      </th>

                      <TD className="whitespace-nowrap">
                        <span className="t-micro text-ink-600">
                          {prompt ? intentLabel.get(prompt.intent) : "—"}
                        </span>
                      </TD>

                      {ASSISTANTS.map((a) => {
                        // Three readings that must never share a glyph:
                        //   a rank        -> the number
                        //   asked, absent -> an empty ink cell. Emptiness is the
                        //                    most legible mark on a dense grid,
                        //                    and "not mentioned" is this
                        //                    product's most important reading.
                        //   never asked   -> an empty PROOF cell. Same emptiness,
                        //                    different hue, because the claim is
                        //                    different: we did not look.
                        // The unqueried column used to be hatched, which read as
                        // "disabled" and, per the study cited in CoverageNote,
                        // measurably reduced trust in the rest of the row.
                        const asked = measuredHere.has(a.id);
                        const cell = r.byAssistant[a.id];
                        const present = asked && cell && cell.rank !== null;
                        const label = asked
                          ? `${a.label}: ${rankLabel(cell?.rank ?? null)}`
                          : `${a.label}: not queried`;

                        return (
                          <TD key={a.id} numeric title={label} className="px-2">
                            <span className="sr-only">{label}</span>
                            {present ? (
                              <span aria-hidden className="tnum text-ink-800">
                                {cell?.rank}
                              </span>
                            ) : (
                              <span
                                aria-hidden
                                className={cx(
                                  "ml-auto block h-3.5 w-2 border",
                                  asked ? "border-ink-300" : "border-proof-500",
                                )}
                              />
                            )}
                          </TD>
                        );
                      })}

                      <TD numeric className="text-ink-600">
                        {r.averageRank === null ? "—" : `#${fmtScore(r.averageRank)}`}
                      </TD>

                      <TD className="text-center">
                        <span className="sr-only">
                          {r.cited ? "Cited" : "Not cited"}
                        </span>
                        <TapeCell
                          state={r.cited ? "cited" : "absent"}
                          className="mx-auto"
                        />
                      </TD>

                      <TD numeric>
                        <Delta value={r.delta} />
                      </TD>

                      <TD numeric className="t-metric-sm text-ink-900">
                        {fmtScore(r.score)}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </TableScroll>
        </Panel>

        {/* Row 3 — asymmetric 62/38, per §2.9. The worklist is the object an
            agency bills against, so it gets the wider column. */}
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.62fr_1fr]">
          <Panel
            square
            className="min-w-0"
            title="What to fix"
            label="Derived, not invented"
            meta={`${recs.length} open`}
          >
            {recs.length === 0 ? (
              <p className="t-label text-ink-500">Nothing flagged in this window</p>
            ) : (
              <ol className="flex flex-col gap-5">
                {recs.map((rec, i) => {
                  const tone = SEVERITY[rec.severity];
                  return (
                    <li
                      key={`${rec.promptId ?? "x"}-${i}`}
                      className="border-l pl-4"
                      style={{ borderColor: tone.rule }}
                    >
                      <p className={cx("t-label", tone.text)}>{rec.severity}</p>
                      {/* Serif: these are claims about what happened, not
                          measurements. The mono/serif split is the whole
                          reason there are two faces in this product. */}
                      <p className="mt-2 t-prose text-ink-900">{rec.title}</p>
                      <p className="mt-1 t-prose-sm text-ink-600">{rec.detail}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>

          <Panel
            square
            className="min-w-0"
            title="Citation sources"
            label="Latest scan"
            meta={`${sources.length} domains`}
          >
            {sources.length === 0 ? (
              <p className="t-label text-ink-500">No sources cited in this scan</p>
            ) : (
              <ol className="flex flex-col">
                {sources.map((s, i) => {
                  const own = s.domain === workspace.domain;
                  return (
                    <li
                      key={s.domain}
                      className="flex flex-col gap-1.5 border-t border-ink-250 py-2 first:border-t-0 first:pt-0"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span className="tnum t-micro text-ink-500">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={cx(
                              "truncate t-data",
                              own ? "text-sodium-300" : "text-ink-700",
                            )}
                            title={own ? `${s.domain} — your own domain` : s.domain}
                          >
                            {s.domain}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-baseline gap-2">
                          <span className="tnum t-micro text-ink-600">
                            {s.count} links
                          </span>
                          <span className="tnum t-metric-sm text-ink-800">
                            {fmtPct(s.share)}
                          </span>
                        </span>
                      </div>
                      <span aria-hidden className="block h-px w-full bg-ink-200">
                        <span
                          className={cx(
                            "block h-px",
                            own ? "bg-sodium-300" : "bg-ink-400",
                          )}
                          style={{ width: `${(s.share / maxSource) * 100}%` }}
                        />
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </div>
      </div>

      <footer className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-ink-250 px-4 py-5">
        <p className="tnum t-micro text-ink-500">
          Window {fmtDate(first.date)} → {fmtDate(latest.date)} · {window.length}{" "}
          days · {latest.results.length} answers · modelled
        </p>
        <p className="t-prose-sm text-ink-600">
          Scored with the formula published at{" "}
          <Link
            href="/#score"
            className="press text-sodium-300 underline decoration-sodium-500 underline-offset-2 hover:text-sodium-200"
          >
            cited/#score
          </Link>
          .
        </p>
      </footer>
    </main>
  );
}

/**
 * The provenance band.
 *
 * Unmissable on purpose, and deliberately not an error state. A red or amber bar
 * here would say "something went wrong", when what is true is "this is a
 * simulation, exactly as designed".
 *
 * It used to say that with a diagonal hatch on the reasoning that no hue could
 * carry the distinction. Proof can: cyan is outside the up/down vocabulary, so
 * it cannot be read as a loss, and it is legible in a way a grey texture on grey
 * text is not. That matters more than it sounds — see CoverageNote for the
 * measured effect a texture has on trust in the qualified number.
 */
function ModelledBanner({ reason }: { reason: string }) {
  return (
    <aside
      aria-label="Data provenance"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-proof-500 bg-proof-tint px-4 py-3"
    >
      <p className="flex h-8 shrink-0 items-center gap-2 rounded-1 border border-proof-500 bg-ink-000/40 px-3 t-label text-proof-200">
        <span aria-hidden className="block h-1.5 w-1.5 shrink-0 bg-proof-300" />
        Modelled data — not a measurement
      </p>
      <p className="t-prose-sm max-w-[84ch] text-ink-700">{reason}</p>
    </aside>
  );
}

/**
 * What the band above is made of.
 *
 * Attached to the KPI strip rather than dropped in the footer, because a score
 * computed over one assistant at weight 0.08 reads as a cross-engine number
 * unless its denominator is within a few pixels of it. Complete coverage states
 * itself in one calm line; partial coverage earns the hatch mark, the full
 * sentence from src/lib/coverage.ts, and a named chip per missing surface
 * carrying the reason that surface is missing.
 */
function CoverageStrip({
  coverage,
  measured,
}: {
  coverage: Coverage;
  /** False for modelled data, so the strip never reads as a measurement. */
  measured: boolean;
}) {
  const warning = coverageWarning(coverage);
  const missing = missingAssistants(coverage);
  const kicker =
    coverage.assistants.length === 0
      ? "Coverage"
      : measured
        ? "Measured on"
        : "Modelled across";

  return (
    <section
      aria-label="Measurement coverage"
      className="flex flex-wrap items-baseline gap-x-5 gap-y-3 border-b border-ink-250 bg-ink-050 px-4 py-3"
    >
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <span className="t-label text-ink-500">{kicker}</span>
        {/* ink-800, not ink-500: coverage is the caveat that makes the numbers
            above it honest, so it is never the faintest thing in the row. */}
        <span className="tnum t-data text-ink-800">{coverage.label}</span>
        {coverage.complete ? null : (
          <span className="inline-flex items-center gap-1.5 rounded-1 border border-proof-500 bg-proof-tint px-2 py-0.5 t-label text-proof-300">
            <span aria-hidden className="block h-1.5 w-1.5 shrink-0 bg-proof-300" />
            Partial coverage
          </span>
        )}
      </p>

      {warning ? (
        <p className="t-prose-sm max-w-[92ch] basis-full text-ink-700">{warning}</p>
      ) : null}

      {missing.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2">
          {missing.map((a) => (
            <li
              key={a.id}
              title={unmeasuredReason(a)}
              className="flex items-center gap-1.5 rounded-1 border border-proof-500/60 px-2 py-0.5 t-label text-proof-300"
            >
              <Keyline assistant={a.id} />
              {a.label}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * A 28px sparkline for the hero figure. 1px ink, with the last sample marked in
 * Sodium — the same "your brand, right now" reading the chart line carries.
 *
 * Labelled as one image rather than per point: the series is already spelled
 * out in the panel below, so a screen reader needs the shape named, not ninety
 * coordinates read out.
 */
function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;

  const w = 120;
  const h = 28;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const x = (i: number) => (i / (values.length - 1)) * w;
  const y = (v: number) => h - 1 - ((v - min) / span) * (h - 2);

  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(v).toFixed(2)}`)
    .join(" ");

  const lastX = x(values.length - 1);
  const lastY = y(values[values.length - 1]);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="mt-1 h-7 w-[120px] max-w-full"
      role="img"
      aria-label={label}
    >
      <path d={d} fill="none" stroke="var(--color-ink-400)" strokeWidth={1} />
      <rect
        x={Math.min(lastX, w - 3)}
        y={lastY - 1.5}
        width={3}
        height={3}
        fill="var(--color-sodium-300)"
      />
    </svg>
  );
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
