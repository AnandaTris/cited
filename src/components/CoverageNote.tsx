import { Keyline, cx } from "@/components/ui";
import { coverageWarning, missingAssistants, unmeasuredReason, type Coverage } from "@/lib/coverage";

/**
 * The strip that sits directly under a metric row and says what the numbers
 * above it are actually made of.
 *
 * It is attached to the stat frame rather than dropped in the footer on
 * purpose: a score computed from one assistant at weight 0.08 reads as a
 * cross-engine number unless the denominator is next to it.
 *
 * WHY THIS IS NOW COLOURED, WHEN IT USED TO BE A GREY HATCH
 *
 * Partial coverage was previously marked with a diagonal hatch and grey text,
 * on the reasoning that a hue would read as an alarm — "your visibility
 * collapsed" rather than "we could not ask". The instinct was right and the
 * execution was measurably wrong.
 *
 * Prestby & Greatrex, Information Visualization (2026),
 * doi:10.1177/14738716251398423, N=285: signalling unreliable data with a
 * dotted/stippled overlay produced 51% lower odds of higher reported trust
 * (p<0.001), 60% lower odds of a *correct reading* (p=0.001) and 57% lower
 * confidence (p=0.004), with perceived risk mediating the trust drop. The same
 * paper's contrast case is the important half: uncertainty shown as legible,
 * separable information RAISED trust — COVID-19 forecasts with intervals were
 * rated more trustworthy than deterministic ones.
 *
 * So a texture overlay was the single worst available way to render this. On a
 * product whose entire wedge is being believed about its own limits, halving
 * trust in the qualified number defeats the purpose of qualifying it.
 *
 * It is now Proof: a named hue, a solid mark, and readable type. Cyan sits
 * outside the up/down semantic vocabulary, so it still cannot be misread as a
 * loss — which was the original concern, now satisfied without the texture.
 *
 * Shared by /app and the public /scan grader, so the signed-in product and the
 * free tool cannot drift into scoping the same score two different ways.
 */
export default function CoverageNote({
  coverage,
  measured,
  className,
}: {
  coverage: Coverage;
  /** False for modelled data, so the strip never reads as a measurement. */
  measured: boolean;
  className?: string;
}) {
  const warning = coverageWarning(coverage);
  const missing = missingAssistants(coverage);
  const kicker =
    coverage.assistants.length === 0
      ? "Coverage"
      : measured
        ? "Measured on"
        : "Modelled across";

  return (
    <section
      aria-label="Measurement coverage"
      className={cx(
        "flex flex-wrap items-baseline gap-x-5 gap-y-3 border-x border-b border-ink-250 bg-ink-050 px-5 py-3",
        className,
      )}
    >
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <span className="t-label text-ink-500">{kicker}</span>
        {/* ink-800: coverage is the caveat that makes the numbers above it
            honest, so it is never the faintest thing in the row. */}
        <span className="tnum t-data text-ink-800">{coverage.label}</span>
        {coverage.complete ? null : (
          <span className="inline-flex items-center gap-1.5 rounded-1 border border-proof-500 bg-proof-tint px-2 py-0.5 t-label text-proof-300">
            <span aria-hidden className="block h-1.5 w-1.5 shrink-0 bg-proof-300" />
            Partial coverage
          </span>
        )}
      </p>

      {warning ? (
        <p className="t-prose-sm max-w-[92ch] basis-full text-ink-700">{warning}</p>
      ) : null}

      {missing.length > 0 ? (
        <ul className="flex flex-wrap items-center gap-2">
          {missing.map((a) => (
            <li
              key={a.id}
              title={unmeasuredReason(a)}
              className="flex items-center gap-1.5 rounded-1 border border-proof-500/60 px-2 py-0.5 t-label text-proof-300"
            >
              <Keyline assistant={a.id} />
              {a.label}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
