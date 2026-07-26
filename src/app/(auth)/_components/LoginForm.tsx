"use client";

import { useActionState } from "react";

import { buttonClass } from "@/components/ui";
import { loginAction, type LoginState } from "@/app/actions/auth";
import FormNotice from "./FormNotice";
import TextField from "./TextField";

const INITIAL: LoginState = { formError: null, fieldErrors: {}, values: {} };

export default function LoginForm({
  destination,
  accountsEnabled,
}: {
  /** Already validated server-side; re-checked in the action before it is used. */
  destination: string;
  accountsEnabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(loginAction, INITIAL);

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-4">
      <input type="hidden" name="next" value={destination} />

      {state.formError ? (
        <FormNotice alert>{state.formError}</FormNotice>
      ) : null}

      <TextField
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        autoFocus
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
        autoComplete="current-password"
        required
        error={state.fieldErrors.password}
        disabled={!accountsEnabled}
      />

      <button
        type="submit"
        disabled={pending || !accountsEnabled}
        aria-busy={pending}
        className={buttonClass("primary", "md", "mt-2 w-full")}
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
