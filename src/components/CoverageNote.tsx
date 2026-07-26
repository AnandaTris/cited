import { Keyline, cx } from "@/components/ui";
import { coverageWarning, missingAssistants, unmeasuredReason, type Coverage } from "@/lib/coverage";

/**
 * The strip that sits directly under a metric row and says what the numbers
 * above it are actually made of.
 *
 * It is attached to the stat frame rather than dropped in the footer on
 * purpose: a score computed from one assistant at weight 0.08 reads as a
 * cross-engine number unless the denominator is next to it. Deliberately calm —
 * a hairline row in the same frame as the numbers, no alarm colouring, no icon.
 * The claim is factual, so it is stated, not shouted.
 *
 * Partial coverage is marked with the hatch, not a hue. DESIGN.md deletes the
 * `warn` colour outright — a degraded state gets a 6px hatch plus a label, and
 * the semantic ramp stays reserved for direction of change. Colouring "Claude
 * only" red also framed thin coverage as a fault in the data rather than the
 * scope of the claim, which is the wrong reading: the number is correct, it is
 * just smaller than it looks.
 *
 * Shared by /app and the public /scan grader, so the signed-in product and the
 * free tool cannot drift into scoping the same score two different ways. The
 * dashboard's CoverageStrip is the same device inlined against its own frame.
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
        {/* ink-800, not ink-500: coverage is the caveat that makes the numbers
            above it honest, so it is never the faintest thing in the row. */}
        <span className="tnum t-data text-ink-800">{coverage.label}</span>
        {coverage.complete ? null : (
          <span className="hatch t-label border border-ink-300 px-2 py-0.5 text-ink-900">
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
              className="hatch t-label flex items-center gap-1.5 border border-ink-300 px-2 py-0.5 text-ink-600"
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
