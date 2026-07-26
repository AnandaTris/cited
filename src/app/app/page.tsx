import Link from "next/link";
import { redirect } from "next/navigation";

import CoverageNote from "@/components/CoverageNote";
import TrendChart from "@/components/TrendChart";
import {
  ButtonLink,
  Degraded,
  Delta,
  Keyline,
  Panel,
  SourceMark,
  StatBand,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { scopedMetricLabel } from "@/lib/coverage";
import { latestCoverage, loadWorkspaceBundleForUser, type LoadedBundle } from "@/lib/data";
import { scanMode } from "@/lib/engine";
import {
  fmtDate,
  fmtDateLong,
  fmtPct,
  fmtScore,
  rankLabel,
} from "@/lib/format";
import { PLAN_BY_ID } from "@/lib/plans";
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
import { ASSISTANTS, PROMPT_INTENTS, type PlanId } from "@/lib/types";

import PageHeader, { MetaItem } from "./_components/PageHeader";
import Stat from "./_components/Stat";
import { resolveWorkspaceScope } from "./_lib/active-workspace";

export const metadata = {
  title: "Overview — Cited",
};

const WINDOW = 30;

/**
 * The real dashboard, for a workspace that belongs to the signed-in user.
 *
 * Two things it will not do: invent a number, and let a modelled one pass for a
 * measurement. A workspace with no scans renders an empty state describing what
 * the first scan will contain — not a zeroed-out chart, which reads as "your
 * visibility is zero" rather than "we haven't looked yet".
 */
export default async function AppOverviewPage() {
  const { user, organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const scope = await resolveWorkspaceScope(organization.id);
  if (!scope.active) redirect("/app/onboarding");

  const bundle = await loadWorkspaceBundleForUser(user.id, scope.active.id);
  if (!bundle) redirect("/app/onboarding");

  const { workspace, competitors, prompts, days, mode, source } = bundle;
  const activePrompts = prompts.filter((p) => p.active);

  return (
    <>
      <PageHeader
        kicker={workspace.name}
        title={workspace.brand}
        aside={<SourceMark measured={source === "live"} />}
        meta={
          <>
            <MetaItem label="Domain">{workspace.domain}</MetaItem>
            {workspace.category ? (
              <MetaItem label="Category">{workspace.category}</MetaItem>
            ) : null}
            <MetaItem label="Prompts">{activePrompts.length} active</MetaItem>
            <MetaItem label="Competitors">{competitors.length}</MetaItem>
            <MetaItem label="Scans">{days.length}</MetaItem>
          </>
        }
      />

      {source !== "live" ? (
        <Degraded
          label="Modelled — not a measurement"
          detail={mode.reason}
          className="mb-6"
        />
      ) : null}

      {days.length === 0 ? (
        <EmptyWorkspace
          brand={workspace.brand}
          plan={workspace.plan}
          promptCount={activePrompts.length}
          competitorCount={competitors.length}
          createdAt={workspace.createdAt}
        />
      ) : (
        <Measured bundle={bundle} />
      )}
    </>
  );
}

/**
 * No scans yet. Everything here is either something the customer configured or
 * something the environment already determines — nothing is a prediction about
 * how the brand will perform.
 *
 * DESIGN.md §2.9 on empty states: never an illustration, never a zero. A
 * hairline panel, a label, one sentence saying what happens next and when, and
 * an action. A brand-new workspace is the most common state this product has,
 * so it gets the same care as the full one.
 */
function EmptyWorkspace({
  brand,
  plan,
  promptCount,
  competitorCount,
  createdAt,
}: {
  brand: string;
  plan: PlanId;
  promptCount: number;
  competitorCount: number;
  createdAt: string;
}) {
  const cadence = PLAN_BY_ID[plan].limits.cadence;
  const next = scanMode();
  // A live scan reaches only the surfaces the scanner can actually query; a
  // modelled one covers all six. Promising six answers per prompt and then
  // recording one would be the first thing a new customer caught us on.
  const queryable = ASSISTANTS.filter((a) => a.queryable);
  const surfaces = next.kind === "live" ? queryable : ASSISTANTS;
  const answers = promptCount * surfaces.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <Panel
        square
        title="No scans yet"
        label="Empty"
        meta={`Created ${fmtDateLong(createdAt)}`}
      >
        <p className="prose text-ink-700">
          Nothing has been measured for {brand} yet, so there is nothing to plot.
          This page stays empty until the first scan finishes — it will not show a
          zero, because a zero would mean we looked and found nothing.
        </p>

        <ol className="mt-8 flex flex-col gap-6 border-l border-ink-250 pl-6">
          <Step
            n={1}
            done={promptCount > 0}
            title={`${promptCount} active prompt${promptCount === 1 ? "" : "s"}`}
            detail={
              promptCount === 0
                ? "A scan needs at least one prompt — the questions your buyers actually type."
                : next.kind === "live"
                  ? `Each one is asked of the ${surfaces.length} surface Cited can query (${surfaces
                      .map((a) => a.label)
                      .join(", ")}), so a scan records ${answers} answers. The other ${
                      ASSISTANTS.length - surfaces.length
                    } assistants have no API to query and are left unmeasured, not estimated.`
                  : `Each one is modelled across all ${ASSISTANTS.length} assistants, so a modelled scan produces ${answers} answers.`
            }
            href="/app/prompts"
            cta={promptCount === 0 ? "Add prompts" : "Edit prompts"}
          />
          <Step
            n={2}
            done={competitorCount > 0}
            title={`${competitorCount} competitor${competitorCount === 1 ? "" : "s"}`}
            detail="Share of voice compares you against these names. Without them a scan still runs, but the comparison is empty."
            href="/app/competitors"
            cta={competitorCount === 0 ? "Add competitors" : "Edit competitors"}
          />
          <Step
            n={3}
            done={false}
            title={
              next.kind === "live"
                ? `First live scan, then ${cadence === 1 ? "weekly" : `${cadence}× a week`}`
                : "Scans are modelled on this deployment"
            }
            detail={next.reason}
          />
        </ol>
      </Panel>

      {/*
        What the empty page is standing in for, drawn as the hairline outlines
        of the rows that will land here. No shimmer: a skeleton that animates is
        pretending to load something that is not on its way.
      */}
      <Panel square title="What lands here" label="Once a scan runs">
        <ul className="flex flex-col gap-3">
          {[
            "Visibility score, with the run count and the interval behind it",
            "Presence and citation rates, scoped to the surfaces actually queried",
            "One row per prompt, per assistant, with an empty cell where you were not named",
            "The answers themselves, verbatim",
          ].map((line) => (
            <li key={line} className="flex gap-3">
              <span
                aria-hidden
                className="mt-1.5 block h-4 w-2 shrink-0 rounded-0 border border-ink-250"
              />
              <span className="t-data-sm text-ink-600">{line}</span>
            </li>
          ))}
        </ul>
        <p className="t-micro mt-5 border-t border-ink-250 pt-4 text-ink-500">
          Nothing above is a preview of your numbers. It is the shape of the page.
        </p>
      </Panel>
    </div>
  );
}

function Step({
  n,
  done,
  title,
  detail,
  href,
  cta,
}: {
  n: number;
  done: boolean;
  title: string;
  detail: string;
  href?: string;
  cta?: string;
}) {
  return (
    <li className="relative">
      {/* A filled Sodium square for done, an empty hairline cell for not — the
          same two marks the answer tape uses, so the reader learns them once. */}
      <span
        aria-hidden
        className={`absolute -left-[29px] top-1 flex size-4 items-center justify-center rounded-0 border ${
          done
            ? "border-sodium-300 bg-sodium-300 text-ink-000"
            : "border-ink-250 text-ink-500"
        }`}
      >
        <span className="tnum text-[9px] leading-none">{done ? "" : n}</span>
      </span>
      <p className="t-ui text-ink-900">{title}</p>
      <p className="t-data-sm mt-1.5 max-w-[76ch] text-ink-600">{detail}</p>
      {href && cta ? (
        <ButtonLink href={href} variant="secondary" size="sm" className="mt-3">
          {cta}
        </ButtonLink>
      ) : null}
    </li>
  );
}

/** The scored view. Only ever rendered when `days` is non-empty. */
function Measured({ bundle }: { bundle: LoadedBundle }) {
  const { workspace, competitors, prompts, days, source } = bundle;
  const measured = source === "live";

  const window = days.slice(-WINDOW);
  const latest = window[window.length - 1];
  const first = window[0];
  const since = `vs ${window.length}d ago`;

  const score = visibilityScore(latest.results);
  const presence = presenceRate(latest.results);
  const citations = citationRate(latest.results);
  const rank = averageRank(latest.results);
  const firstRank = averageRank(first.results);
  // Rank improves as it falls, so invert the delta for colouring.
  const rankDelta = rank !== null && firstRank !== null ? round1(firstRank - rank) : 0;

  // Which surfaces these four numbers were actually computed from. A live scan
  // reaches Claude alone — 8% of the weighted market — and the score must say
  // so on its own tile rather than in a footnote nobody reads.
  const coverage = latestCoverage(window);
  const measuredHere = new Set(coverage.assistants.map((a) => a.id));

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

  return (
    <>
      {/* The KPI strip is one band divided by full-height 1px rules, not four
          cards. DESIGN.md §2.9. */}
      <StatBand columns={4}>
        <Stat
          label={scopedMetricLabel("Visibility score", coverage)}
          value={fmtScore(score)}
          delta={round1(score - visibilityScore(first.results))}
          since={since}
          measured={measured}
          big
        />
        <Stat
          label={scopedMetricLabel("Presence rate", coverage)}
          value={fmtPct(presence)}
          delta={round1(presence - presenceRate(first.results))}
          since={since}
          measured={measured}
        />
        <Stat
          label={scopedMetricLabel("Citation rate", coverage)}
          value={fmtPct(citations)}
          delta={round1(citations - citationRate(first.results))}
          since={since}
          measured={measured}
        />
        <Stat
          label={scopedMetricLabel("Average rank", coverage)}
          value={rank === null ? "—" : `#${fmtScore(rank)}`}
          delta={rankDelta}
          since={since}
          measured={measured}
        />
      </StatBand>
      <CoverageNote coverage={coverage} measured={measured} />

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel
          square
          title="Visibility over time"
          label={`${window.length}d`}
          bleed
          className="lg:col-span-2"
          meta={
            <span className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <Keyline orientation="horizontal" />
                Score
              </span>
              <span className="flex items-center gap-1.5">
                <Keyline orientation="horizontal" color="var(--color-ink-400)" />
                Presence
              </span>
            </span>
          }
        >
          <TrendChart points={trend(window)} />
        </Panel>

        <Panel square title="Share of voice" label="Latest scan" meta={`vs ${competitors.length}`}>
          {competitors.length === 0 ? (
            <p className="t-data-sm text-ink-600">
              No competitors tracked, so there is nothing to compare against.{" "}
              <Link
                href="/app/competitors"
                className="press text-sodium-300 underline underline-offset-4 hover:text-sodium-200"
              >
                Add some
              </Link>
            </p>
          ) : (
            <ol className="flex flex-col gap-3">
              {sov.map((row) => (
                <li key={row.name}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className={`t-data truncate ${
                        row.isBrand ? "text-ink-900" : "text-ink-600"
                      }`}
                    >
                      {row.name}
                    </span>
                    <span className="tnum t-data-sm shrink-0 text-ink-700">
                      {fmtPct(row.share)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-0.5 w-full bg-ink-200">
                    <div
                      className={`h-full ${row.isBrand ? "bg-sodium-300" : "bg-ink-400"}`}
                      style={{ width: `${(row.share / maxShare) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel
          square
          title="Tracked prompts"
          label="Worst first"
          bleed
          className="lg:col-span-2"
          meta={`${rollups.length} prompts × ${coverage.assistants.length}/${ASSISTANTS.length} surfaces`}
        >
          <TableScroll>
            <Table zebra className="min-w-[760px]" caption="Visibility per tracked prompt, worst performing first.">
              <THead>
                <TR height="tight">
                  <TH className="pl-5">Prompt</TH>
                  <TH>Intent</TH>
                  <TH numeric>Score</TH>
                  <TH numeric>Δ</TH>
                  <TH numeric>Rank</TH>
                  <TH>Cited</TH>
                  <TH className="pr-5">By assistant</TH>
                </TR>
              </THead>
              <TBody>
                {rollups.map((r) => {
                  const prompt = promptById.get(r.promptId);
                  return (
                    <TR key={r.promptId} height="tight">
                      <th
                        scope="row"
                        className="max-w-[300px] truncate py-2 pr-3 pl-5 text-left t-data font-normal text-ink-700"
                        title={prompt?.text}
                      >
                        {prompt?.text ?? "Deleted prompt"}
                      </th>
                      <TD className="t-label text-ink-500">
                        {prompt ? intentLabel.get(prompt.intent) : "—"}
                      </TD>
                      <TD numeric className="t-metric-sm">
                        {fmtScore(r.score)}
                      </TD>
                      {/* The direction mark carries the semantic colour and the
                          number does not — a coloured number invites you to read
                          the colour instead of the value. */}
                      <TD numeric>
                        <Delta value={r.delta} />
                      </TD>
                      <TD numeric className="text-ink-600">
                        {r.averageRank === null ? "—" : `#${fmtScore(r.averageRank)}`}
                      </TD>
                      <TD>
                        {/* Cited is a filled Sodium cell; not cited is an empty
                            hairline one. Absence is drawn as emptiness — never a
                            grey dot, never a zero. */}
                        <span
                          role="img"
                          aria-label={r.cited ? "Cited" : "Not cited"}
                          title={r.cited ? "Cited" : "Not cited"}
                          className={`block h-4 w-2 rounded-0 ${
                            r.cited ? "bg-sodium-300" : "border border-ink-250"
                          }`}
                        />
                      </TD>
                      <TD className="pr-5">
                        <div className="flex gap-1">
                          {ASSISTANTS.map((a) => {
                            // "—" means asked and absent. A surface that was
                            // never queried must not borrow that meaning, so it
                            // gets its own mark and its own label: an empty cell
                            // on a Proof hairline. It stays empty because
                            // absence is drawn as emptiness, and it stays cyan
                            // because "we never asked" is a limit we disclose,
                            // not an engine that fell over — the hatch is
                            // reserved for the latter, and a texture on the
                            // qualified cell measurably costs trust in it
                            // (study cited in src/components/CoverageNote.tsx).
                            const asked = measuredHere.has(a.id);
                            const cell = r.byAssistant[a.id];
                            const present = asked && cell && cell.rank !== null;
                            const label = asked
                              ? `${a.label}: ${rankLabel(cell?.rank ?? null)}`
                              : `${a.label}: not measured`;
                            return (
                              <span
                                key={a.id}
                                title={label}
                                aria-label={label}
                                role="img"
                                className={`tnum flex h-5 w-7 items-center justify-center rounded-0 border t-data-sm ${
                                  present
                                    ? "border-sodium-500 bg-sodium-tint text-sodium-100"
                                    : asked
                                      ? "border-ink-250 text-ink-500"
                                      : "border-proof-500/60 text-proof-300"
                                }`}
                              >
                                {present ? cell.rank : ""}
                              </span>
                            );
                          })}
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </TableScroll>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel square title="What to fix" label="Derived" meta={`${recs.length}`}>
            {recs.length === 0 ? (
              <p className="t-data-sm text-ink-600">Nothing flagged in this window.</p>
            ) : (
              <ol className="flex flex-col gap-4">
                {recs.map((rec, i) => (
                  <li
                    key={`${rec.promptId ?? "x"}-${i}`}
                    className="border-l pl-3"
                    style={{ borderColor: severityMark(rec.severity) }}
                  >
                    <p className="t-label text-ink-500">{rec.severity}</p>
                    <p className="t-data mt-1.5 text-ink-900">{rec.title}</p>
                    <p className="t-data-sm mt-1 text-ink-600">{rec.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel square title="Citation sources" label="Latest scan">
            {sources.length === 0 ? (
              <p className="t-data-sm text-ink-600">
                No assistant cited a source in this scan.
              </p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {sources.map((s) => (
                  <li key={s.domain}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span
                        className={`t-data truncate ${
                          s.domain === workspace.domain ? "text-sodium-300" : "text-ink-600"
                        }`}
                      >
                        {s.domain}
                      </span>
                      <span className="tnum t-data-sm shrink-0 text-ink-600">
                        {fmtPct(s.share)}
                      </span>
                    </div>
                    <div className="mt-1 h-px w-full bg-ink-200">
                      <div
                        className={`h-px ${
                          s.domain === workspace.domain ? "bg-sodium-300" : "bg-ink-400"
                        }`}
                        style={{ width: `${(s.share / maxSource) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>

      <footer className="t-micro mt-8 border-t border-ink-250 pt-5 text-ink-600">
        <span className="tnum">
          Window {fmtDate(first.date)} → {fmtDate(latest.date)} ·{" "}
          {latest.results.length} answers in the latest scan
        </span>{" "}
        · scored with the formula published at{" "}
        <Link
          href="/#score"
          className="press text-ink-800 underline decoration-ink-300 underline-offset-4 hover:text-sodium-300"
        >
          cited/#score
        </Link>
      </footer>
    </>
  );
}

/**
 * A 1px left keyline, which is the only place a finding gets colour. The words
 * carry the severity; the rule just sorts the list visually.
 */
function severityMark(s: "critical" | "warning" | "opportunity"): string {
  return s === "critical"
    ? "var(--color-sig-down)"
    : s === "warning"
      ? "var(--color-ink-400)"
      : "var(--color-ink-300)";
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
