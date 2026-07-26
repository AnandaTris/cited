/**
 * The four rules the landing page needs that a utility class cannot express.
 *
 * Everything else on `/` composes tokens from globals.css. These four do not,
 * for the same reason each time: they are scroll-driven or custom-property
 * driven, and Tailwind has no syntax for `animation-timeline`, `@property`, or
 * a `::backdrop`.
 *
 * Hoisted into <head> by React via `precedence`, so it lands once no matter how
 * many landing components render.
 *
 * Three constraints held throughout, per DESIGN.md §2.7:
 *
 *   1. The revealed state is the *default*. Every scroll-driven rule lives
 *      inside `@supports (animation-timeline: view())` and starts from the
 *      finished state outside it, so a browser without scroll timelines renders
 *      a complete, readable artifact rather than an empty box.
 *   2. transform, opacity and clip-path only. No width, height, margin or top.
 *   3. `prefers-reduced-motion` kills every one of them explicitly, rather than
 *      relying on the global reset, because these use timelines the global
 *      reset can only neutralise by accident.
 */
const CSS = `
/* --------------------------------------------------------------------------
 * The spine, per section
 *
 * globals.css draws the vertical rule across the whole grid area, so the
 * section's own vertical rhythm has to live on .spine-body for the rule to run
 * unbroken from one section boundary to the next. The index label is pushed
 * down by a margin rather than padding: margin leaves the sticky box's top
 * edge alone, so the label still pins under the 44px nav once it travels.
 * ------------------------------------------------------------------------ */
.lp-section > .spine-index { margin-top: 40px; }
@media (min-width: 769px) { .lp-section > .spine-index { margin-top: 96px; } }

/* --------------------------------------------------------------------------
 * 00 — the scroll progress rail
 *
 * A 1px Sodium bar under the nav that tracks how far down the document you are.
 * Driven by \`animation-timeline: scroll(root block)\`, so it is a compositor
 * animation with no scroll listener, no IntersectionObserver and no JS at all —
 * which is the whole reason it can run continuously without costing frames.
 *
 * It scales rather than growing: transform only, never width.
 *
 * Outside \`@supports\` the bar is simply absent, which is the correct fallback.
 * A progress indicator stuck at 0% is worse than no progress indicator, and
 * nothing else on the page depends on it.
 * ------------------------------------------------------------------------ */
.lp-progress { transform: scaleX(0); transform-origin: 0 50%; }

@keyframes lp-progress {
  from { transform: scaleX(0); }
  to   { transform: scaleX(1); }
}

@supports (animation-timeline: scroll()) {
  .lp-progress {
    animation: lp-progress linear both;
    animation-timeline: scroll(root block);
  }
}

/* --------------------------------------------------------------------------
 * 03 — the channel wipe
 *
 * One registered custom property drives both the clip and the handle, so they
 * cannot drift apart. It self-demonstrates once on scroll, then hands over to
 * the reader on first input (data-held).
 *
 * The wipe runs top to bottom, not left to right. On a table that matters: a
 * vertical split would put one state's row labels next to the other state's
 * numbers, and every row would read as a contradiction. Split horizontally and
 * every visible row is entirely in one state.
 * ------------------------------------------------------------------------ */
@property --lp-wipe {
  syntax: "<percentage>";
  inherits: true;
  initial-value: 55%;
}

.lp-wipe { --lp-wipe: 55%; }
.lp-wipe-after { clip-path: inset(0 0 calc(100% - var(--lp-wipe)) 0); }
.lp-wipe-handle { top: var(--lp-wipe); }

@keyframes lp-wipe-in {
  from { --lp-wipe: 0%; }
  to   { --lp-wipe: 55%; }
}

@supports (animation-timeline: view()) {
  .lp-wipe {
    animation-name: lp-wipe-in;
    animation-duration: auto;
    animation-timing-function: var(--ease-out);
    animation-fill-mode: both;
    animation-timeline: view();
    animation-range: entry 30% entry 100%;
  }
}

/* The reader always wins. */
.lp-wipe[data-held="true"] {
  animation-name: none;
  --lp-wipe: var(--lp-held, 55%);
}

/* A real, visible <input type="range">, drawn in the system's own vocabulary:
 * a 1px ink track and a 4x16 Sodium thumb. Visible rather than an invisible
 * overlay on the panel, because a vertical drag surface on a phone fights the
 * page scroll, and because a labelled instrument control is more honest about
 * being interactive than a region that turns out to be draggable. */
.lp-wipe-input {
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  height: 20px;
  width: 100%;
  cursor: ew-resize;
  margin: 0;
}
.lp-wipe-input::-webkit-slider-runnable-track {
  height: 1px;
  background: var(--color-ink-400);
}
.lp-wipe-input::-moz-range-track {
  height: 1px;
  background: var(--color-ink-400);
}
.lp-wipe-input::-webkit-slider-thumb {
  appearance: none;
  -webkit-appearance: none;
  width: 4px;
  height: 16px;
  margin-top: -8px;
  border: 0;
  border-radius: 0;
  background: var(--color-sodium-300);
}
.lp-wipe-input::-moz-range-thumb {
  width: 4px;
  height: 16px;
  border: 0;
  border-radius: 0;
  background: var(--color-sodium-300);
}

/* --------------------------------------------------------------------------
 * 05 — the drift referee
 *
 * One named view timeline on the tall wrapper. The three layers are its
 * descendants, so they resolve --lp-drift by ancestor lookup and no
 * timeline-scope is needed. The copy never animates; only the artifact does.
 * ------------------------------------------------------------------------ */
@keyframes lp-drop {
  from { clip-path: inset(0 0 100% 0); }
  to   { clip-path: inset(0 0 0 0); }
}

@supports (animation-timeline: view()) {
  .lp-drift {
    view-timeline-name: --lp-drift;
    view-timeline-axis: block;
  }

  .lp-drift-line {
    stroke-dasharray: var(--dash, 2400);
    animation-name: draw;
    animation-duration: auto;
    animation-timing-function: var(--ease-out-soft);
    animation-fill-mode: both;
    animation-timeline: --lp-drift;
    animation-range: cover 10% cover 26%;
  }

  .lp-drift-band {
    animation-name: wipe;
    animation-duration: auto;
    animation-timing-function: var(--ease-out);
    animation-fill-mode: both;
    animation-timeline: --lp-drift;
    animation-range: cover 38% cover 50%;
  }

  .lp-drift-annot {
    animation-name: lp-drop;
    animation-duration: auto;
    animation-timing-function: var(--ease-out);
    animation-fill-mode: both;
    animation-timeline: --lp-drift;
    animation-range: cover 60% cover 72%;
  }
}

/* --------------------------------------------------------------------------
 * 00 — the command palette
 *
 * A native <dialog>, so focus trapping, Escape and inertness are the browser's
 * job rather than a hook's. Keyboard-initiated, therefore never animated
 * (DESIGN.md §2.7, rule 6). No backdrop-filter: glass is a 2022 tell.
 * ------------------------------------------------------------------------ */
.lp-palette {
  padding: 0;
  border: 0;
  background: transparent;
  max-width: 100vw;
  /* Tailwind's preflight zeroes the UA's \`margin: auto\` on every element, so
   * the dialog has to re-declare its own inline centring. */
  margin: 12vh auto auto;
}
/* Tokenised, because the palette now opens over either ground. The literal
 * fallback is insurance for browsers that still treat ::backdrop as parentless
 * rather than inheriting from the originating element (spec change, 2023). */
.lp-palette::backdrop { background: var(--color-scrim, rgba(10, 13, 19, 0.72)); }

/* --------------------------------------------------------------------------
 * Reduced motion
 *
 * Every artifact renders finished: the chart drawn, the band and annotations
 * present, the wipe settled. Nothing here is load-bearing information that a
 * reader who has asked for stillness would lose.
 * ------------------------------------------------------------------------ */
@media (prefers-reduced-motion: reduce) {
  .lp-wipe,
  .lp-drift-line,
  .lp-drift-band,
  .lp-drift-annot {
    animation-name: none !important;
    animation-timeline: auto !important;
  }

  /* The progress rail is the one scroll-driven thing that stays: it carries
   * information rather than decoration, and a bar tracking the scrollbar is not
   * what anyone means by reduced motion. It is already transform-only and
   * compositor-driven. */

  .lp-drift-line { stroke-dasharray: none !important; stroke-dashoffset: 0 !important; }
  .lp-drift-band,
  .lp-drift-annot { clip-path: none !important; }
}
`;

export default function LandingStyles() {
  return (
    <style href="cited-landing" precedence="high">
      {CSS}
    </style>
  );
}
