import type { ReactNode } from "react";

import { cx } from "./cx";

/**
 * Badges and chips.
 *
 * The rule that stops these reading as Bootstrap: semantic colour is applied
 * to type and 1px marks only. There are no filled semantic chips, no coloured
 * alert boxes, and no rounded pills with white text on green. The strongest
 * treatment available is a 1px border over a ~9% tint, which is exactly what
 * `accent`, `up` and `down` do.
 *
 * Radius is 2px. `rounded-full` is for avatars — not buttons, not badges.
 */

export type BadgeTone = "default" | "accent" | "up" | "down" | "quiet";

const TONES: Record<BadgeTone, string> = {
  default: "border-ink-300 text-ink-600",
  accent: "border-sodium-500 bg-sodium-tint text-sodium-300",
  up: "border-sig-up/40 bg-sig-up-tint text-sig-up",
  down: "border-sig-down/40 bg-sig-down-tint text-sig-down",
  quiet: "border-ink-250 text-ink-500",
};

export function Badge({
  tone = "default",
  className,
  children,
  title,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-1 border px-1.5 py-0.5 t-label",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * A chip that is also a control — filters, engine toggles, segmented sets.
 * Exactly one may be `active` at a time; that is the entire budget for the
 * "active/selected" use of Sodium.
 */
export function Chip({
  active = false,
  className,
  children,
  ...rest
}: {
  active?: boolean;
  className?: string;
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        "press inline-flex cursor-pointer items-center gap-1.5 rounded-1 border px-2 py-1 t-ui",
        active
          ? "border-sodium-500 bg-sodium-tint text-sodium-300"
          : "border-ink-250 text-ink-600 hover:border-ink-300 hover:text-ink-900",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * The provenance mark, and the one component in this directory that carries a
 * product rule rather than a visual one: modelled data must never be presented
 * as a measurement.
 *
 * `measured` renders as calm ink. `modelled` renders hatched — the same
 * diagonal hatch the system uses for degraded and rate-limited states —
 * because a simulation is precisely a surface we could not measure. It is
 * deliberately impossible to mistake one for the other at a glance, and
 * deliberately not a colour, so it cannot be misread as good or bad.
 */
export function SourceMark({
  measured,
  className,
  children,
}: {
  measured: boolean;
  className?: string;
  /** Override the label, e.g. "MODELLED · NO SCANS YET". */
  children?: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-1 border px-1.5 py-0.5 t-label",
        measured
          ? "border-ink-300 text-ink-600"
          : "hatch border-ink-300 text-ink-600",
        className,
      )}
    >
      {children ?? (measured ? "Measured" : "Modelled")}
    </span>
  );
}
