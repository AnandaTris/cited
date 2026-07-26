import { redirect } from "next/navigation";

import { createWorkspaceAction, updateWorkspaceAction } from "@/app/actions/workspace";
import { Panel } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { getUsage } from "@/lib/billing/limits";
import { fmtDateLong } from "@/lib/format";

import ActionForm from "../_components/ActionForm";
import { Field } from "../_components/Field";
import PageHeader, { MetaItem } from "../_components/PageHeader";
import SubmitButton from "../_components/SubmitButton";
import { resolveWorkspaceScope } from "../_lib/active-workspace";

export const metadata = {
  title: "Settings — Cited",
};

/**
 * Workspace settings. Brand and domain are the two strings every scan is
 * matched against, so changing them changes what future scans mean — past
 * scans keep whatever they measured at the time.
 */
export default async function SettingsPage() {
  const { user, organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const scope = await resolveWorkspaceScope(organization.id);
  if (!scope.active) redirect("/app/onboarding");

  const workspace = scope.active;
  const usage = await getUsage(organization.id, { workspaceId: workspace.id });
  const canAddWorkspace = usage ? !usage.resources.workspaces.atLimit : false;

  return (
    <>
      <PageHeader
        kicker={organization.name}
        title="Settings"
        meta={
          <>
            <MetaItem label="Workspace">{workspace.name}</MetaItem>
            <MetaItem label="Created">{fmtDateLong(workspace.createdAt)}</MetaItem>
            <MetaItem label="Your role">{organization.role}</MetaItem>
            <MetaItem label="Workspaces">
              {usage
                ? `${usage.resources.workspaces.used}/${usage.resources.workspaces.limit} on ${usage.planName}`
                : "—"}
            </MetaItem>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Panel
          square
          title="Workspace"
          label={workspace.name}
          meta={`Created ${fmtDateLong(workspace.createdAt)}`}
        >
          <ActionForm action={updateWorkspaceAction} className="flex flex-col gap-4">
            <input type="hidden" name="workspaceId" value={workspace.id} />
            <Field
              id="set-name"
              name="name"
              label="Workspace name"
              defaultValue={workspace.name}
              maxLength={80}
              required
            />
            <Field
              id="set-brand"
              name="brand"
              label="Brand"
              defaultValue={workspace.brand}
              hint="The string we look for in an assistant's answer. Past scans keep the name they were scored against."
              maxLength={80}
              required
            />
            <Field
              id="set-domain"
              name="domain"
              label="Domain"
              defaultValue={workspace.domain}
              hint="Separates a citation of your own page from a mention of your name."
              maxLength={253}
              required
            />
            <Field
              id="set-category"
              name="category"
              label="Category"
              defaultValue={workspace.category}
              hint="Used when suggesting prompts. Editing it does not rewrite prompts you already track."
              maxLength={120}
            />
            <div>
              <SubmitButton label="Save changes" pendingLabel="Saving…" />
            </div>
          </ActionForm>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel square title="Account" label="You">
            <dl className="flex flex-col gap-3">
              <Row label="Signed in as">
                <span className="break-all">{user.email}</span>
              </Row>
              <Row label="Organization">{organization.name}</Row>
              <Row label="Your role">{organization.role}</Row>
              <Row label="Workspaces">
                <span className="tnum">
                  {usage
                    ? `${usage.resources.workspaces.used} of ${usage.resources.workspaces.limit} on ${usage.planName}`
                    : "—"}
                </span>
              </Row>
            </dl>
          </Panel>

          <Panel square title="New workspace" label="Add">
            {canAddWorkspace ? (
              <ActionForm action={createWorkspaceAction} className="flex flex-col gap-4">
                <Field id="new-ws-name" name="name" label="Name" maxLength={80} required />
                <Field id="new-ws-brand" name="brand" label="Brand" maxLength={80} required />
                <Field
                  id="new-ws-domain"
                  name="domain"
                  label="Domain"
                  placeholder="example.com"
                  maxLength={253}
                  required
                />
                <Field id="new-ws-category" name="category" label="Category" maxLength={120} />
                <div>
                  <SubmitButton label="Create" pendingLabel="Creating…" />
                </div>
              </ActionForm>
            ) : (
              <p className="t-data-sm text-ink-600">
                {usage
                  ? `The ${usage.planName} plan includes ${usage.resources.workspaces.limit} workspace${
                      usage.resources.workspaces.limit === 1 ? "" : "s"
                    }, and all of them are in use.`
                  : "Workspaces are unavailable — this deployment has no database."}
              </p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-ink-250 pb-3 last:border-0 last:pb-0">
      <dt className="t-label text-ink-500">{label}</dt>
      <dd className="t-data mt-1.5 text-ink-900">{children}</dd>
    </div>
  );
}
