import Link from "next/link";

import { cx } from "@/components/ui";
import { coverageOf } from "@/lib/coverage";
import { MAX_PUBLIC_PROMPTS } from "@/lib/scan/public-grader";
import { ASSISTANTS, type AnswerResult } from "@/lib/types";

/**
 * The Record — DESIGN.md §2.8 `02`.
 *
 * A full-bleed 64px marquee, the only ambient motion on the page, pausing on
 * hover and on focus-within, every entry a real link.
 *
 * §2.8 specifies this band as the public drift index. **That index is not
 * published yet** (ROADMAP.md), so filling the marquee with dated drift events
 * would be the exact failure this product exists to avoid: a fabrication
 * moving at 28 seconds a cycle across the top of the page.
 *
 * So the band carries the evidence the product is actually built on, each entry
 * with its source and its verification status, including the entry that admits
 * the drift index has not shipped. Ambient motion that is *not* decoration —
 * it is the bibliography of a product called Cited, and a competitor cannot
 * screenshot it because most of it is an admission.
 */

interface Entry {
  /** Who says so. */
  source: string;
  /** What they say, compressed to a marquee line. */
  claim: string;
  /** How much weight it carries. Never omitted. */
  status: string;
  href: string;
  external?: boolean;
}

/**
 * The two entries about Cited itself are derived, not typed. A marquee that
 * hardcodes "1 of 6" is a marquee that will one day be wrong at 28 seconds a
 * cycle, which is a strange way to run a page about not overstating coverage.
 */
const QUERYABLE = ASSISTANTS.filter((assistant) => assistant.queryable);
const SCANNER_COVERAGE = coverageOf(
  QUERYABLE.map<AnswerResult>((assistant) => ({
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

const ENTRIES: readonly Entry[] = [
  {
    source: "SparkToro",
    claim: "two identical prompts return the same brand list under 1 time in 100",
    status: "n=2,961 prompts · 600 volunteers · published method",
    href: "#method",
  },
  {
    source: "TapClicks",
    claim: "70.6% of AI-driven traffic arrives with no referrer and is filed as Direct",
    status: "n=446,000 visits · unverified, single source",
    href: "https://www.tapclicks.com/blog/how-to-track-ai-referral-traffic-and-fix-your-marketing-attribution-in-2026",
    external: true,
  },
  {
    source: "Cited scanner",
    claim: `queries ${QUERYABLE.map((a) => a.label).join(", ")}, and reports every other surface as unqueried`,
    status: `${QUERYABLE.length} of ${ASSISTANTS.length} surfaces · ${Math.round(
      SCANNER_COVERAGE.fraction * 100,
    )}% of weighted answer volume`,
    href: "#surfaces",
  },
  {
    source: "Visibility score",
    claim: "the formula is published and reproducible from the raw answers",
    status: "arithmetic, not a proprietary index",
    href: "#score",
  },
  {
    source: "Free grader",
    claim: `all ${MAX_PUBLIC_PROMPTS} prompt templates are printed verbatim before you run them`,
    status: "no account · nothing stored",
    href: "/scan",
  },
  {
    source: "Drift index",
    claim: "not published yet, and it will ship with its control prompt set disclosed",
    status: "roadmap · stated rather than implied",
    href: "#method",
  },
  {
    source: "Modelled data",
    claim: "labelled modelled on every screen and in the API's data_source object",
    status: "scans.source is live or modelled, never null",
    href: "#method",
  },
];

/**
 * One entry.
 *
 * The claim used to be set in `t-label` — 11px, uppercase, +0.09em tracked mono
 * — as were the other six. That put 214 words of running prose in the least
 * readable setting available anywhere in the system, and it was the single
 * largest contributor to the page's 11px-uppercase word count. Uppercase
 * tracked micro-type is a device for labels of two or three words; a
 * thirteen-word clause set that way is unreadable at a glance and doubly so
 * while it is moving.
 *
 * So: the source stays a label, because it is one. The claim is sentence-case
 * `t-data`. The status — which is provenance, and the reason this band exists —
 * carries Proof.
 */
function EntryLine({ entry, muted = false }: { entry: Entry; muted?: boolean }) {
  const body = (
    <>
      <span className="t-label text-ink-800 group-hover:text-sodium-300">{entry.source}</span>
      <span aria-hidden className="block h-3 w-px shrink-0 bg-ink-300" />
      <span className="t-data text-ink-700 group-hover:text-ink-900">{entry.claim}</span>
      <span className="t-data-sm text-proof-300">{entry.status}</span>
      {entry.external ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </>
  );

  const className = cx(
    "group press flex shrink-0 items-center gap-3 whitespace-nowrap",
    "focus-visible:rounded-1",
  );

  if (entry.external) {
    return (
      <a
        href={entry.href}
        target="_blank"
        rel="noreferrer"
        className={className}
        tabIndex={muted ? -1 : undefined}
      >
        {body}
      </a>
    );
  }

  if (entry.href.startsWith("#")) {
    return (
      <a href={entry.href} className={className} tabIndex={muted ? -1 : undefined}>
        {body}
      </a>
    );
  }

  return (
    <Link href={entry.href} className={className} tabIndex={muted ? -1 : undefined}>
      {body}
    </Link>
  );
}

function Run({ muted = false }: { muted?: boolean }) {
  return (
    <ul
      aria-hidden={muted || undefined}
      className="flex shrink-0 items-center gap-10 pr-10"
    >
      {ENTRIES.map((entry) => (
        <li key={`${muted ? "b" : "a"}-${entry.source}`} className="shrink-0">
          <EntryLine entry={entry} muted={muted} />
        </li>
      ))}
    </ul>
  );
}

export default function RecordTape() {
  return (
    <section
      id="record"
      aria-label="The record"
      className="instrument raised rounded-0 border-y border-ink-250 bg-ink-100"
    >
      <div className="flex h-16 items-stretch">
        <p className="flex shrink-0 items-center gap-3 border-r border-ink-250 px-5">
          {/* The one place a pulsing dot is allowed: this band is the only thing
            * on the page that is genuinely running, and the dot says so. Opacity
            * only, 2.4s, so it reads as "live" and not as an alarm. */}
          <span aria-hidden className="animate-live block h-2 w-2 shrink-0 bg-sodium-300" />
          <span className="t-label text-ink-600">The record</span>
        </p>
        <div className="flex min-w-0 flex-1 items-center overflow-hidden">
          {/* Two identical runs, translated by half the pair's width: the loop
            * has no seam and the duplicate is hidden from assistive tech. */}
          <div className="animate-tape flex w-max items-center pl-10">
            <Run />
            <Run muted />
          </div>
        </div>
      </div>
    </section>
  );
}
