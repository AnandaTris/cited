"use client";

import { useFormStatus } from "react-dom";

import { buttonClass, type ButtonVariant } from "@/components/ui";

/**
 * A submit button for the billing forms.
 *
 * It exists alongside SubmitButton for one reason: a plan card submits the same
 * action from two buttons — monthly and annual — so the button has to carry the
 * `name`/`value` pair that says which one was pressed, and only the pressed one
 * should announce that it is working. `useFormStatus().data` is the submitted
 * FormData, which is how it knows.
 *
 * Client-side only because `useFormStatus` is a hook; it renders inside
 * ActionForm, which owns the state and the error message.
 */

const TONES: Record<"primary" | "secondary", ButtonVariant> = {
  primary: "primary",
  secondary: "secondary",
};

export default function BillingButton({
  label,
  pendingLabel = "Opening Stripe…",
  name,
  value,
  tone = "secondary",
  className,
}: {
  label: string;
  pendingLabel?: string;
  /** Set both to record which button submitted the form. */
  name?: string;
  value?: string;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  const { pending, data } = useFormStatus();
  // An unnamed button is the form's only one, so any pending state is its own.
  const pressed = name === undefined || data?.get(name) === value;
  const busy = pending && pressed;

  return (
    <button
      type="submit"
      name={name}
      value={value}
      aria-busy={busy || undefined}
      className={buttonClass(TONES[tone], "md", className)}
    >
      {busy ? pendingLabel : label}
    </button>
  );
}
