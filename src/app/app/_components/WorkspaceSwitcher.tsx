"use client";

import { useActionState, useRef } from "react";

import { inputClass } from "@/components/ui";
import { IDLE, type ActionState } from "../_lib/action-state";

/**
 * Switching workspace is a mutation, not a link: it writes the preference
 * cookie server-side, which is also where the id is checked against the
 * caller's memberships. Changing the select submits the form.
 *
 * Chrome height, not form height: 28px against the top bar's 44px, so the bar
 * stays dense. It is the design system's control surface at `h-7`.
 */
export default function WorkspaceSwitcher({
  workspaces,
  activeId,
  action,
}: {
  workspaces: { id: string; name: string }[];
  activeId: string;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const form = useRef<HTMLFormElement>(null);

  return (
    <form ref={form} action={formAction} className="flex min-w-0 items-center gap-2">
      <label htmlFor="workspace-switcher" className="sr-only">
        Active workspace
      </label>
      <select
        id="workspace-switcher"
        name="workspaceId"
        defaultValue={activeId}
        disabled={pending || workspaces.length < 2}
        onChange={() => form.current?.requestSubmit()}
        className={`${inputClass} h-7 max-w-[220px] cursor-pointer truncate bg-ink-100 disabled:cursor-default disabled:opacity-100`}
      >
        {workspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </select>
      {state.status === "error" ? (
        <span aria-live="polite" className="t-data-sm text-sig-down">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
