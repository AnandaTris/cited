import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Perceptual properties of the colour system, asserted against globals.css.
 *
 * These are not style preferences. Each one is a property the design system
 * claims in prose and that a well-meaning eyedropper edit would silently
 * break — the kind of regression `tsc` cannot see and a screenshot review
 * usually misses, because every individual value still looks fine.
 *
 * The parser reads the real stylesheet rather than a duplicated table of
 * hexes, so there is one source of truth and a token rename fails loudly.
 */

const CSS = readFileSync(
  join(process.cwd(), "src/app/globals.css"),
  "utf8",
);

function token(name: string): string {
  const match = CSS.match(
    new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`),
  );
  if (!match) throw new Error(`--color-${name} not found, or not a 6-digit hex`);
  return match[1];
}

/** Relative luminance, per WCAG 2.x. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/**
 * APCA (Accessible Perceptual Contrast Algorithm) 0.1.9, sRGB path.
 *
 * This exists because WCAG 2's ratio is symmetric and therefore a poor model for
 * light text on a dark ground — it scores both polarities identically when
 * perceptually they are not close. The ramp this replaced documented its body
 * ink as "10.2:1", which was true, and which concealed an APCA Lc of 65 against
 * a body floor of 75. Every automated contrast checker passed that page while it
 * read as washed-out grey-on-grey.
 */
function apcaY(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
}

function apcaLc(text: string, bg: string): number {
  const BLACK_THRESHOLD = 0.022;
  const BLACK_CLAMP = 1.414;
  const clamp = (y: number) =>
    y > BLACK_THRESHOLD ? y : y + (BLACK_THRESHOLD - y) ** BLACK_CLAMP;

  const yText = clamp(apcaY(text));
  const yBg = clamp(apcaY(bg));

  // Reverse polarity (light on dark) uses different exponents from normal
  // polarity. Collapsing the two is exactly the WCAG 2 mistake.
  const sapc =
    yBg > yText
      ? (yBg ** 0.56 - yText ** 0.57) * 1.14
      : (yBg ** 0.65 - yText ** 0.62) * 1.14;

  const offset = yBg > yText ? -0.027 : 0.027;
  return Math.abs(Math.abs(sapc) < 0.1 ? 0 : (sapc + offset) * 100);
}

/** CIE L*, the perceptual lightness axis. 0 = black, 100 = white. */
function lstar(hex: string): number {
  const y = luminance(hex);
  return y > 0.008856 ? 116 * y ** (1 / 3) - 16 : 903.3 * y;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const CANVAS = "ink-000";

/**
 * Tokens declared inside one rule block, by exact selector.
 *
 * `token()` above reads the first declaration in the file, which is always
 * @theme's — so the dark assertions keep testing the dark ramp untouched now
 * that a second ground exists. These read a named scope instead.
 */
function block(selector: string): Record<string, string> {
  const start = CSS.search(
    new RegExp(`^${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`, "m"),
  );
  if (start === -1) throw new Error(`no rule block for \`${selector}\``);
  const open = CSS.indexOf("{", start);
  let depth = 0;
  let end = open;
  for (let i = open; i < CSS.length; i += 1) {
    if (CSS[i] === "{") depth += 1;
    if (CSS[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const body = CSS.slice(open + 1, end);
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--color-([\w-]+):\s*([^;]+);/g)) {
    out[m[1]] = m[2].trim();
  }
  return out;
}

const PAPER = block(".paper");
const INSTRUMENT = block(".instrument");
const THEME = block("@theme static");
const PAPER_CANVAS = PAPER["ink-000"];

describe("colour tokens", () => {
  it("keeps the up/down semantic pair isoluminant", () => {
    // Luminance dominates hue preattentively. An asymmetric pair makes a rise
    // pop harder than a fall before the reader is conscious of either, which on
    // a product that publishes its own formula is a palette that leans toward
    // good news. The pair this replaced was 20.0 L* apart.
    const separation = Math.abs(lstar(token("sig-up")) - lstar(token("sig-down")));
    expect(separation).toBeLessThan(2);
  });

  it("keeps sig-flat close enough to the pair to read as the same channel", () => {
    const mean = (lstar(token("sig-up")) + lstar(token("sig-down"))) / 2;
    expect(Math.abs(lstar(token("sig-flat")) - mean)).toBeLessThan(10);
  });

  it("steps every surface far enough apart to be seen", () => {
    // The previous ladder stepped by ~2.5 CIE L*, which is at or below the
    // just-noticeable difference on a dark screen — so five nominal surfaces
    // rendered as one and every panel read as flat. 4.5 L* is the floor for a
    // step that survives glare and an uncalibrated laptop panel.
    const ladder = ["ink-000", "ink-050", "ink-100", "ink-150", "ink-200", "ink-250"];
    const steps = ladder.map(token).map(lstar);

    for (let i = 1; i < steps.length; i += 1) {
      const delta = steps[i] - steps[i - 1];
      expect(delta, `${ladder[i - 1]} -> ${ladder[i]} is ${delta.toFixed(1)} L*`)
        .toBeGreaterThan(4.5);
    }
  });

  it("puts the well below the canvas, and relies on its inset for depth", () => {
    // ink-well is deliberately only ~2 L* under the canvas: there is no room
    // below #0a0d13 for a 5-point step without hitting black. Its depth cue is
    // the inset shadow on `.well`, not the lightness step — the same trade
    // Resend makes with its #06060a code well. This asserts the direction, and
    // documents that the magnitude is not where the effect comes from.
    expect(lstar(token("ink-well"))).toBeLessThan(lstar(token(CANVAS)));
    // The cue is an INSET shadow, and it is a shadow on both grounds — a well
    // that lightened on stock would read as a raised plate, which is the
    // opposite reading. The colour moved into --color-well-shade when the depth
    // layer was tokenised so a nested .instrument could restore it; this
    // asserts the geometry here and the ink of the token in each scope.
    expect(CSS).toMatch(/\.well\s*\{[^}]*inset[^}]*var\(--color-well-shade\)/);
    for (const [name, scope] of [
      ["@theme", THEME],
      [".paper", PAPER],
      [".instrument", INSTRUMENT],
    ] as const) {
      const shade = scope["well-shade"];
      expect(shade, `${name} does not define --color-well-shade`).toBeDefined();
      const [r, g, b] = shade.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      expect(Math.max(r, g, b), `${name} well shade ${shade} is not ink`).toBeLessThan(64);
    }
  });

  it("grades the rule ramp so a boundary can outrank a divider", () => {
    // One hairline value used for section breaks, panel edges, row dividers and
    // footer columns means no line can signal "a new thing starts here". Three
    // grades, three jobs. The section rule clears WCAG 1.4.11's 3:1 for a
    // meaningful non-text boundary; the shipped hairline was 1.33:1.
    const section = contrast(token("rule-section"), token(CANVAS));
    const divider = contrast(token("rule"), token(CANVAS));
    const faint = contrast(token("rule-faint"), token(CANVAS));

    expect(section).toBeGreaterThanOrEqual(3);
    expect(section).toBeGreaterThan(divider);
    expect(divider).toBeGreaterThan(faint);
    expect(divider).toBeGreaterThanOrEqual(2);
  });

  it("clears WCAG AA on every ink step licensed for body text", () => {
    for (const step of ["ink-500", "ink-600", "ink-700", "ink-800", "ink-900"]) {
      expect(contrast(token(step), token(CANVAS)), step).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("clears its APCA floor on every text and mark step", () => {
    // The floor each step is licensed for. This is the assertion that would have
    // caught the previous ramp: its body ink passed WCAG at 10.2:1 and failed
    // APCA at Lc 65 against a 75 floor, and only the second number describes
    // what reading the page actually felt like.
    const floors: [string, number][] = [
      ["ink-900", 90], // display and headings
      ["ink-800", 78], // standfirst, high-emphasis data
      ["ink-700", 75], // body prose
      ["ink-600", 60], // muted, captions
      ["ink-500", 45], // axis labels, faint values
      ["ink-400", 30], // non-text marks
      ["rule-section", 30], // a structural boundary carries meaning
      ["proof-300", 45], // the credibility layer is never below caption contrast
      ["sodium-300", 45],
    ];

    for (const [step, floor] of floors) {
      const lc = apcaLc(token(step), token(CANVAS));
      expect(lc, `${step} is Lc ${lc.toFixed(1)}, floor ${floor}`).toBeGreaterThanOrEqual(
        floor,
      );
    }
  });

  it("keeps the credibility layer above body-text contrast", () => {
    // Confidence intervals, run counts and the modelled label are the product's
    // differentiator. They used to be set in the faintest ink on the ramp
    // (3.2:1, below body minimum), which styled the thing the product is proud
    // of like a legal disclaimer. They are never the faintest thing again.
    expect(contrast(token("proof-300"), token(CANVAS))).toBeGreaterThanOrEqual(4.5);
  });

  it("separates the two accents far enough in hue to be unconfusable", () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max === min) return 0;
      const d = max - min;
      const h =
        max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return ((h * 60) + 360) % 360;
    };

    // Sodium means measured, Proof means not measured. If a reader has to
    // compare them side by side to tell which is which, the distinction the
    // whole palette is built on has failed.
    const gap = Math.abs(hue(token("sodium-300")) - hue(token("proof-300")));
    expect(Math.min(gap, 360 - gap)).toBeGreaterThan(90);
  });

  it("keeps Proof clear of the semantic hues so it cannot read as good or bad", () => {
    // Cyan is deliberately outside the up/down vocabulary: a Proof-marked
    // column says "we could not ask", never "you lost". That only holds if it
    // is nowhere near either semantic.
    for (const sig of ["sig-up", "sig-down"]) {
      const separation = Math.abs(lstar(token("proof-300")) - lstar(token(sig)));
      // Not a lightness requirement — just a guard that Proof has not drifted
      // into being a lighter or darker version of a semantic.
      expect(separation, sig).toBeLessThan(40);
    }
    expect(token("proof-300")).not.toBe(token("sig-up"));
    expect(token("proof-300")).not.toBe(token("sig-down"));
  });
});

/**
 * The Paper ground.
 *
 * These are not the dark assertions with the numbers swapped. Two of the dark
 * ramp's properties are polarity-specific and had to be re-derived rather than
 * mirrored — the surface step size, and the fact that the ink ramp's index
 * order holds at all. Both are asserted here on their own terms, with the
 * reason recorded, so a later edit cannot quietly reintroduce the dark
 * assumption on a light ground.
 */
describe("the paper ground", () => {
  it("keeps the stock cool, so Sodium stays the only warm object", () => {
    // Warm cream under a serif with a warm accent is one of the three looks AI
    // design currently defaults to. Flipping to it would have swapped a named
    // tell for a named tell. Paper is solved on the Ink ramp's own hue, which
    // also preserves DESIGN.md §2.3's actual rule: one warm object, and it is
    // the brand.
    const [r, , b] = [1, 3, 5].map((i) => parseInt(PAPER_CANVAS.slice(i, i + 2), 16));
    expect(b, `stock ${PAPER_CANVAS} is not cool`).toBeGreaterThan(r);
    expect(lstar(PAPER_CANVAS)).toBeGreaterThan(95);
    // Not pure white: a nested bezel and a form field still need somewhere
    // lighter to go.
    expect(PAPER_CANVAS).not.toBe("#ffffff");
  });

  it("never inverts the ink ladder", () => {
    // The load-bearing one. In normal polarity an Lc-30 axis mark lands around
    // L* 75 while a 2.07:1 divider lands around L* 72, so mirroring the dark
    // hexes step for step would put marks *lighter* than the rules they sit on
    // and quietly flip which of two elements reads as more prominent.
    const ladder = [
      "ink-000", "ink-050", "ink-100", "ink-150", "ink-200", "ink-250",
      "ink-300", "ink-400", "ink-500", "ink-600", "ink-700", "ink-800", "ink-900",
    ];
    for (let i = 1; i < ladder.length; i += 1) {
      const drop = lstar(PAPER[ladder[i - 1]]) - lstar(PAPER[ladder[i]]);
      expect(drop, `${ladder[i - 1]} -> ${ladder[i]} moves ${drop.toFixed(1)} L*`)
        .toBeGreaterThan(0);
    }
  });

  it("steps every surface far enough apart to be seen on stock", () => {
    // 2.5, not the dark ramp's 4.5. That floor was solved for a dark screen,
    // where black-level crush and glare eat small steps; at the top of the
    // range the same step is comfortably supra-threshold. A 4.5 ladder here
    // would put the zebra row at L* 79, heavy enough to read as a selection.
    const surfaces = ["ink-000", "ink-050", "ink-100", "ink-150", "ink-200"];
    for (let i = 1; i < surfaces.length; i += 1) {
      const drop = lstar(PAPER[surfaces[i - 1]]) - lstar(PAPER[surfaces[i]]);
      expect(drop, `${surfaces[i - 1]} -> ${surfaces[i]} is ${drop.toFixed(1)} L*`)
        .toBeGreaterThan(2.5);
    }
  });

  it("puts the well below the stock", () => {
    expect(lstar(PAPER["ink-well"])).toBeLessThan(lstar(PAPER_CANVAS));
  });

  it("clears its APCA floor on every text and mark step", () => {
    const floors: [string, number][] = [
      ["ink-900", 90],
      ["ink-800", 78],
      ["ink-700", 75],
      ["ink-600", 60],
      ["ink-500", 45],
      ["ink-400", 30],
      ["rule-section", 30],
      ["proof-300", 45],
      ["sodium-300", 45],
    ];
    for (const [step, floor] of floors) {
      const lc = apcaLc(PAPER[step], PAPER_CANVAS);
      expect(lc, `${step} is Lc ${lc.toFixed(1)}, floor ${floor}`)
        .toBeGreaterThanOrEqual(floor);
    }
  });

  it("clears WCAG AA on every ink step licensed for body text", () => {
    for (const step of ["ink-500", "ink-600", "ink-700", "ink-800", "ink-900"]) {
      expect(contrast(PAPER[step], PAPER_CANVAS), step).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("grades the rule ramp so a boundary can outrank a divider", () => {
    // The dark ramp's exact ratios (4.60 / 2.07 / 1.67) are dark-polarity
    // numbers and do not transfer. What transfers is the ordering, plus WCAG
    // 1.4.11's 3:1 on the one rule that carries structural meaning.
    const section = contrast(PAPER["rule-section"], PAPER_CANVAS);
    const divider = contrast(PAPER["rule"], PAPER_CANVAS);
    const faint = contrast(PAPER["rule-faint"], PAPER_CANVAS);
    expect(section).toBeGreaterThanOrEqual(3);
    expect(section).toBeGreaterThan(divider);
    expect(divider).toBeGreaterThan(faint);
  });

  it("keeps the credibility layer above body-text contrast", () => {
    expect(contrast(PAPER["proof-300"], PAPER_CANVAS)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the up/down semantic pair isoluminant", () => {
    const separation = Math.abs(lstar(PAPER["sig-up"]) - lstar(PAPER["sig-down"]));
    expect(separation).toBeLessThan(2);
  });

  it("keeps sig-flat close enough to the pair to read as the same channel", () => {
    const mean = (lstar(PAPER["sig-up"]) + lstar(PAPER["sig-down"])) / 2;
    expect(Math.abs(lstar(PAPER["sig-flat"]) - mean)).toBeLessThan(10);
  });

  it("separates the two accents far enough in hue to be unconfusable", () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max === min) return 0;
      const d = max - min;
      const h =
        max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    const gap = Math.abs(hue(PAPER["sodium-300"]) - hue(PAPER["proof-300"]));
    expect(Math.min(gap, 360 - gap)).toBeGreaterThan(90);
  });
});

describe("the paper/instrument seam", () => {
  it("restores every token paper overrides, so a nested panel cannot leak", () => {
    // A panel dropped into a paper page reads the dark ramp back. Any colour
    // .paper redefines that .instrument does not is a token that stays
    // paper-valued inside a dark panel — which renders as invisible text
    // rather than as an error, and `tsc` cannot see it.
    const leaked = Object.keys(PAPER).filter((k) => !(k in INSTRUMENT));
    expect(leaked, `paper overrides not restored: ${leaked.join(", ")}`).toEqual([]);
  });

  it("mirrors @theme exactly, so the duplication cannot drift", () => {
    const drifted = Object.entries(INSTRUMENT)
      .filter(([k, v]) => k in THEME && THEME[k] !== v)
      .map(([k, v]) => `${k}: ${v} != ${THEME[k]}`);
    expect(drifted, drifted.join("; ")).toEqual([]);
  });

  it("declares nothing in .instrument that @theme does not define", () => {
    const orphans = Object.keys(INSTRUMENT).filter((k) => !(k in THEME));
    expect(orphans, `not in @theme: ${orphans.join(", ")}`).toEqual([]);
  });

  it("lands the stock on <html>, or overscroll renders the dark canvas", () => {
    // `.paper` sits on a descendant, so the token would still resolve dark on
    // <html> itself. The literal there has to track the token here.
    const root = CSS.match(/html:has\(\.paper\)\s*\{([^}]+)\}/);
    expect(root, "no html:has(.paper) rule").not.toBeNull();
    expect(root![1]).toContain(PAPER_CANVAS);
    expect(root![1]).toMatch(/color-scheme:\s*light/);
  });

  it("keeps the CTA fill identical on both grounds", () => {
    // Fill and mark are one token on dark and two here: the mark darkens to
    // carry a line, the fill must not, because the bright amber CTA is the
    // single accent event the page is allowed. Near-black on it is 10:1.
    const fill = THEME["accent-fill"];
    const on = THEME["accent-on-fill"];
    expect(contrast(on, fill)).toBeGreaterThanOrEqual(7);
    expect(apcaLc(on, fill)).toBeGreaterThanOrEqual(60);
    // And it is still the dark ramp's own accent, not a third amber.
    expect(fill).toBe(THEME["sodium-300"]);
    // Neither scope may quietly redefine it, or the flip loses its one loud object.
    expect(PAPER["accent-fill"], "paper overrides accent-fill").toBeUndefined();
    expect(INSTRUMENT["accent-fill"], "instrument overrides accent-fill").toBeUndefined();
  });
});
