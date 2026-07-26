import Link from "next/link";
import type { ReactNode } from "react";

import { selectWorkspaceAction, signOutAction } from "@/app/actions/workspace";
import { ThemeToggle } from "@/components/ui";
import { requireUser } from "@/lib/auth/current-user";
import { getUsage } from "@/lib/billing/limits";
import { fmtDateLong } from "@/lib/format";

import AppNav from "./_components/AppNav";
import WorkspaceSwitcher from "./_components/WorkspaceSwitcher";
import { isoDay } from "./_lib/dates";
import { resolveWorkspaceScope, type WorkspaceScope } from "./_lib/active-workspace";

export const metadata = {
  title: "Cited — workspace",
};

/**
 * The authenticated shell. `requireUser()` runs here so every page beneath it
 * inherits a resolved session — but it is not the security boundary: the pages
 * re-resolve, and the actions in src/app/actions/workspace.ts check again,
 * because a Server Function can be POSTed without ever rendering this layout.
 *
 * Chrome per DESIGN.md §2.9: a 44px `ink-050` top bar with a hairline bottom,
 * a second hairline-ruled row for the sections, and no max-width beneath them.
 * An instrument uses the whole glass — a centred 1400px column with a dashboard
 * floating in it is a marketing page wearing a product's clothes.
 *
 * Before the first workspace exists there is nothing to navigate between, so
 * the section row is not rendered and onboarding is the only reachable page.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, organization } = await requireUser();

  const scope: WorkspaceScope = organization
    ? await resolveWorkspaceScope(organization.id)
    : { workspaces: [], active: null };

  const usage = organization
    ? await getUsage(organization.id, { workspaceId: scope.active?.id })
    : null;

  const trialEnds =
    organization?.subscriptionStatus === "trialing"
      ? isoDay(organization.trialEndsAt)
      : null;

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-ink-250 bg-ink-050">
        <div className="flex min-h-topbar w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6">
          <Link
            href="/app"
            className="press inline-flex shrink-0 items-baseline gap-1.5 text-ink-900 hover:text-ink-max"
          >
            <span className="t-d4">Cited</span>
            <span aria-hidden className="block size-[3px] bg-sodium-300" />
          </Link>

          {scope.workspaces.length > 0 && scope.active ? (
            <>
              <span aria-hidden className="h-4 w-px shrink-0 bg-ink-250" />
              <WorkspaceSwitcher
                workspaces={scope.workspaces.map((w) => ({ id: w.id, name: w.name }))}
                activeId={scope.active.id}
                action={selectWorkspaceAction}
              />
            </>
          ) : null}

          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
            {usage ? (
              <Link
                href="/app/billing"
                className="press flex items-center gap-2.5 rounded-1 border border-ink-250 px-2.5 py-1 hover:border-ink-300"
                title={`${usage.planName} plan · ${usage.resources.prompts.used} of ${usage.resources.prompts.limit} prompts used`}
              >
                <span className="t-label text-ink-800">{usage.planName}</span>
                <span aria-hidden className="h-3 w-px bg-ink-250" />
                <span className="tnum t-data-sm text-ink-700">
                  {usage.resources.prompts.used}/{usage.resources.prompts.limit}
                  <span className="t-micro ml-1 text-ink-500">prompts</span>
                </span>
                {/* A plan ceiling is a limit we sold and disclosed, not a
                    fault we hit, so it wears Proof rather than the hatch the
                    system keeps for runtime failures. See
                    src/components/CoverageNote.tsx for the evidence: a texture
                    overlay measurably lowers trust in the number it qualifies.
                    Quieter border here (60%) because this chip lives in the top
                    bar and must not outrank the nav. */}
                {usage.resources.prompts.atLimit ? (
                  <span className="t-micro rounded-0 border border-proof-500/60 px-1 text-proof-300">
                    Limit
                  </span>
                ) : null}
                {trialEnds ? (
                  <>
                    <span aria-hidden className="h-3 w-px bg-ink-250" />
                    <span className="tnum t-micro text-ink-600">
                      Trial → {fmtDateLong(trialEnds)}
                    </span>
                  </>
                ) : null}
              </Link>
            ) : null}

            <span
              className="t-data-sm max-w-[22ch] truncate text-ink-600"
              title={user.email}
            >
              {user.email}
            </span>

            <form action={signOutAction}>
              <button
                type="submit"
                className="press t-label cursor-pointer text-ink-500 hover:text-ink-900"
              >
                Sign out
              </button>
            </form>

            <ThemeToggle />
          </div>
        </div>

        {scope.workspaces.length > 0 ? (
          <div className="w-full border-t border-ink-250 px-4 sm:px-6">
            <AppNav />
          </div>
        ) : null}
      </header>

      <main className="w-full flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
