import { redirect } from "next/navigation";

import { createCompetitorAction, deleteCompetitorAction } from "@/app/actions/workspace";
import { EmptyState, Panel } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { getUsage } from "@/lib/billing/limits";
import { listCompetitors } from "@/lib/db/repositories/competitors";

import ActionForm from "../_components/ActionForm";
import { Field } from "../_components/Field";
import PageHeader, { MetaItem } from "../_components/PageHeader";
import SubmitButton from "../_components/SubmitButton";
import { resolveWorkspaceScope } from "../_lib/active-workspace";

export const metadata = {
  title: "Competitors — Cited",
};

/**
 * Competitors are per workspace, and so is their plan limit — unlike prompts,
 * which pool across an organization.
 */
export default async function CompetitorsPage() {
  const { organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const scope = await resolveWorkspaceScope(organization.id);
  if (!scope.active) redirect("/app/onboarding");

  const workspace = scope.active;
  const [competitors, usage] = await Promise.all([
    listCompetitors(workspace.id),
    getUsage(organization.id, { workspaceId: workspace.id }),
  ]);

  const atLimit = usage?.resources.competitors.atLimit ?? false;

  return (
    <>
      <PageHeader
        kicker={workspace.name}
        title="Competitors"
        lead={`The names we count against ${workspace.brand} in share of voice. Only brands listed here are counted — an assistant naming someone else is recorded, but not scored.`}
        meta={
          <>
            <MetaItem label="Tracked">{competitors.length}</MetaItem>
            <MetaItem label="Plan">
              {usage
                ? `${usage.resources.competitors.used}/${usage.resources.competitors.limit} on ${usage.planName}`
                : "—"}
            </MetaItem>
            <MetaItem label="Scope">this workspace</MetaItem>
          </>
        }
        aside={
          /* Proof, not the hatch — same rule as /app/prompts: a disclosed plan
             ceiling is not a failure, and the hatch is now failures only. */
          atLimit ? (
            <span className="t-label rounded-0 border border-proof-500 bg-proof-tint px-2 py-1 text-proof-300">
              Plan limit reached
            </span>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <Panel square title="Tracked" label={`${competitors.length}`} bleed>
          {competitors.length === 0 ? (
            <div className="p-5">
              <EmptyState label="No competitors">
                Share of voice has nothing to compare against until you add one. A
                scan still runs without them; the comparison panel just stays empty
                rather than inventing a field.
              </EmptyState>
            </div>
          ) : (
            <ul>
              {competitors.map((competitor) => (
                <li
                  key={competitor.id}
                  className="flex items-center justify-between gap-4 border-b border-ink-250 px-5 py-3 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="t-data truncate text-ink-900">{competitor.name}</p>
                    <p className="t-data-sm truncate text-ink-500">
                      {competitor.domain}
                    </p>
                  </div>
                  <ActionForm action={deleteCompetitorAction} className="shrink-0">
                    <input type="hidden" name="workspaceId" value={workspace.id} />
                    <input type="hidden" name="competitorId" value={competitor.id} />
                    <SubmitButton label="Remove" pendingLabel="…" tone="danger" />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          square
          title="Add competitor"
          label="New"
          meta={
            atLimit
              ? "Plan limit reached"
              : `${usage?.resources.competitors.remaining ?? 0} left`
          }
        >
          <ActionForm action={createCompetitorAction} className="flex flex-col gap-4">
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <Field
              id="competitor-name"
              name="name"
              label="Name"
              placeholder="Globex"
              hint="Spelled as an assistant would write it — that string is what we match."
              maxLength={80}
              required
            />
            <Field
              id="competitor-domain"
              name="domain"
              label="Domain"
              placeholder="globex.com"
              hint="Lets the citation report tell their pages from yours."
              maxLength={253}
              required
            />
            <div>
              <SubmitButton label="Add competitor" pendingLabel="Adding…" />
            </div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
