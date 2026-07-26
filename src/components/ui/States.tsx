import type { ReactNode } from "react";

import { cx } from "./cx";

/**
 * Empty, loading and error.
 *
 * These three get real design attention because on a monitoring product they
 * are not edge cases — a workspace created a minute ago has no scans, and that
 * has to render as honest rather than as broken.
 */

/**
 * Empty state. Never an illustration.
 *
 * A hairline panel, a label, one sentence saying what will happen and when,
 * and one action. "No data" is a fact; "no data yet, first scan runs Monday
 * 06:00 UTC, add prompts now and they'll be included" is a product.
 */
export function EmptyState({
  label,
  children,
  action,
  className,
}: {
  label: ReactNode;
  /** One sentence. What happens next, and when. */
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-start gap-3 border border-ink-250 bg-ink-050 px-5 py-6 rounded-0",
        className,
      )}
    >
      <p className="t-label text-ink-500">{label}</p>
      <div className="prose text-ink-700">{children}</div>
      {action}
    </div>
  );
}

/**
 * Loading skeleton: hairline outlines at the correct row height with a solid
 * block where the value will be.
 *
 * There is no shimmer. A shimmer is a tell, and it animates something that
 * appears many times a day — which the frequency test says should not be
 * animated at all.
 */
export function SkeletonRows({
  rows = 5,
  height = "base",
  className,
}: {
  rows?: number;
  height?: "tight" | "base" | "loose";
  className?: string;
}) {
  const h = { tight: "h-row-tight", base: "h-row-base", loose: "h-row-loose" }[
    height
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy
      className={cx("flex flex-col gap-px", className)}
    >
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className={cx(
            "flex items-center border border-ink-250 px-3 rounded-0",
            h,
          )}
        >
          <span className="block h-2 w-24 bg-ink-200" />
        </div>
      ))}
    </div>
  );
}

/**
 * Error state. Hatch, label, and the literal response.
 *
 * Errors here state what happened and what to do. They do not apologise, and
 * they do not get a colour — a red panel for "the engine rate-limited us"
 * would read as "your visibility collapsed", which is a different and much
 * worse claim.
 */
export function ErrorNote({
  label,
  detail,
  action,
  className,
}: {
  label: ReactNode;
  /** The literal engine or server response, unlaundered. */
  detail?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx("border border-ink-300 rounded-0", className)}
      role="alert"
    >
      <div className="hatch border-b border-ink-300 px-4 py-2">
        <p className="t-label text-ink-600">{label}</p>
      </div>
      {detail ? (
        <pre className="overflow-x-auto px-4 py-3 t-data-sm whitespace-pre-wrap text-ink-600">
          {detail}
        </pre>
      ) : null}
      {action ? <div className="px-4 pb-4">{action}</div> : null}
    </div>
  );
}
