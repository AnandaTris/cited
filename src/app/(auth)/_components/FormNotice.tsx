import type { ReactNode } from "react";

/**
 * Form-level message: a failure that belongs to no single field, or a standing
 * notice about the deployment.
 *
 * It carries no hue. DESIGN.md §2.3 spends the semantic colours on deltas and
 * the accent on the one CTA, and gives every refused or degraded state a 6px
 * diagonal hatch plus a label instead. A red panel on a sign-in form reads as
 * "your account is broken" when what actually happened is that a password did
 * not match — the hatch rail says "stop and read" without making that claim.
 *
 * `alert` only when the message appears in response to something the user did —
 * an alert that is there on page load is noise, not information.
 */

const LABELS = {
  critical: "Not accepted",
  warn: "This deployment",
} as const;

export default function FormNotice({
  tone = "critical",
  alert = false,
  label,
  children,
}: {
  tone?: keyof typeof LABELS;
  alert?: boolean;
  /** Overrides the tone's default kicker. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={alert ? "alert" : undefined}
      className="flex rounded-0 border border-ink-300 bg-ink-050"
    >
      <span aria-hidden className="hatch w-2 shrink-0 border-r border-ink-300" />
      <div className="min-w-0 px-4 py-3">
        <p className="t-label text-ink-600">{label ?? LABELS[tone]}</p>
        <div className="t-prose-sm mt-1.5 text-ink-700 [&_a]:text-sodium-300 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-sodium-200">
          {children}
        </div>
      </div>
    </div>
  );
}
