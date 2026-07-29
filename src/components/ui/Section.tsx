import type { ElementType, ReactNode } from "react";

import { cx } from "./cx";

/**
 * Page structure and the serif voice.
 */

/** Content columns. Narrower than instinct — Stripe's content column is ~1080. */
export function Container({
  width = "page",
  className,
  children,
}: {
  width?: "page" | "content" | "prose" | "full";
  className?: string;
  children: ReactNode;
}) {
  const widths = {
    page: "max-w-page",
    content: "max-w-content",
    prose: "max-w-prose",
    full: undefined,
  } as const;

  return (
    <div className={cx("mx-auto w-full px-6", widths[width], className)}>
      {children}
    </div>
  );
}

/**
 * A hairline rule. Hairlines replace cards for section separation: the rule
 * resets the page rhythm so the whitespace does not have to, which is what
 * lets this page be dense without feeling cramped.
 *
 * `bleed` runs it edge to edge, out past the container. That is the Stripe
 * device, and it is what a section boundary should always be.
 */
export function Rule({
  strong = false,
  bleed = false,
  className,
}: {
  strong?: boolean;
  bleed?: boolean;
  className?: string;
}) {
  return (
    <hr
      className={cx(
        strong ? "hairline-strong" : "hairline",
        bleed && "bleed",
        className,
      )}
    />
  );
}

/**
 * A page section, hung off the Spine.
 *
 * The Spine is the signature layout device: a persistent 96px left column with
 * a 1px vertical rule that never breaks, carrying the section index and short
 * name. It exists because it makes the centred-column-of-cards look
 * *structurally impossible* — every piece of content is off-centre by
 * construction, without needing a single decorative element to achieve it.
 *
 * The numbering is honest rather than ornamental: the page is a real sequence
 * (measure -> problem -> method -> evidence -> price), so `01…09` encodes
 * order that actually exists.
 *
 * Under 769px the spine collapses to a horizontal bar above the section.
 */
export function Section({
  index,
  name,
  meta,
  id,
  className,
  bodyClassName,
  children,
}: {
  /** Section index, e.g. "01". Sequence, not decoration. */
  index?: string;
  /** Short name, e.g. "ANSWER TAPE". */
  name?: ReactNode;
  /** Anything else for the spine — a timestamp, a run count. */
  meta?: ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cx("spine", className)}>
      {/* The concourse sign. This used to be three loose grey labels stacked in
          a 220px rail — decoration that read as chrome. A hall numbers its
          boards and bolts the number to the wall, so the index becomes a real
          sign and the name and clock sit beside it as the plate they are. */}
      <div className="spine-index">
        {index ? <span className="sign">{index}</span> : null}
        {name ? <span className="t-label text-ink-600">{name}</span> : null}
        {meta ? <span className="t-micro tnum text-ink-500">{meta}</span> : null}
      </div>
      <div className={cx("spine-body", bodyClassName)}>{children}</div>
    </section>
  );
}

/**
 * An uppercase micro-label. The one place positive tracking is allowed.
 */
export function Eyebrow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <p className={cx("t-label text-ink-500", className)}>{children}</p>;
}

export function Micro({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <p className={cx("t-micro text-ink-500", className)}>{children}</p>;
}

/**
 * Newsreader display type. `level` picks the size *and* the optical size —
 * that pairing is the entire reason this face was chosen over a one-master
 * display serif, so the two are never set independently.
 *
 * `as` is separate from `level` on purpose: heading rank is a document
 * structure decision and size is a visual one, and conflating them is how
 * pages end up with three `<h1>`s.
 */
export function Display({
  level = 2,
  as,
  className,
  children,
}: {
  level?: 1 | 2 | 3 | 4;
  as?: ElementType;
  className?: string;
  children: ReactNode;
}) {
  const Tag = (as ?? (`h${level}` as ElementType)) as ElementType;
  const size = { 1: "t-d1", 2: "t-d2", 3: "t-d3", 4: "t-d4" }[level];

  return <Tag className={cx(size, "text-ink-900", className)}>{children}</Tag>;
}

/**
 * Running serif argument, capped at 68ch. Old-style figures, because numbers
 * inside a sentence are part of the sentence; lining tabular figures are for
 * measurements, and the split between the two is the most "designed" detail in
 * this system for the least effort.
 */
export function Prose({
  size = "base",
  as: Tag = "div",
  className,
  children,
}: {
  size?: "base" | "sm";
  as?: ElementType;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cx(
        size === "sm" ? "t-prose-sm text-ink-600" : "prose",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * The house voice — italic Newsreader, and the *only* other place a serif
 * appears outside running prose.
 *
 * Reserved for drift annotations and the dashboard's annotation lane. That
 * reservation is the entire justification for a serif in a data product: it is
 * the voice of the referee, and it is visually incapable of being mistaken for
 * a measurement.
 *
 *   14 Jul — ChatGPT's retrieval index refreshed. Your set moved 31%.
 *   Nothing on your site changed.
 */
export function Annotation({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <p className={cx("t-annot text-ink-700", className)}>{children}</p>;
}
