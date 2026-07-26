import type { ReactNode } from "react";

import { cx } from "./cx";

/**
 * The only border box in the product.
 *
 * There are zero cards on the landing page — content there is grouped by
 * hairlines and position. The dashboard has panels: `ink-050` fill, one 1px
 * `ink-250` hairline, 4px radius, and no drop shadow ever.
 *
 * What changed in the rebuild: depth is no longer expressed by surface stepping
 * alone. The old ladder stepped by dL 0.025 in OKLCH, which is inside the
 * just-noticeable band on a dark screen, so five nominal steps delivered one
 * apparent surface and every panel read as flat. Panels now carry `.raised` — a
 * 1px inset lit top edge — which separates a surface from its ground instantly
 * and costs one box-shadow. The steps were widened to dL ~0.040 as well, but
 * the lip is doing most of the work.
 *
 * Absorbs the original `src/components/Panel.tsx` API unchanged — `title`,
 * `label`, `meta`, `bleed`, `className` — so the existing callers keep working.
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
   * Which hue, if any, the panel is carrying.
   *
   * `accent` — a Sodium hairline. A measured thing worth one panel per screen.
   * `proof`  — a Proof hairline. A panel about a limit, a caveat, an interval,
   *            or a surface we could not reach. This is the honesty layer, and
   *            giving it a hue rather than a hatch is the point of the rebuild.
   */
  tone?: "default" | "accent" | "proof";
  /** Square the corners. Data is not rounded. */
  square?: boolean;
  /** Suppress the lit top edge. For panels nested inside another panel. */
  flat?: boolean;
  className?: string;
  /** Extra classes for the body wrapper. */
  bodyClassName?: string;
  id?: string;
  children: ReactNode;
}

const PANEL_BORDER = {
  default: "border-ink-250",
  accent: "border-sodium-500",
  proof: "border-proof-500",
} as const;

export function Panel({
  title,
  label,
  meta,
  bleed = false,
  tone = "default",
  square = false,
  flat = false,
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
        !flat && "raised",
        square ? "rounded-0" : "rounded-2",
        PANEL_BORDER[tone],
        className,
      )}
    >
      {hasHeader ? (
        <header
          className={cx(
            "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b px-5 py-3",
            PANEL_BORDER[tone],
          )}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {title ? <h2 className="t-d4 text-ink-900">{title}</h2> : null}
            {label ? (
              <span
                className={cx(
                  "t-label",
                  tone === "proof" ? "text-proof-300" : "text-ink-500",
                )}
              >
                {label}
              </span>
            ) : null}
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
