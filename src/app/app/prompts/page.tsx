import { redirect } from "next/navigation";

import {
  createPromptAction,
  deletePromptAction,
  togglePromptAction,
  updatePromptAction,
} from "@/app/actions/workspace";
import { EmptyState, Input, Panel } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { getUsage } from "@/lib/billing/limits";
import { listPrompts } from "@/lib/db/repositories/prompts";
import { fmtDateLong } from "@/lib/format";
import { ASSISTANTS } from "@/lib/types";

import ActionForm from "../_components/ActionForm";
import { Field, IntentSelect } from "../_components/Field";
import PageHeader, { MetaItem } from "../_components/PageHeader";
import SubmitButton from "../_components/SubmitButton";
import { resolveWorkspaceScope } from "../_lib/active-workspace";

export const metadata = {
  title: "Prompts — Cited",
};

/**
 * Tracked prompts for the active workspace.
 *
 * The usage line is the plan limit counted org-wide, not per workspace — an
 * agency pools its prompts across client workspaces, so the number here is the
 * one that actually gates the next add.
 */
export default async function PromptsPage() {
  const { organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const scope = await resolveWorkspaceScope(organization.id);
  if (!scope.active) redirect("/app/onboarding");

  const workspace = scope.active;
  const [prompts, usage] = await Promise.all([
    listPrompts(workspace.id),
    getUsage(organization.id, { workspaceId: workspace.id }),
  ]);

  const active = prompts.filter((p) => p.active);
  const atLimit = usage?.resources.prompts.atLimit ?? false;

  return (
    <>
      <PageHeader
        kicker={workspace.name}
        title="Prompts"
        meta={
          <>
            <MetaItem label="Tracked">{prompts.length}</MetaItem>
            <MetaItem label="Active">{active.length}</MetaItem>
            <MetaItem label="Answers per scan">
              {active.length * ASSISTANTS.length}
            </MetaItem>
            <MetaItem label="Plan">
              {usage
                ? `${usage.resources.prompts.used}/${usage.resources.prompts.limit} on ${usage.planName}`
                : "—"}
            </MetaItem>
          </>
        }
        aside={
          /* Proof, not the hatch: a plan ceiling is a limit we sold and
             disclosed, and the hatch now means only "something went wrong at
             runtime" (src/components/CoverageNote.tsx has the evidence). */
          atLimit ? (
            <span className="t-label rounded-0 border border-proof-500 bg-proof-tint px-2 py-1 text-proof-300">
              Plan limit reached
            </span>
          ) : null
        }
      />

      <Panel
        square
        title="Add a prompt"
        label="New"
        meta={
          atLimit
            ? "Plan limit reached — pause or delete one, or upgrade."
            : `${usage?.resources.prompts.remaining ?? 0} left`
        }
      >
        <ActionForm action={createPromptAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="workspaceId" value={workspace.id} />
          <Field
            id="new-prompt-text"
            name="text"
            label="Prompt"
            placeholder="best project management software for agencies"
            maxLength={300}
            required
            className="min-w-[280px] flex-1"
          />
          <IntentSelect id="new-prompt-intent" className="w-[150px]" />
          <SubmitButton label="Add" pendingLabel="Adding…" className="h-10" />
        </ActionForm>
        <p className="t-data-sm mt-2 text-ink-500">
          Write it the way a buyer types it, not the way you would write a headline.
        </p>
      </Panel>

      <Panel
        square
        title="Tracked"
        label={`${active.length} active`}
        bleed
        className="mt-6"
        meta={`${prompts.length} total`}
      >
        {prompts.length === 0 ? (
          <div className="p-5">
            <EmptyState label="Nothing tracked">
              A scan needs at least one prompt before it can run. Add the questions
              your buyers actually type — the scheduler picks them up on its next
              pass, without anything else being configured.
            </EmptyState>
          </div>
        ) : (
          <ul>
            {prompts.map((prompt) => (
              <li
                key={prompt.id}
                className={`border-b border-ink-250 px-5 py-3 last:border-0 ${
                  prompt.active ? "" : "bg-ink-050"
                }`}
              >
                <div className="flex flex-wrap items-end gap-2">
                  {/* One form per operation: a single form with several submit
                      buttons could not report each result independently. */}
                  <ActionForm
                    action={updatePromptAction}
                    className="flex min-w-[300px] flex-1 flex-wrap items-end gap-2"
                  >
                    <input type="hidden" name="workspaceId" value={workspace.id} />
                    <input type="hidden" name="promptId" value={prompt.id} />
                    <div className="min-w-[220px] flex-1">
                      <label htmlFor={`text-${prompt.id}`} className="sr-only">
                        Prompt text
                      </label>
                      <Input
                        id={`text-${prompt.id}`}
                        name="text"
                        defaultValue={prompt.text}
                        maxLength={300}
                        required
                      />
                    </div>
                    <IntentSelect
                      id={`intent-${prompt.id}`}
                      defaultValue={prompt.intent}
                      labelled={false}
                      className="w-[130px]"
                    />
                    <SubmitButton
                      label="Save"
                      pendingLabel="Saving…"
                      tone="secondary"
                      className="h-10"
                    />
                  </ActionForm>

                  <ActionForm action={togglePromptAction} className="shrink-0">
                    <input type="hidden" name="workspaceId" value={workspace.id} />
                    <input type="hidden" name="promptId" value={prompt.id} />
                    <SubmitButton
                      label={prompt.active ? "Pause" : "Resume"}
                      pendingLabel="…"
                      tone="secondary"
                      className="h-10"
                    />
                  </ActionForm>

                  <ActionForm action={deletePromptAction} className="shrink-0">
                    <input type="hidden" name="workspaceId" value={workspace.id} />
                    <input type="hidden" name="promptId" value={prompt.id} />
                    <SubmitButton
                      label="Delete"
                      pendingLabel="…"
                      tone="danger"
                      className="h-10"
                    />
                  </ActionForm>
                </div>

                <p className="t-micro mt-2 flex flex-wrap items-baseline gap-x-2 text-ink-500">
                  <span className={prompt.active ? "text-ink-700" : "text-ink-500"}>
                    {prompt.active
                      ? "Active"
                      : "Paused — still counts against the plan limit"}
                  </span>
                  <span aria-hidden>·</span>
                  <span className="tnum">added {fmtDateLong(prompt.createdAt)}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
