import type { ReactNode } from "react";

import { cx } from "./cx";
import { Delta } from "./Marks";

/**
 * One number, with what it is made of.
 *
 * Cited is a measuring instrument that publishes its own error bars, so a
 * metric without a run count and an interval beside it is a design bug, not a
 * copy omission. `ci` and `runs` are therefore first-class props rather than
 * something a page remembers to append — and `measured` is here so a modelled
 * figure can never be typeset identically to a measured one.
 *
 * Values arrive pre-formatted. Formatting lives in src/lib/format.ts so a
 * score reads the same in a headline, a table cell and a tooltip; a primitive
 * that called `.toFixed()` itself would be a second source of truth.
 */
export interface StatProps {
  label: ReactNode;
  /** Pre-formatted. Use fmtScore / fmtPct from @/lib/format. */
  value: ReactNode;
  /** Change against `since`. Renders as a coloured mark with an ink number. */
  delta?: number;
  /** Confidence interval, without the sign: "6.1" renders as "±6.1". */
  ci?: string;
  /** Runs behind the figure. */
  runs?: number;
  /** What the delta is measured against, e.g. "vs 28d ago". */
  since?: ReactNode;
  /**
   * Pass `false` for modelled numbers. Omit only when provenance genuinely
   * does not apply — not to save a prop.
   */
  measured?: boolean;
  size?: "lg" | "xl";
  className?: string;
  /** A 28px sparkline, or nothing. */
  children?: ReactNode;
}

export function Stat({
  label,
  value,
  delta,
  ci,
  runs,
  since,
  measured,
  size = "lg",
  className,
  children,
}: StatProps) {
  const hasFooter = delta !== undefined || ci || runs !== undefined || since;

  return (
    <div className={cx("flex flex-col gap-2 px-5 py-4", className)}>
      <p className="t-label text-ink-500">{label}</p>

      <p
        className={cx(
          "tnum text-ink-900",
          size === "xl" ? "t-metric-xl" : "t-metric-lg",
        )}
      >
        {value}
      </p>

      {hasFooter ? (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {delta !== undefined ? <Delta value={delta} /> : null}
          {ci ? <span className="tnum t-data-sm text-ink-500">±{ci}</span> : null}
          {since ? <span className="t-data-sm text-ink-500">{since}</span> : null}
        </p>
      ) : null}

      {/* ink-600 (5.8:1), not the ink-500 used for the interval above it.
        * ink-500 is licensed only for information that is duplicated or
        * non-essential; the run count and the provenance of the number are
        * neither, and "Modelled" in particular must never be the faintest
        * thing in the cell. */}
      {runs !== undefined || measured !== undefined ? (
        <p className="flex flex-wrap items-baseline gap-x-2 t-micro text-ink-600">
          {runs !== undefined ? <span className="tnum">{runs} runs</span> : null}
          {measured !== undefined ? (
            <span>{measured ? "Measured" : "Modelled"}</span>
          ) : null}
        </p>
      ) : null}

      {children}
    </div>
  );
}

/**
 * The KPI strip. Not cards — one band, divided into cells by 1px vertical
 * rules that run the full height. The rules come from the grid gap rather than
 * per-cell borders, so the outer edges stay clean and nothing double-draws.
 */
export function StatBand({
  columns = 4,
  className,
  children,
}: {
  /** Desktop cell count. Collapses to 2 under 900px and 1 under 480px. */
  columns?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx("hairline-grid", className)}
      style={{ "--cols": columns } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

export default Stat;
