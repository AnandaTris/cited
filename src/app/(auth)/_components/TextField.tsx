import type { ComponentPropsWithoutRef } from "react";

import { inputClass } from "@/components/ui";

/**
 * One labelled input with its error wired up.
 *
 * The error is announced (`role="alert"`), pointed at from the input
 * (`aria-describedby`) and marked on it (`aria-invalid`), so a screen reader
 * hears the problem when it appears and again when the field is focused.
 *
 * The control is the design system's `inputClass` — 40px, 2px radius, ink-150
 * fill on an ink-250 hairline, mono at `t-ui`. An invalid field gains a 1px
 * inset `sig-down` ring: DESIGN.md §2.3 allows semantic colour on 1px marks and
 * on type, which is exactly this ring and the message beneath it. The ring is
 * inset rather than a border so the field does not shift, and the global focus
 * ring — defined after Tailwind in globals.css — replaces it while focused.
 */
export default function TextField({
  id,
  label,
  hint,
  error,
  ...input
}: Omit<ComponentPropsWithoutRef<"input">, "id" | "className"> & {
  id: string;
  label: string;
  /** Static guidance, e.g. a length requirement. */
  hint?: string;
  error?: string;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter((value): value is string => value !== null)
    .join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor={id} className="t-label text-ink-500">
          {label}
        </label>
        {hint ? (
          <span id={hintId} className="t-micro text-ink-500">
            {hint}
          </span>
        ) : null}
      </div>

      <input
        id={id}
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy.length > 0 ? describedBy : undefined}
        className={`${inputClass} h-10 ${
          error ? "shadow-[inset_0_0_0_1px_var(--color-sig-down)]" : ""
        }`.trimEnd()}
      />

      {error ? (
        <p id={errorId} role="alert" className="t-data-sm text-sig-down">
          {error}
        </p>
      ) : null}
    </div>
  );
}
