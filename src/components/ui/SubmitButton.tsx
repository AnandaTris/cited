"use client";

import { useFormStatus } from "react-dom";

import { buttonClass, type ButtonSize, type ButtonVariant } from "./Button";

/**
 * A submit button that says what it is doing.
 *
 * `useFormStatus` reads the state of the enclosing `<form>`, so this drops
 * into any Server Function form without wiring. It is the only reason this
 * file crosses the client boundary — everything else in ui/ is a Server
 * Component.
 *
 * The label changes; the button does not spin, pulse or shimmer. A pending
 * control that animates is telling you it is busy twice.
 */
export default function SubmitButton({
  label,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
}: {
  label: string;
  pendingLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClass(variant, size, className)}
    >
      {pending ? (pendingLabel ?? "Working…") : label}
    </button>
  );
}
