import type { ReactNode } from "react";

import { cx } from "./cx";

/**
 * The only border box in the product.
 *
 * There are zero cards on the landing page — content there is grouped by
 * hairlines and position. The dashboard has panels: `ink-050` fill, one 1px
 * `ink-250` hairline, 4px radius, and no shadow ever. Depth in this system is
 * expressed by stepping the surface (000 -> 050 -> 100 -> 150 -> 200) plus a
 * hairline, the way Linear and Raycast do it. A drop shadow here would be the
 * single loudest wrong note.
 *
 * Absorbs the original `src/components/Panel.tsx` API unchanged — `title`,
 * `label`, `meta`, `bleed`, `className` — so the eight existing callers keep
 * working while pages migrate.
 */
export interface PanelProps {
  /** Panel title, set in Newsreader at `d4`. */
  title?: ReactNode;
  /** Small uppercase mono kicker next to the title. */
  label?: ReactNode;
  /** Right-aligned header content — legends, counts, units. */
  meta?: ReactNode;
  /** Let the body run edge to edge (tables, charts). */
  bleed?: boolean;
  /**
   * Accent treatment. `accent` gives the panel a Sodium hairline — the entire
   * emphasis vocabulary, and worth spending on at most one panel per screen.
   */
  tone?: "default" | "accent";
  /** Square the corners. Data is not rounded. */
  square?: boolean;
  className?: string;
  /** Extra classes for the body wrapper. */
  bodyClassName?: string;
  id?: string;
  children: ReactNode;
}

export function Panel({
  title,
  label,
  meta,
  bleed = false,
  tone = "default",
  square = false,
  className,
  bodyClassName,
  id,
  children,
}: PanelProps) {
  const hasHeader = Boolean(title || label || meta);

  return (
    <section
      id={id}
      className={cx(
        "border bg-ink-050",
        square ? "rounded-0" : "rounded-2",
        tone === "accent" ? "border-sodium-500" : "border-ink-250",
        className,
      )}
    >
      {hasHeader ? (
        <header
          className={cx(
            "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b px-5 py-3",
            tone === "accent" ? "border-sodium-500" : "border-ink-250",
          )}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {title ? <h2 className="t-d4 text-ink-900">{title}</h2> : null}
            {label ? <span className="t-label text-ink-500">{label}</span> : null}
          </div>
          {meta ? (
            <div className="t-data-sm text-ink-600 tnum">{meta}</div>
          ) : null}
        </header>
      ) : null}
      <div className={cx(bleed ? undefined : "p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export default Panel;
