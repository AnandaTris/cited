"use client";

import { useFormStatus } from "react-dom";

import { buttonClass, type ButtonVariant } from "@/components/ui";

/**
 * A submit button that says what it is doing. `useFormStatus` reads the state
 * of the enclosing form, so this works inside any ActionForm without wiring.
 *
 * The label changes; the button does not spin, pulse or shimmer. A pending
 * control that animates is telling you it is busy twice.
 *
 * `tone` is kept as the prop name so the ~20 call sites in this segment do not
 * churn; it maps onto the design system's variants. Sodium is licensed for one
 * primary per viewport, which is why the row-level actions on the prompt and
 * competitor lists pass `secondary` and `danger`.
 */

const TONES: Record<"primary" | "secondary" | "danger", ButtonVariant> = {
  primary: "primary",
  secondary: "secondary",
  danger: "danger",
};

export default function SubmitButton({
  label,
  pendingLabel,
  tone = "primary",
  className,
}: {
  label: string;
  pendingLabel?: string;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      aria-busy={pending || undefined}
      className={buttonClass(TONES[tone], "sm", className)}
    >
      {pending ? (pendingLabel ?? "Working…") : label}
    </button>
  );
}
