"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";

import { IDLE, type ActionState } from "../_lib/action-state";

/**
 * Every mutation in the signed-in app is one of these: a form bound to a server
 * action, with the action's own message rendered underneath it.
 *
 * Expected failures come back as state rather than exceptions, so a plan-limit
 * message lands next to the button that hit the limit instead of blowing up the
 * segment's error boundary.
 *
 * The message takes the semantic colours on type only — DESIGN.md §2.3 — and
 * never a filled chip: a green box saying "prompt added" is louder than the
 * prompt.
 */
export default function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);

  return (
    <form action={formAction} className={className}>
      {/* display:contents keeps the fieldset out of the layout while still
          disabling every control inside it for the length of the submit. */}
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {/* Always in the DOM so screen readers announce the change; `sr-only`
          takes it out of flow, so an idle form has no empty row under it. */}
      <p
        aria-live="polite"
        className={
          state.status === "idle"
            ? "sr-only"
            : `mt-2 basis-full t-data-sm ${
                state.status === "error" ? "text-sig-down" : "text-sig-up"
              }`
        }
      >
        {state.message}
      </p>
    </form>
  );
}
