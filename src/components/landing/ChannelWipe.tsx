"use client";

import { useState } from "react";

import { SourceMark, cx } from "@/components/ui";

/**
 * The channel wipe — DESIGN.md §2.8 `03`.
 *
 * Pattern 4: before and after, against a report every visitor already has open.
 * The left state is the GA4 acquisition table a marketer sees today, with one
 * enormous Direct row. The right state is the same thirty days with Direct
 * decomposed.
 *
 * The three blank rows under Direct in the reported state are the point. They
 * are not a rendering fault: they are the system's empty-hairline-cell
 * vocabulary for "not mentioned", used here for "your analytics has no row for
 * this". Absence is a first-class state, so it is drawn rather than described.
 *
 * Both tables are complete and both are read by assistive tech, in order, each
 * with its own caption. The clip is presentation.
 *
 * The wipe runs top to bottom. A left-to-right split on a table puts one
 * state's labels beside the other state's numbers, and every row reads as a
 * contradiction; split horizontally, every visible row is wholly in one state.
 *
 * It self-demonstrates once as it scrolls in (a scroll-driven animation on a
 * registered custom property, so the clip and the indicator cannot
 * desynchronise) and then hands over permanently on the reader's first input.
 * The control is a real `<input type="range">`, which is what makes the artifact
 * work with a keyboard without a single key handler.
 *
 * Every figure here is illustrative and the panel says so in the header. Cited
 * does not yet ship attribution; §04 states that plainly.
 */

interface Row {
  label: string;
  /** Percentage of sessions. null renders the empty-hairline row. */
  value: number | null;
  /** Recovered from Direct by decomposition. Gets the tint and the left tick. */
  recovered?: boolean;
}

const MAX = 71.4;

const BEFORE: readonly Row[] = [
  { label: "Direct", value: 71.4 },
  { label: "", value: null },
  { label: "", value: null },
  { label: "", value: null },
  { label: "Organic search", value: 14.2 },
  { label: "Referral", value: 6.1 },
  { label: "Paid search", value: 3.8 },
  { label: "Email", value: 2.4 },
  { label: "Other", value: 2.1 },
];

const AFTER: readonly Row[] = [
  { label: "Direct · unattributed", value: 35.0, recovered: true },
  { label: "Direct · ChatGPT", value: 22.1, recovered: true },
  { label: "Direct · Perplexity", value: 8.4, recovered: true },
  { label: "Direct · Gemini", value: 5.9, recovered: true },
  { label: "Organic search", value: 14.2 },
  { label: "Referral", value: 6.1 },
  { label: "Paid search", value: 3.8 },
  { label: "Email", value: 2.4 },
  { label: "Other", value: 2.1 },
];

function ChannelTable({
  rows,
  caption,
  head,
}: {
  rows: readonly Row[];
  caption: string;
  head: string;
}) {
  return (
    <div className="bg-ink-050">
      {/* The strip sits above the rows, because the wipe reveals from the top:
        * whatever caption is showing always describes the rows under it. */}
      <p className="flex h-10 items-center overflow-hidden border-b border-ink-250 px-4">
        <span className="truncate t-micro text-ink-600">{caption}</span>
      </p>
      <table className="table-0 w-full table-fixed">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="h-row-base">
            <th scope="col" className="px-4 t-label text-ink-600">
              {head}
            </th>
            <th scope="col" className="w-24 px-4 text-right t-label text-ink-600">
              Sessions
            </th>
            <th scope="col" className="hidden w-[38%] px-4 t-label text-ink-600 sm:table-cell">
              Share
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={`${row.label}-${i}`}
              className={cx("h-row-loose", row.recovered && "bg-sodium-tint")}
              style={
                row.recovered
                  ? { boxShadow: "inset 2px 0 0 var(--color-sodium-300)" }
                  : undefined
              }
            >
              <td className="truncate px-4 t-data text-ink-700">
                {row.value === null ? (
                  <span
                    role="img"
                    aria-label="no row: this traffic is not attributed"
                    className="block h-4 w-2 rounded-0 border border-ink-250"
                  />
                ) : (
                  row.label
                )}
              </td>
              <td className="tnum px-4 text-right t-data text-ink-800">
                {row.value === null ? "" : `${row.value.toFixed(1)}%`}
              </td>
              <td className="hidden px-4 align-middle sm:table-cell">
                {row.value === null ? null : (
                  <span
                    aria-hidden
                    className={cx(
                      "block h-0.5 rounded-0",
                      row.recovered ? "bg-sodium-300" : "bg-ink-400",
                    )}
                    style={{ width: `${(row.value / MAX) * 100}%` }}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ChannelWipe() {
  const [held, setHeld] = useState(false);
  const [value, setValue] = useState(55);

  return (
    <figure
      className="instrument lp-wipe m-0 rounded-0 border border-ink-250 bg-ink-050"
      data-held={held ? "true" : "false"}
      style={{ "--lp-held": `${value}%` } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ink-250 bg-ink-100 px-4 py-2">
        <p className="t-label text-ink-600">Acquisition · session default channel group · 30d</p>
        <SourceMark measured={false}>Illustration · not your data</SourceMark>
      </div>

      <div className="relative">
        <ChannelTable rows={BEFORE} head="Channel" caption="As your analytics reports it" />

        <div className="lp-wipe-after absolute inset-0 overflow-hidden">
          <ChannelTable
            rows={AFTER}
            head="Channel"
            caption="As Cited reconstructs it, same 30 days"
          />
        </div>

        <span
          aria-hidden
          className="lp-wipe-handle pointer-events-none absolute inset-x-0 block h-px bg-sodium-300"
        />
      </div>

      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-ink-250 px-4 py-3">
        <label htmlFor="lp-decompose" className="shrink-0 t-label text-ink-600">
          Decompose
        </label>
        <input
          id="lp-decompose"
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(event) => {
            setHeld(true);
            setValue(Number(event.target.value));
          }}
          aria-valuetext={`${value} percent decomposed`}
          className="lp-wipe-input min-w-[10rem] max-w-[18rem] flex-1"
        />
        <span className="t-micro text-ink-600">
          Above the rule is what Cited reconstructs. Below it is what your analytics reports.
        </span>
      </figcaption>
    </figure>
  );
}
