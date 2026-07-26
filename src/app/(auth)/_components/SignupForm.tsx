"use client";

import { useActionState } from "react";

import { buttonClass } from "@/components/ui";
import { signupAction, type SignupState } from "@/app/actions/auth";
import FormNotice from "./FormNotice";
import TextField from "./TextField";

const INITIAL: SignupState = { formError: null, fieldErrors: {}, values: {} };

export default function SignupForm({
  destination,
  accountsEnabled,
  minPasswordLength,
}: {
  /** Already validated server-side; re-checked in the action before it is used. */
  destination: string;
  accountsEnabled: boolean;
  minPasswordLength: number;
}) {
  const [state, formAction, pending] = useActionState(signupAction, INITIAL);

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-4">
      <input type="hidden" name="next" value={destination} />

      {state.formError ? (
        <FormNotice alert>{state.formError}</FormNotice>
      ) : null}

      <TextField
        id="name"
        name="name"
        type="text"
        label="Your name"
        autoComplete="name"
        autoFocus
        required
        maxLength={120}
        defaultValue={state.values.name ?? ""}
        error={state.fieldErrors.name}
        disabled={!accountsEnabled}
      />

      <TextField
        id="email"
        name="email"
        type="email"
        label="Work email"
        autoComplete="email"
        required
        maxLength={254}
        defaultValue={state.values.email ?? ""}
        error={state.fieldErrors.email}
        disabled={!accountsEnabled}
      />

      <TextField
        id="password"
        name="password"
        type="password"
        label="Password"
        hint={`${minPasswordLength} characters minimum`}
        autoComplete="new-password"
        required
        minLength={minPasswordLength}
        error={state.fieldErrors.password}
        disabled={!accountsEnabled}
      />

      <TextField
        id="organizationName"
        name="organizationName"
        type="text"
        label="Company or agency"
        hint="Your workspace name"
        autoComplete="organization"
        required
        maxLength={120}
        defaultValue={state.values.organizationName ?? ""}
        error={state.fieldErrors.organizationName}
        disabled={!accountsEnabled}
      />

      <button
        type="submit"
        disabled={pending || !accountsEnabled}
        aria-busy={pending}
        className={buttonClass("primary", "md", "mt-2 w-full")}
      >
        {pending ? "Creating account…" : "Start the trial"}
      </button>
    </form>
  );
}
