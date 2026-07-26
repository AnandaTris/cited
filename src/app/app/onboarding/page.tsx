import { redirect } from "next/navigation";

import {
  addStarterPromptsAction,
  createCompetitorAction,
  createPromptAction,
  createWorkspaceAction,
  deleteCompetitorAction,
} from "@/app/actions/workspace";
import { ButtonLink, Panel } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { getUsage } from "@/lib/billing/limits";
import { listCompetitors } from "@/lib/db/repositories/competitors";
import { listPrompts } from "@/lib/db/repositories/prompts";
import { ASSISTANTS, PROMPT_INTENTS } from "@/lib/types";

import ActionForm from "../_components/ActionForm";
import { Field, IntentSelect } from "../_components/Field";
import SubmitButton from "../_components/SubmitButton";
import { resolveWorkspaceScope } from "../_lib/active-workspace";
import { starterPrompts } from "../_lib/starter-prompts";

export const metadata = {
  title: "Set up — Cited",
};

/**
 * First run. Two steps, because the second one needs the brand and category
 * from the first: the suggested prompts are templates filled with what the
 * customer just typed, and the page says so rather than implying we researched
 * their market.
 *
 * This is the only screen in the product a customer sees exactly once, which is
 * the one frequency band DESIGN.md §2.7 permits any delight at all — and it
 * still spends none, because a setup form that animates is a setup form that
 * feels slow the second time.
 */
export default async function OnboardingPage() {
  const { organization } = await requireUser();
  if (!organization) redirect("/app");

  const scope = await resolveWorkspaceScope(organization.id);
  const usage = await getUsage(organization.id, { workspaceId: scope.active?.id });

  if (!scope.active) {
    return (
      <div className="mx-auto max-w-[560px]">
        <StepHeading step={1} of={2} title="Create your first workspace" />
        <p className="prose mt-4 text-ink-700">
          A workspace is one brand being measured. Everything else — prompts,
          competitors, scans — hangs off it.
          {usage
            ? ` Your ${usage.planName} plan includes ${usage.resources.workspaces.limit} workspace${
                usage.resources.workspaces.limit === 1 ? "" : "s"
              }.`
            : ""}
        </p>

        <Panel square title="New workspace" label="Step 1" className="mt-6">
          <ActionForm action={createWorkspaceAction} className="flex flex-col gap-4">
            <Field
              id="ws-name"
              name="name"
              label="Workspace name"
              placeholder="Acme"
              hint="What you'll call it in the switcher. Usually the client or brand name."
              maxLength={80}
              required
            />
            <Field
              id="ws-brand"
              name="brand"
              label="Brand"
              placeholder="Acme"
              hint="Exactly as an assistant would write it in an answer. This is the string we look for."
              maxLength={80}
              required
            />
            <Field
              id="ws-domain"
              name="domain"
              label="Domain"
              placeholder="acme.com"
              hint="Used to tell a citation of your own page from a mention of your name."
              maxLength={253}
              required
            />
            <Field
              id="ws-category"
              name="category"
              label="Category"
              placeholder="project management software"
              hint="How a buyer would describe what you sell. It goes verbatim into the suggested prompts."
              maxLength={120}
            />
            <div>
              <SubmitButton label="Create workspace" pendingLabel="Creating…" />
            </div>
          </ActionForm>
        </Panel>
      </div>
    );
  }

  const workspace = scope.active;
  const [competitors, prompts] = await Promise.all([
    listCompetitors(workspace.id),
    listPrompts(workspace.id),
  ]);

  const suggestions = starterPrompts(workspace.brand, workspace.category);
  const tracked = new Set(prompts.map((p) => p.text.toLowerCase()));
  const remaining = suggestions.filter((s) => !tracked.has(s.text.toLowerCase()));

  return (
    <div className="mx-auto max-w-[960px]">
      <StepHeading step={2} of={2} title={`Fill in ${workspace.brand}`} />
      <p className="prose mt-4 text-ink-700">
        A scan asks every active prompt of all {ASSISTANTS.length} assistants. Add the
        prompts your buyers actually type, and the competitors you expect to see named
        beside you.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <Panel
          square
          title="Competitors"
          label="Step 2a"
          meta={
            usage
              ? `${usage.resources.competitors.used} of ${usage.resources.competitors.limit} on ${usage.planName}`
              : undefined
          }
        >
          {competitors.length === 0 ? (
            <p className="t-data-sm text-ink-600">
              None yet. Share of voice needs at least one.
            </p>
          ) : (
            <ul className="mb-5 flex flex-col">
              {competitors.map((competitor) => (
                <li
                  key={competitor.id}
                  className="flex items-center justify-between gap-3 border-b border-ink-250 py-2.5 last:border-0"
                >
                  <span className="min-w-0">
                    <span className="t-data block truncate text-ink-900">
                      {competitor.name}
                    </span>
                    <span className="t-data-sm block truncate text-ink-500">
                      {competitor.domain}
                    </span>
                  </span>
                  <ActionForm action={deleteCompetitorAction} className="shrink-0">
                    <input type="hidden" name="workspaceId" value={workspace.id} />
                    <input type="hidden" name="competitorId" value={competitor.id} />
                    <SubmitButton label="Remove" pendingLabel="…" tone="danger" />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}

          <ActionForm
            action={createCompetitorAction}
            className="mt-5 flex flex-col gap-4 border-t border-ink-250 pt-5"
          >
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <Field
              id="onb-c-name"
              name="name"
              label="Name"
              placeholder="Globex"
              maxLength={80}
              required
            />
            <Field
              id="onb-c-domain"
              name="domain"
              label="Domain"
              placeholder="globex.com"
              maxLength={253}
              required
            />
            <div>
              <SubmitButton label="Add competitor" pendingLabel="Adding…" />
            </div>
          </ActionForm>
        </Panel>

        <Panel
          square
          title="Prompts"
          label="Step 2b"
          meta={
            usage
              ? `${usage.resources.prompts.used} of ${usage.resources.prompts.limit} on ${usage.planName}`
              : undefined
          }
        >
          {remaining.length > 0 ? (
            <div className="mb-6">
              <p className="t-data-sm text-ink-600">
                Suggestions built from the brand and category you entered — templates,
                not research. Edit or delete any of them later.
              </p>
              <ActionForm action={addStarterPromptsAction} className="mt-4">
                <input type="hidden" name="workspaceId" value={workspace.id} />
                <ul className="flex flex-col">
                  {suggestions.map((suggestion, index) =>
                    tracked.has(suggestion.text.toLowerCase()) ? null : (
                      <li key={suggestion.text}>
                        <label className="press flex cursor-pointer items-start gap-3 rounded-0 border border-transparent px-2 py-2 hover:border-ink-250 hover:bg-ink-100">
                          <input
                            type="checkbox"
                            name="index"
                            value={index}
                            defaultChecked
                            className="mt-1 accent-[var(--color-sodium-300)]"
                          />
                          <span className="min-w-0">
                            <span className="t-data block text-ink-900">
                              {suggestion.text}
                            </span>
                            <span className="t-label mt-1 block text-ink-500">
                              {intentLabel(suggestion.intent)}
                            </span>
                          </span>
                        </label>
                      </li>
                    ),
                  )}
                </ul>
                <div className="mt-4">
                  <SubmitButton label="Add selected" pendingLabel="Adding…" />
                </div>
              </ActionForm>
            </div>
          ) : null}

          {prompts.length > 0 ? (
            <ul className="mb-5 flex flex-col gap-2 border-t border-ink-250 pt-5">
              {prompts.map((prompt) => (
                <li key={prompt.id} className="t-data text-ink-600">
                  {prompt.text}
                </li>
              ))}
            </ul>
          ) : null}

          <ActionForm
            action={createPromptAction}
            className="flex flex-col gap-4 border-t border-ink-250 pt-5"
          >
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <Field
              id="onb-p-text"
              name="text"
              label="Your own prompt"
              placeholder="best project management software for agencies"
              maxLength={300}
              required
            />
            <IntentSelect id="onb-p-intent" />
            <div>
              <SubmitButton label="Add prompt" pendingLabel="Adding…" />
            </div>
          </ActionForm>
        </Panel>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-ink-250 pt-5">
        <p className="tnum t-data-sm text-ink-600">
          {prompts.length === 0
            ? "A scan needs at least one prompt before it can run."
            : `${prompts.length} prompt${prompts.length === 1 ? "" : "s"} × ${ASSISTANTS.length} assistants = ${
                prompts.length * ASSISTANTS.length
              } answers per scan.`}
        </p>
        <ButtonLink href="/app" variant="primary" size="md">
          Go to overview
        </ButtonLink>
      </div>
    </div>
  );
}

function StepHeading({ step, of, title }: { step: number; of: number; title: string }) {
  return (
    <div>
      <p className="t-label tnum text-ink-500">
        Setup · step {step} of {of}
      </p>
      <h1 className="t-d2 mt-3 text-ink-900">{title}</h1>
    </div>
  );
}

function intentLabel(id: string): string {
  return PROMPT_INTENTS.find((i) => i.id === id)?.label ?? id;
}
