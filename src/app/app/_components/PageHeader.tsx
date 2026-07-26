import type { ReactNode } from "react";

/**
 * The header block every page in the signed-in app opens with.
 *
 * DESIGN.md §2.9: a `d3` title in Newsreader, a `label` kicker above it, and a
 * `micro` metadata line that is *always present* — the run counts, the window,
 * the plan. The metadata line is what makes this read as an instrument rather
 * than a page title, so it is a required prop, not an optional flourish.
 *
 * Terminated by a full-bleed hairline, which is the device that lets the pages
 * below be dense without feeling cramped: the reader gets a hard beat, so the
 * whitespace does not have to do the work.
 */
export default function PageHeader({
  kicker,
  title,
  lead,
  meta,
  aside,
}: {
  /** Small uppercase mono line above the title — usually the workspace name. */
  kicker: ReactNode;
  title: ReactNode;
  /** One sentence of serif argument, where the page needs one. */
  lead?: ReactNode;
  /** The always-on metadata line. Pass `MetaLine` items. */
  meta: ReactNode;
  /** Right-aligned block — a usage figure, a count, a control. */
  aside?: ReactNode;
}) {
  return (
    <header className="mb-6 border-b border-ink-250 pb-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <p className="t-label text-ink-500">{kicker}</p>
          <h1 className="t-d3 mt-2 text-ink-900">{title}</h1>
          {lead ? <p className="prose mt-3 text-ink-700">{lead}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>

      <p className="t-micro mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ink-600">
        {meta}
      </p>
    </header>
  );
}

/**
 * One `KEY value` pair on the metadata line. The key is ink-600 rather than
 * ink-500 because these are load-bearing facts — ink-500 is licensed only for
 * information that is duplicated or non-essential (DESIGN.md §2.3).
 */
export function MetaItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-ink-500">{label}</span>
      <span className="tnum text-ink-800">{children}</span>
    </span>
  );
}
