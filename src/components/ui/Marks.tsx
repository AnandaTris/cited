import type { AssistantId } from "@/lib/types";
import { deltaTone, fmtDelta } from "@/lib/format";

import { cx } from "./cx";
import { SERIES_VAR } from "./series";

/**
 * The instrument's marks — the small non-text objects that carry meaning.
 */

const TONE_COLOR = {
  up: "text-sig-up",
  down: "text-sig-down",
  flat: "text-sig-flat",
} as const;

export type DeltaTone = keyof typeof TONE_COLOR;

/**
 * A 6px direction mark. SVG rather than a text glyph so it is the same size
 * and the same weight in every face and at every zoom level.
 */
export function DirectionMark({
  tone,
  className,
}: {
  tone: DeltaTone;
  className?: string;
}) {
  if (tone === "flat") {
    return (
      <svg
        aria-hidden
        width="7"
        height="6"
        viewBox="0 0 7 6"
        className={cx("shrink-0", TONE_COLOR.flat, className)}
      >
        <rect x="0" y="2.5" width="7" height="1" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden
      width="7"
      height="6"
      viewBox="0 0 7 6"
      className={cx("shrink-0", TONE_COLOR[tone], className)}
    >
      <path
        d={tone === "up" ? "M3.5 0 7 6H0z" : "M3.5 6 0 0h7z"}
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * `▲ 4.2` — the direction mark carries the semantic colour and the number does
 * not. That inversion is the whole difference between a dashboard and an
 * instrument: a coloured number invites you to read the colour instead of the
 * value, and the value is the point.
 */
export function Delta({
  value,
  className,
  children,
}: {
  value: number;
  className?: string;
  /** Trailing context — a confidence interval, a window, a run count. */
  children?: React.ReactNode;
}) {
  const tone = deltaTone(value);
  const spoken = tone === "up" ? "up" : tone === "down" ? "down" : "unchanged";

  return (
    <span className={cx("inline-flex items-baseline gap-1.5", className)}>
      <DirectionMark tone={tone} className="translate-y-[-1px]" />
      <span className="sr-only">{spoken}</span>
      <span className="tnum t-metric-sm text-ink-800">{fmtDelta(value)}</span>
      {children}
    </span>
  );
}

/**
 * One cell of the answer tape — the product's signature glyph, used in the
 * hero, in the matrix and in the worklist so the reader learns it once.
 *
 * Three states, no legend needed after five seconds of watching:
 *   cited     solid Sodium        the model linked your domain
 *   mentioned Sodium hairline     named, but cited someone else
 *   absent    empty hairline cell not mentioned at all
 *
 * Absence is a first-class reading and gets the emptiest possible mark. Never
 * a grey dot, never a zero, never a red X — on a dense grid, emptiness is the
 * most legible thing there is.
 */
export type TapeState = "cited" | "mentioned" | "absent";

const TAPE_STATE: Record<TapeState, string> = {
  cited: "bg-sodium-300",
  mentioned: "border border-sodium-500",
  absent: "border border-ink-250",
};

export function TapeCell({
  state,
  className,
}: {
  state: TapeState;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx("block h-4 w-2 rounded-0", TAPE_STATE[state], className)}
    />
  );
}

/**
 * A run of tape cells. Labelled as a whole rather than per cell — forty
 * individually-labelled squares is not an accessible chart, it is a denial of
 * service on a screen reader.
 */
export function Tape({
  cells,
  label,
  className,
}: {
  cells: readonly TapeState[];
  /** Spoken summary, e.g. "ChatGPT: cited in 17 of 40 runs". */
  label: string;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cx("inline-flex items-center gap-0.5", className)}
    >
      {cells.map((state, i) => (
        <TapeCell key={i} state={state} />
      ))}
    </span>
  );
}

/**
 * The 2x12 series keyline that prefixes an engine name, and the 8x2 form used
 * in a legend. Two pixels of colour is the entire budget for identifying a
 * series — the name does the rest of the work.
 */
export function Keyline({
  assistant,
  color,
  orientation = "vertical",
  className,
}: {
  assistant?: AssistantId;
  /** Any CSS colour. Defaults to Sodium — i.e. "your brand". */
  color?: string;
  orientation?: "vertical" | "horizontal";
  className?: string;
}) {
  const fill = assistant ? SERIES_VAR[assistant] : (color ?? "var(--color-sodium-300)");

  return (
    <span
      aria-hidden
      style={{ background: fill }}
      className={cx(
        "block shrink-0 rounded-0",
        orientation === "vertical" ? "h-3 w-0.5" : "h-0.5 w-2",
        className,
      )}
    />
  );
}

/**
 * Sentiment renders as a 2x12 tick, not a badge. Same reasoning as the delta:
 * the colour annotates, it does not fill.
 */
export function SentimentTick({
  sentiment,
  className,
}: {
  sentiment: "positive" | "neutral" | "negative";
  className?: string;
}) {
  const color =
    sentiment === "positive"
      ? "var(--color-sig-up)"
      : sentiment === "negative"
        ? "var(--color-sig-down)"
        : "var(--color-sig-flat)";

  return (
    <span
      role="img"
      aria-label={`${sentiment} sentiment`}
      style={{ background: color }}
      className={cx("block h-3 w-0.5 shrink-0 rounded-0", className)}
    />
  );
}

/**
 * Degraded, rate-limited or stale — something that WENT WRONG at runtime.
 *
 * Still a hatch rather than a hue, and still not red: a red engine column would
 * read as "your visibility collapsed" when what happened is that we could not
 * ask. This is the accidental kind of gap.
 *
 * For the kind we chose and disclosed — an unqueried surface, a modelled run, a
 * roadmap item — use `Limit` below. Separating the two is what lets the honesty
 * layer be loud without every screen looking broken.
 */
export function Degraded({
  label,
  detail,
  className,
}: {
  label: string;
  detail?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "hatch flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-ink-300 px-3 py-2 rounded-0",
        className,
      )}
    >
      <span className="t-label text-ink-600">{label}</span>
      {detail ? <span className="t-data-sm text-ink-600">{detail}</span> : null}
    </div>
  );
}

/**
 * A limit this product chose, disclosed, and is not hiding.
 *
 * "Not queried." "Modelled." "Not shipped." "UNVERIFIED." "95% interval."
 * Everything the category's incumbents structurally cannot print, and which
 * this product's entire wedge depends on printing.
 *
 * It is set in Proof and it is meant to be seen. The previous system rendered
 * all of this as grey text behind a grey hatch, which was the wrong trade: it
 * protected against "looks like an error" by making the differentiator the
 * least visible thing on the page. Cyan is outside the up/down vocabulary, so
 * it carries "we could not ask" without ever carrying "you lost".
 */
export function Limit({
  label,
  detail,
  className,
}: {
  label: React.ReactNode;
  detail?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-0 border border-proof-500 bg-proof-tint px-3 py-2",
        className,
      )}
    >
      <span className="flex items-center gap-2 t-label text-proof-300">
        <span aria-hidden className="block h-1.5 w-1.5 shrink-0 bg-proof-300" />
        {label}
      </span>
      {detail ? <span className="t-data-sm text-ink-600">{detail}</span> : null}
    </div>
  );
}

/**
 * The empty cell. Not mentioned, and saying so by saying nothing.
 */
export function AbsentCell({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="not mentioned"
      className={cx("block h-4 w-2 rounded-0 border border-ink-300", className)}
    />
  );
}
