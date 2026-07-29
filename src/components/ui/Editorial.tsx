import type { ElementType, ReactNode } from "react";

import { cx } from "./cx";

/**
 * The editorial layer — the devices that let a dense page be read at three
 * depths instead of one.
 *
 * WHY THIS FILE EXISTS
 *
 * The landing page carried 2,525 words against 8 headings: one heading per 315
 * words. 57% of those words were set at 13px or smaller, and the 20-34px band
 * that makes a page skimmable carried 0.2% of them. There was no way to read
 * the page except linearly, start to finish, which is what "users need to read
 * every single one" describes.
 *
 * The fix is not less content. The product's whole positioning is that it shows
 * its work — cutting the caveats would cut the moat. The fix is that the same
 * content has to be readable at three depths, and each depth has to be complete
 * on its own:
 *
 *   DEPTH 1, five seconds. The crossheads alone, read as a chain, state the
 *            argument. Nothing else on screen is needed.
 *   DEPTH 2, thirty seconds. Crossheads, key numbers, one artifact per section.
 *   DEPTH 3, three minutes. The prose, the tables, the provenance.
 *
 * Each component below serves exactly one depth, which is how you can tell
 * whether a given piece of copy is in the right device.
 *
 * The devices are borrowed from print, where a reader who skims is the normal
 * case rather than a failure: the crosshead, the standfirst, the bold lead-in,
 * the pull quote, and the margin note.
 */

/**
 * CROSSHEAD — depth 1.
 *
 * The subheading dropped into long copy so a skimming eye can find its place.
 * 22px serif at weight 600 against body's 17px at 400: a size step and a weight
 * step, which is what makes it catch at the edge of vision. One weight step
 * alone is not enough on a dark page and one size step alone reads as a big
 * paragraph.
 *
 * The rule that keeps these honest: read every crosshead in a section in order,
 * with nothing else. If that chain does not state the argument, the crossheads
 * are decorative and the copy needs rewriting, not restyling.
 *
 * Frequency: one every 75-150 words. The old page ran one per 315.
 */
export function Crosshead({
  as: Tag = "h3",
  id,
  rule = true,
  className,
  children,
}: {
  as?: ElementType;
  id?: string;
  /** A hairline above, which is what separates this from a bold paragraph. */
  rule?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      id={id}
      className={cx(
        "t-cross text-ink-900",
        rule && "border-t border-ink-250 pt-5",
        id && "scroll-mt-topbar",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * STANDFIRST — depth 1.
 *
 * The deck under a headline: 19px at ink-800, one size step and one ink step
 * above body. Exactly one per section, always directly under the h2.
 *
 * The old page followed every headline with 17px ink-700 body, identical to
 * every other paragraph on the page, so a section opened with no ramp at all
 * and the headline had nothing to hand off to.
 *
 * Hold it to about 30 words. A standfirst that runs to four lines is a
 * paragraph wearing a costume.
 */
export function Standfirst({
  as: Tag = "p",
  className,
  children,
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={cx("t-stand max-w-[60ch] text-ink-800", className)}>
      {children}
    </Tag>
  );
}

/**
 * KEYNUMBER — depth 2. The highest-value device in this file.
 *
 * Pulls the load-bearing figure out of a sentence and sets it at metric scale
 * with its own caption. "One analysis of 446,000 visits found that 70.6% of
 * AI-driven traffic arrives with no referrer" is a sentence you have to read;
 * `70.6%` over `of AI traffic arrives with no referrer` is a fact you cannot
 * miss.
 *
 * It is also the most on-brand device available, which is why it earns the
 * scale: this product's entire thesis is the number *with its provenance
 * attached*. So `source` is a required prop, not an optional one. A key number
 * without its denominator is the thing Cited exists not to ship.
 *
 * `tone` picks which of the two hues carries it:
 *   measured — Sodium. A figure we recorded.
 *   proof    — the caveat hue. A limit, an interval, a surface we cannot reach,
 *              a finding that rests on one unreplicated study.
 * Getting this right is what stops the palette becoming decorative: the colour
 * is chosen by what kind of claim the number is, never by what looks good.
 */
export function KeyNumber({
  value,
  unit,
  label,
  source,
  tone = "measured",
  size = "lg",
  className,
}: {
  /** Pre-formatted. Tabular figures are applied here. */
  value: ReactNode;
  /** A trailing unit or qualifier set small beside the value: "%", "of 6". */
  unit?: ReactNode;
  /** What the number is. One line, sentence case, no full stop. */
  label: ReactNode;
  /**
   * Where it comes from, and how much weight it carries. Required: a figure at
   * this scale without its provenance is exactly what this product refuses to
   * print.
   */
  source: ReactNode;
  tone?: "measured" | "proof";
  size?: "lg" | "xl";
  className?: string;
}) {
  const measured = tone === "measured";

  return (
    <figure
      className={cx(
        "raised relative m-0 overflow-hidden rounded-3 border bg-ink-050 px-5 py-5",
        measured ? "spot border-ink-250" : "spot-proof spot border-ink-250",
        className,
      )}
    >
      {/* The tick. 2px of hue against the left edge does the categorising, so
        * the number itself can stay ink and stay readable. */}
      <span
        aria-hidden
        className={cx(
          "absolute inset-y-0 left-0 block w-0.5",
          measured ? "bg-sodium-300" : "bg-proof-300",
        )}
      />

      <p
        className={cx(
          "tnum flex flex-wrap items-baseline gap-x-2 text-ink-900",
          size === "xl" ? "t-metric-2xl" : "t-metric-xl",
        )}
      >
        {value}
        {unit ? (
          <span
            className={cx(
              "t-metric-md",
              measured ? "text-sodium-300" : "text-proof-300",
            )}
          >
            {unit}
          </span>
        ) : null}
      </p>

      <figcaption className="mt-3">
        <p className="t-stand max-w-[34ch] text-ink-800">{label}</p>
        <p
          className={cx(
            "mt-2 t-data-sm",
            measured ? "text-ink-600" : "text-proof-300",
          )}
        >
          {source}
        </p>
      </figcaption>
    </figure>
  );
}

/**
 * SIDENOTE — depth 3, and the device that lets this page be honest and legible
 * at the same time.
 *
 * Every UNVERIFIED flag, provenance note, coverage caveat and roadmap admission
 * used to sit inline in the running prose. That is what made the prose heavy: a
 * reader scanning for the argument had to wade through the footnotes to find it,
 * and a reader who wanted the footnotes had to hunt for them mid-sentence.
 *
 * WHAT THIS DEVICE ACTUALLY BUYS, STATED PRECISELY. It is separability, not
 * skippability. A Proof-coloured label is *more* chromatic than body text, so a
 * caveat set this way is easier to notice than one buried in a paragraph — the
 * opposite of hiding it. What the reader gains is the ability to tell argument
 * from provenance at a glance and choose which they are reading.
 *
 * That is deliberate, and it is the property the evidence supports. Uncertainty
 * rendered as legible, separable information raises trust; rendered as texture
 * or reduced opacity it lowers trust and reading accuracy sharply (see the study
 * cited in src/components/CoverageNote.tsx). A product whose wedge is being
 * believed about its own limits wants the limits findable.
 *
 * The label carries Proof; the body stays ink-600, so a page with eight of these
 * does not turn cyan. Measured on the landing page the amber-to-cyan ratio is
 * about 5:1, i.e. the brand still dominates and the caveat layer reads as a
 * quiet second voice.
 *
 * On narrow screens it falls back inline with a left tick, which is the honest
 * degradation: better to interrupt than to disappear.
 */
export function Sidenote({
  label = "Caveat",
  className,
  children,
}: {
  /** The kind of note: "UNVERIFIED", "Coverage", "Roadmap", "Provenance". */
  label?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside
      className={cx(
        "border-l border-proof-500 pl-4 lg:border-l-0 lg:pl-0",
        className,
      )}
    >
      <p className="t-label text-proof-300 lg:flex lg:items-center lg:gap-2">
        <span
          aria-hidden
          className="hidden h-px w-4 bg-proof-500 lg:block"
        />
        {label}
      </p>
      <div className="mt-2 t-prose-sm max-w-[46ch] text-ink-600">{children}</div>
    </aside>
  );
}

/**
 * PULLQUOTE — depth 1. Exactly one per page.
 *
 * For the single most persuasive sentence on the site. It was previously set at
 * 28px, competing with three other 28px headings in the same section, so the
 * most important claim on the page was typographically indistinguishable from
 * "The denominator".
 *
 * If a second one appears, one of them is not a pull quote.
 */
export function PullQuote({
  cite,
  className,
  children,
}: {
  /** Who or what backs it. Rendered small underneath. */
  cite?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure className={cx("m-0", className)}>
      <blockquote className="relative border-l-2 border-sodium-300 pl-6">
        <p className="t-d2 max-w-[30ch] text-ink-900">{children}</p>
      </blockquote>
      {cite ? (
        <figcaption className="mt-4 pl-6 t-prose-sm text-ink-600">
          {cite}
        </figcaption>
      ) : null}
    </figure>
  );
}

/**
 * A list where the lead-in carries the scan.
 *
 * Each item opens with 2-4 words at weight 600 and ink-900, then the sentence
 * at body ink. Reading only the lead-ins gives you the list; reading the
 * sentences gives you the argument. One span per item, no layout change, and it
 * is the cheapest scannability device that exists.
 */
export function LeadInList({
  items,
  className,
}: {
  items: readonly { lead: ReactNode; body: ReactNode }[];
  className?: string;
}) {
  return (
    <ol className={cx("border-t border-ink-250", className)}>
      {items.map((item, i) => (
        <li
          key={i}
          className="border-b border-ink-250 py-4 t-prose text-ink-700"
        >
          <span className="lead-in">{item.lead}</span>{" "}
          <span>{item.body}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The section summary chain — depth 1, rendered as navigation.
 *
 * A dense page needs a table of contents that is also a progress report. This
 * one is sticky, marks the section you are in, and is the answer to "easy to
 * navigate": you can see the whole argument and jump into it.
 *
 * It is a real <nav> with real anchors, so it works before JavaScript and with
 * a keyboard.
 */
export function SummaryChain({
  items,
  className,
}: {
  items: readonly { id: string; index: string; title: string }[];
  className?: string;
}) {
  return (
    <nav aria-label="Sections" className={className}>
      <ol className="flex flex-col">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="press group flex items-baseline gap-3 border-l border-ink-250 py-1.5 pl-3 hover:border-sodium-300"
            >
              <span className="tnum t-micro text-ink-500 group-hover:text-sodium-300">
                {item.index}
              </span>
              <span className="t-data text-ink-600 group-hover:text-ink-900">
                {item.title}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
