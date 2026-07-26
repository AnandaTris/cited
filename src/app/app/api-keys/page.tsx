import { redirect } from "next/navigation";

import {
  EmptyState,
  Panel,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
} from "@/components/ui";
import { createApiKeyAction, revokeApiKeyAction } from "@/app/actions/workspace";
import { requireUser } from "@/lib/auth/current-user";
import { listApiKeys } from "@/lib/db/repositories/apiKeys";
import { fmtDateLong } from "@/lib/format";

import ActionForm from "../_components/ActionForm";
import NewApiKeyForm from "../_components/NewApiKeyForm";
import PageHeader, { MetaItem } from "../_components/PageHeader";
import SubmitButton from "../_components/SubmitButton";
import { isoDay } from "../_lib/dates";

export const metadata = {
  title: "API keys — Cited",
};

/**
 * Keys are organization-scoped, not workspace-scoped: one key reads every
 * workspace the subscription pays for.
 *
 * Only the prefix and the SHA-256 are stored. The plaintext is returned once by
 * createApiKeyAction and held in the form's client state until the next
 * navigation — there is no route that can show it again. NewApiKeyForm is where
 * that moment is drawn, and it is the loudest object in the product.
 */
export default async function ApiKeysPage() {
  const { organization } = await requireUser();
  if (!organization) redirect("/app/onboarding");

  const keys = await listApiKeys(organization.id);
  const live = keys.filter((k) => k.revokedAt === null);

  return (
    <>
      <PageHeader
        kicker={organization.name}
        title="API keys"
        lead={
          <>
            Bearer tokens for <span className="tnum t-data">/api/v1</span>. They read
            the same numbers this dashboard renders, including the field that says
            whether a scan was live or modelled.
          </>
        }
        meta={
          <>
            <MetaItem label="Live">{live.length}</MetaItem>
            <MetaItem label="Total issued">{keys.length}</MetaItem>
            <MetaItem label="Scope">whole organization</MetaItem>
            <MetaItem label="Stored">SHA-256 + prefix</MetaItem>
          </>
        }
      />

      <Panel square title="Create a key" label="New">
        <NewApiKeyForm action={createApiKeyAction} />
      </Panel>

      <Panel square title="Keys" label={`${keys.length}`} bleed className="mt-6">
        {keys.length === 0 ? (
          <div className="p-5">
            <EmptyState label="No keys">
              Nothing has been issued for {organization.name}. A key is shown exactly
              once, when it is created — there is no route that can read one back.
            </EmptyState>
          </div>
        ) : (
          <TableScroll>
            <Table
              zebra
              className="min-w-[700px]"
              caption="API keys for this organization, newest first."
            >
              <THead>
                <TR height="tight">
                  <TH className="pl-5">Label</TH>
                  <TH>Prefix</TH>
                  <TH>Created</TH>
                  <TH>Last used</TH>
                  <TH className="pr-5 text-right">Status</TH>
                </TR>
              </THead>
              <TBody>
                {keys.map((key) => (
                  <TR key={key.id} height="loose">
                    <th
                      scope="row"
                      className="max-w-[220px] truncate py-2 pr-3 pl-5 text-left t-data font-normal text-ink-900"
                    >
                      {key.name}
                    </th>
                    <TD className="tnum text-ink-700">{key.prefix}…</TD>
                    <TD className="tnum text-ink-600">
                      {fmtDateLong(isoDay(key.createdAt) ?? key.createdAt)}
                    </TD>
                    <TD className="tnum text-ink-600">
                      {key.lastUsedAt
                        ? fmtDateLong(isoDay(key.lastUsedAt) ?? key.lastUsedAt)
                        : "Never"}
                    </TD>
                    <TD className="pr-5 text-right">
                      {key.revokedAt ? (
                        <span className="t-label tnum text-ink-500">
                          Revoked {fmtDateLong(isoDay(key.revokedAt) ?? key.revokedAt)}
                        </span>
                      ) : (
                        <ActionForm
                          action={revokeApiKeyAction}
                          className="flex flex-wrap items-center justify-end gap-2"
                        >
                          <input type="hidden" name="keyId" value={key.id} />
                          <SubmitButton
                            label="Revoke"
                            pendingLabel="Revoking…"
                            tone="danger"
                          />
                        </ActionForm>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableScroll>
        )}
      </Panel>

      <p className="t-data-sm mt-6 max-w-[70ch] text-ink-600">
        Revoking is immediate and cannot be undone. A revoked key stays listed so an
        audit can tell &ldquo;we rotated it&rdquo; from &ldquo;it was never
        created&rdquo;.
      </p>
    </>
  );
}
