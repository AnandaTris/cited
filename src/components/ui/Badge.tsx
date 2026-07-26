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

export type BadgeTone =
  | "default"
  | "accent"
  | "proof"
  | "up"
  | "down"
  | "quiet";

const TONES: Record<BadgeTone, string> = {
  default: "border-ink-300 text-ink-600",
  accent: "border-sodium-500 bg-sodium-tint text-sodium-300",
  // The honesty layer. A limit we chose and disclosed, not a fault we hit.
  proof: "border-proof-500 bg-proof-tint text-proof-300",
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
 * `measured` renders as calm ink. `modelled` now renders in Proof, with a
 * 6px dot, where it used to render as a grey diagonal hatch on grey text.
 *
 * Why that changed. The hatch was chosen so a simulation could not be misread
 * as good or bad, and that reasoning was right — but it made the single most
 * important label in the product the *least* legible thing on the screen. The
 * hatch reads as "disabled" at a glance, and grey-on-grey at 11px meant the
 * one word that separates this product from every competitor was the hardest
 * word on the page to find.
 *
 * Proof solves both halves: it is unmistakably not ink, so it cannot be missed,
 * and cyan is nowhere in the up/down vocabulary, so it still cannot be read as
 * "your visibility collapsed". The hatch survives for genuine runtime
 * degradation — a rate-limited engine, a stale run — which is a different
 * claim: one is a limit we disclose, the other is a thing that went wrong.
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
        "inline-flex items-center gap-1.5 rounded-1 border px-2 py-0.5 t-label",
        measured
          ? "border-ink-300 text-ink-600"
          : "border-proof-500 bg-proof-tint text-proof-300",
        className,
      )}
    >
      <span
        aria-hidden
        className={cx(
          "block h-1.5 w-1.5 shrink-0 rounded-0",
          measured ? "bg-ink-500" : "bg-proof-300",
        )}
      />
      {children ?? (measured ? "Measured" : "Modelled")}
    </span>
  );
}
