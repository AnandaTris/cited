import { coverageOf, type Coverage } from "./coverage";
import { isDatabaseConfigured } from "./db/client";
import { listCompetitors } from "./db/repositories/competitors";
import { listPrompts } from "./db/repositories/prompts";
import { getScanDays, resolveScanSource } from "./db/repositories/scans";
import {
  getWorkspaceById,
  listWorkspacesForUser,
  userCanAccessWorkspace,
} from "./db/repositories/workspaces";
import type { ScanSource } from "./db/rows";
import { scanMode, type ScanMode } from "./engine";
import type { ScanDay } from "./types";
import { DEMO_WORKSPACE_ID, getWorkspace, type WorkspaceBundle } from "./workspace";

/**
 * The dispatcher every page reads through. Two modes meet here:
 *
 *   DATABASE_URL unset, or the demo workspace → the modelled demo bundle.
 *   DATABASE_URL set                          → Postgres.
 *
 * `source` travels with the data so the UI can label it. Nothing in this file
 * may ever return modelled numbers under a 'live' label; when a workspace has
 * no scans at all the label stays 'modelled', because the one thing we know
 * for certain is that nothing here was measured.
 */

export type BundleSource = "live" | "modelled" | "demo";

export interface LoadedBundle extends WorkspaceBundle {
  source: BundleSource;
}

const HISTORY_DAYS = 90;

export async function loadWorkspaceBundle(workspaceId?: string): Promise<LoadedBundle> {
  if (!isDatabaseConfigured() || !workspaceId || workspaceId === DEMO_WORKSPACE_ID) {
    return demoBundle();
  }
  return (await loadFromDatabase(workspaceId)) ?? demoBundle();
}

/** For callers that would rather 404 than silently fall back to the demo. */
export async function loadWorkspaceBundleOrNull(
  workspaceId: string,
): Promise<LoadedBundle | null> {
  if (workspaceId === DEMO_WORKSPACE_ID) return demoBundle();
  if (!isDatabaseConfigured()) return null;
  return loadFromDatabase(workspaceId);
}

/**
 * null when the user has no workspace, or none matching `workspaceId` they are
 * allowed to see — membership is checked before anything is read.
 */
export async function loadWorkspaceBundleForUser(
  userId: string,
  workspaceId?: string,
): Promise<LoadedBundle | null> {
  if (!isDatabaseConfigured()) return demoBundle();
  if (workspaceId === DEMO_WORKSPACE_ID) return demoBundle();

  if (workspaceId) {
    if (!(await userCanAccessWorkspace(userId, workspaceId))) return null;
    return loadFromDatabase(workspaceId);
  }

  const workspaces = await listWorkspacesForUser(userId);
  if (!workspaces.length) return null;
  return loadFromDatabase(workspaces[0].id);
}

/**
 * Measurement coverage of the day every headline metric is computed from.
 *
 * The score, presence rate, citation rate and average rank are all read off the
 * most recent day, so that is the day whose coverage has to be shown beside
 * them. Defined here, next to the loader, so the dashboard, the signed-in app
 * and the API cannot drift into scoping the same number three different ways.
 */
export function latestCoverage(days: readonly ScanDay[]): Coverage {
  return coverageOf(days.at(-1)?.results ?? []);
}

function demoBundle(): LoadedBundle {
  return { ...getWorkspace(DEMO_WORKSPACE_ID), source: "demo" };
}

async function loadFromDatabase(workspaceId: string): Promise<LoadedBundle | null> {
  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) return null;

  const [competitors, prompts, source] = await Promise.all([
    listCompetitors(workspaceId),
    listPrompts(workspaceId),
    resolveScanSource(workspaceId),
  ]);

  // A workspace created a minute ago has no scans. That renders as an empty
  // dashboard, which is honest; it must not render as an error.
  const days = source
    ? await getScanDays(workspaceId, { limit: HISTORY_DAYS, source })
    : [];

  return {
    workspace,
    competitors,
    prompts,
    days,
    mode: modeFor(source),
    generatedFor: days.length ? days[days.length - 1].date : workspace.createdAt,
    source: source ?? "modelled",
  };
}

function modeFor(source: ScanSource | null): ScanMode {
  if (source === "live") {
    return { kind: "live", reason: "Recorded from live assistant queries." };
  }
  if (source === "modelled") {
    return {
      kind: "modelled",
      reason:
        "This history was modelled, not measured. Numbers are illustrative until the first live scan runs.",
    };
  }
  // No scans yet. Lead with the fact that nothing was measured — scanMode()
  // alone answers "what would the next scan be", and its live wording under a
  // "Modelled data" badge reads as a claim about data that does not exist.
  const next = scanMode();
  return {
    kind: "modelled",
    reason: `No scans have been recorded for this workspace yet, so nothing here has been measured. ${next.reason}`,
  };
}
