"use client";

import { useActionState } from "react";

import { Field, Input } from "@/components/ui";
import { IDLE_KEY, type NewApiKeyState } from "../_lib/action-state";
import SubmitButton from "./SubmitButton";

/**
 * The plaintext key exists in exactly one place: the action's return value,
 * held in this component's state for as long as the page stays mounted. It is
 * never written to the URL, never re-fetched, and gone on the next navigation
 * — which is what the panel below promises.
 *
 * That panel is the loudest object in the signed-in product, and deliberately.
 * It is the only place that spends both of the system's emphasis devices at
 * once: a Sodium hairline (DESIGN.md §2.6) *and* the diagonal hatch the system
 * otherwise reserves for degraded surfaces. Everything else on this screen is
 * recoverable by reloading; this is not, and it should not look like it is.
 */
export default function NewApiKeyForm({
  action,
}: {
  action: (state: NewApiKeyState, formData: FormData) => Promise<NewApiKeyState>;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE_KEY);

  return (
    <div>
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <fieldset disabled={pending} className="contents">
          <Field htmlFor="api-key-name" label="Label" className="min-w-[220px] flex-1">
            <Input
              id="api-key-name"
              name="name"
              placeholder="reporting-cron"
              maxLength={60}
              aria-describedby="api-key-name-note"
            />
          </Field>
          <SubmitButton label="Create key" pendingLabel="Creating…" className="h-10" />
        </fieldset>
      </form>

      <p id="api-key-name-note" className="t-data-sm mt-2 text-ink-500">
        What this key is for, so an audit can tell two of them apart.
      </p>

      {state.status === "error" ? (
        <p aria-live="polite" className="t-data-sm mt-3 text-sig-down">
          {state.message}
        </p>
      ) : null}

      {state.status === "ok" && state.secret ? (
        <div
          aria-live="polite"
          className="mt-5 rounded-0 border border-sodium-500 bg-ink-050"
        >
          <p className="hatch t-label border-b border-sodium-500 px-4 py-2.5 text-ink-800">
            Shown once · cannot be recovered
          </p>

          <div className="px-4 py-4">
            {/* The left tick is the system's "selected" mark: an inset 1-2px
                Sodium rule, never a border, so nothing shifts. */}
            <code className="tnum t-data block rounded-0 border border-ink-300 bg-ink-000 px-3 py-2.5 break-all text-ink-900 shadow-[inset_2px_0_0_var(--color-sodium-300)] select-all">
              {state.secret}
            </code>

            <p className="t-prose-sm mt-3 max-w-[76ch] text-ink-700">
              {state.message} Cited stores only its SHA-256 and the prefix{" "}
              <span className="tnum t-data text-ink-900">{state.prefix}</span>, so
              nobody here — including us — can read it back. Close this page without
              copying it and the only way forward is to revoke and reissue.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
