import {
  ButtonLink,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  cx,
} from "@/components/ui";
import { PLANS, TRIAL } from "@/lib/plans";
import type { Plan, PlanId } from "@/lib/types";

/**
 * Pricing as a spec sheet — DESIGN.md §2.8 `08`.
 *
 * No card grid, no "Most popular" badge, no checkmark glyphs. One square table,
 * hairline-ruled, row heads on the left. Included is a 6px filled Sodium
 * square; excluded is an empty 6px hairline square, which is the same
 * absence-is-a-first-class-state vocabulary the answer tape uses. A reader who
 * has scrolled this far already knows how to read it.
 *
 * Every price and every quantity is read from `src/lib/plans.ts`. Nothing here
 * restates a number that lives there, so the page and the checkout cannot
 * disagree about what $129 buys.
 *
 * The capability rows are the one thing plans.ts cannot express as data — it
 * carries prose feature lists — so they are declared here as an explicit
 * matrix, in the same order as those lists, and Attribution and Drift sit above
 * the prompt counts because that is the actual argument (BUSINESS.md §1: never
 * lead with prompt count).
 */

type Cell = boolean | string;

interface SpecRow {
  label: string;
  /** Read from `limits` wherever the answer is a quantity. */
  cell: (plan: Plan) => Cell;
}

/** Mirrors the `features` array of each plan in src/lib/plans.ts. */
const CAPABILITY = {
  attribution: {
    trial: "1 domain",
    starter: false,
    growth: "1 domain",
    agency: "10 domains",
  },
  drift: { trial: true, starter: true, growth: true, agency: true },
  sources: { trial: true, starter: false, growth: true, agency: true },
  api: { trial: true, starter: false, growth: true, agency: true },
  whiteLabel: {
    trial: false,
    starter: false,
    growth: "1 PDF / month",
    agency: "Logo + report domain",
  },
  clientLogins: { trial: false, starter: false, growth: false, agency: true },
  digests: { trial: true, starter: "Email digest", growth: true, agency: "Scheduled" },
} satisfies Record<string, Record<PlanId, Cell>>;

const ROWS: readonly SpecRow[] = [
  { label: "No-referrer attribution", cell: (p) => CAPABILITY.attribution[p.id] },
  { label: "Model-drift annotations", cell: (p) => CAPABILITY.drift[p.id] },
  { label: "Citation sources report", cell: (p) => CAPABILITY.sources[p.id] },
  { label: "JSON API + CSV export", cell: (p) => CAPABILITY.api[p.id] },
  { label: "White-label reporting", cell: (p) => CAPABILITY.whiteLabel[p.id] },
  { label: "Client read-only logins", cell: (p) => CAPABILITY.clientLogins[p.id] },
  { label: "Digests", cell: (p) => CAPABILITY.digests[p.id] },
  { label: "Tracked prompts", cell: (p) => String(p.limits.prompts) },
  { label: "Workspaces", cell: (p) => String(p.limits.workspaces) },
  { label: "Competitors", cell: (p) => String(p.limits.competitors) },
  { label: "Seats", cell: (p) => (p.limits.seats >= 99 ? "Unlimited" : String(p.limits.seats)) },
  {
    label: "Refresh cadence",
    cell: (p) => (p.limits.cadence >= 7 ? "Daily" : "Weekly"),
  },
];

/**
 * The weight count is a plan limit; the query count is a property of this
 * build. Printing them in the same cell is what stops "6" being read as "we
 * measure six", which is the one misreading this table could cause.
 */
function surfacesRow(queried: number): SpecRow {
  return {
    label: "Surfaces weighted in the score",
    cell: (p) => `${p.limits.assistants} weighted · ${queried} queried`,
  };
}

/** The single emphasis treatment the whole table gets. */
function accentFor(plan: Plan): string | false {
  return plan.highlight ? "border-x border-sodium-500" : false;
}

function CellMark({ value }: { value: Cell }) {
  if (typeof value === "string") {
    return <span className="tnum t-data text-ink-800">{value}</span>;
  }
  return (
    <span className="relative inline-flex items-center">
      <span
        aria-hidden
        className={cx(
          "block h-1.5 w-1.5 rounded-0",
          value ? "bg-sodium-300" : "border border-ink-400",
        )}
      />
      <span className="sr-only">{value ? "Included" : "Not included"}</span>
    </span>
  );
}

export default function PricingSpec({
  freePrompts,
  freeRunsPerHour,
  queriedSurfaces,
}: {
  freePrompts: number;
  freeRunsPerHour: number;
  /** How many of the weighted surfaces this build can actually query. */
  queriedSurfaces: number;
}) {
  const rows = [...ROWS, surfacesRow(queriedSurfaces)];

  return (
    <div>
      <TableScroll className="relative border border-ink-250">
        <Table caption="Cited plans, prices and included capabilities">
          <THead>
            <tr>
              <TH className="min-w-[16rem] align-bottom">Capability</TH>
              {PLANS.map((plan) => (
                <TH
                  key={plan.id}
                  numeric={false}
                  className={cx(
                    "min-w-[12rem] align-bottom",
                    accentFor(plan),
                    plan.highlight && "bg-sodium-tint",
                  )}
                >
                  <span className="flex flex-col gap-2 py-3">
                    <span className="t-d3 normal-case tracking-normal text-ink-900">
                      {plan.name}
                    </span>
                    <span className="flex items-baseline gap-1.5">
                      <span className="tnum t-metric-lg text-ink-900">${plan.monthly}</span>
                      <span className="t-data-sm text-ink-600">/mo</span>
                    </span>
                    <span className="tnum t-data-sm normal-case tracking-normal text-ink-600">
                      ${plan.annual}/mo billed annually
                    </span>
                  </span>
                </TH>
              ))}
            </tr>
          </THead>
          <TBody>
            <TR height="loose">
              <TH scope="row" className="text-left align-middle text-ink-600">
                What it is for
              </TH>
              {PLANS.map((plan) => (
                <TD key={plan.id} className={cx("align-top", accentFor(plan))}>
                  <span className="t-data-sm text-ink-600">{plan.blurb}</span>
                </TD>
              ))}
            </TR>

            {rows.map((row) => (
              <TR key={row.label} height="base">
                <TH scope="row" className="text-left align-middle text-ink-600">
                  {row.label}
                </TH>
                {PLANS.map((plan) => (
                  <TD key={plan.id} className={accentFor(plan) || undefined}>
                    <CellMark value={row.cell(plan)} />
                  </TD>
                ))}
              </TR>
            ))}

            <TR height="loose">
              <TH scope="row" className="text-left align-middle text-ink-600">
                Start
              </TH>
              {PLANS.map((plan) => (
                <TD key={plan.id} className={cx("py-3", accentFor(plan))}>
                  <ButtonLink
                    href="/signup"
                    size="sm"
                    variant={plan.highlight ? "primary" : "secondary"}
                  >
                    {plan.cta}
                  </ButtonLink>
                </TD>
              ))}
            </TR>
          </TBody>
        </Table>
      </TableScroll>

      <p className="mt-5 t-metric-sm text-ink-800">
        Free grader · {freePrompts} prompts · {freeRunsPerHour} runs an hour · no account, no
        card, nothing stored.
      </p>
      <p className="mt-2 t-data-sm text-ink-600">
        {TRIAL.blurb} Annual prices are billed yearly. The only emphasis on this table is a
        hairline: Signal is where attribution turns on, and that is the whole reason it costs
        more.
      </p>
    </div>
  );
}
