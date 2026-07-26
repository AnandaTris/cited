# Cited — Design System Specification
### Research-backed art direction for a dark, dense, numeric AI-visibility instrument
*Compiled 2026-07-26. Every claim carries a source URL, an explicit assumption, or an `UNVERIFIED` flag.*

---

## Part −3 — Polarity becomes the reader's, 2026-07-27

**Part −2 decided which ground each route printed on. This hands that decision to the reader, and keeps the instrument dark on both.**

Part −2's mechanism was already two-thirds of a theme system: a `.paper` scope that redefines the ink ramp to normal polarity, and an `.instrument` scope that redefines it back. What it lacked was a way for anyone but the URL to choose. `/`, `/scan` and the auth pages hardcoded `className="paper"` and each exported `viewport = { colorScheme: "light" }`; `/app` and `/dashboard` stayed dark. Polarity was a fact about the route.

### How the choice is expressed

`<html>` carries two attributes, both stamped before first paint:

| Attribute | Values | Meaning |
|---|---|---|
| `data-theme` | `light` \| `dark` | The **resolved** polarity. What the ink ramp keys off. |
| `data-theme-choice` | `system` \| `light` \| `dark` | What the reader **asked for**. `system` is not a third polarity. |

The light ramp is declared once, under a selector list:

```css
:root[data-theme="light"],
.paper { /* … */ }
```

`.paper` survives as a **local** scope, so a light region can still be placed inside a dark page by hand. Specificity does not decide the `.instrument` seam and never did: these are custom properties, so a declaration on the element always beats one inherited from an ancestor, whatever the ancestor's specificity.

Per Next's *preventing flash before hydration* guide, the resolver is an inline `<script>` in `<head>` and `<html>` carries `suppressHydrationWarning`. Without the latter React treats the changed attributes as a hydration error, client-renders the tree, and *discards* the correction.

### The depth layer had to be tokenised first

`.raised`, `.raised-strong`, `.well`, `.dotfield`, `.gridfield` and both `.spot` lamps were each defined twice — once with dark literals, then again under a `.paper X` descendant selector with light ones. Nine tokens replace the second copy (`--color-ring-inset`, `--color-well-shade`, `--color-texture-dot`, `--color-texture-grid`, the four `--color-spot-*`, plus `--color-scrim`), so the geometry lives in one rule and only the colour moves.

This is a maintenance change, not a rendering one — verified in the browser: a non-instrument `.raised` on stock still computes exactly `rgba(19,28,41,0.05)` ring plus `rgba(255,255,255,0.7)` lip. What it buys is that the seam now fixes *itself*: a nested `.instrument` redeclares the tokens on itself. The `.paper X` form could not do that, because `.paper .raised` (0,2,0) outranks `.raised` (0,1,0) regardless of what sits between them.

Two rules survive as descendant selectors, because on the other ground the effect does not exist at all rather than changing colour: `.instrument`'s licensed drop shadow, and `--shadow-overlay`. The shadow is scoped `:not(.bleed)` — the closing CTA band wears `.instrument` only to pin the dark ramp so near-black type reads on amber, and a full-bleed band has no margin to cast a shadow into.

### What dark mode costs on `/`

Stated plainly, because it is the one real regression. Part −2's central device was the instrument as the dominant figure–ground object, and it was dominant **because it was dark on stock** — an APCA Lc ~95 event, 15.0% of first-viewport pixels as one contiguous object. In dark mode that inverts to `ink-050` on `ink-000`: two surface steps plus `.raised`. That is precisely the Part −1 composition, which measured 89.1% of pixels inside one luminance band.

Dark mode is therefore the measurably weaker of the two grounds on the marketing page. It is coherent, legible and fully documented — but it is not the page Part −2 argued for, and light remains the default for anyone whose OS has not said otherwise.

### Verified

`tsc --noEmit` clean · **372 tests across 13 files** · `next build` succeeds, 23 routes · no horizontal overflow at 390px on any route · zero console errors on `/`, `/scan`, `/login`, `/dashboard` in both polarities (so no hydration mismatch) · focus ring resolves to the full `inset 1px #996821` + `3px` glow on stock · keyboard: arrows move and select, wrap, Home/End jump, `system` clears storage.

`tests/theme.test.ts` holds the properties prose cannot: no `.paper X` rule without a root-attribute counterpart, `CANVAS` matching `--color-ink-000` in each scope, no route re-exporting `colorScheme`, the init script's resolution table including its throw path, no `box-shadow` on the toggle's selected cell, and the flip transitioning colour only.

---

## Part −2 — The ground, decided 2026-07-27

**`/`, `/scan` and the auth pages print on stock. The product stays dark. The entire 14-step Ink ramp is now spent on one thing: the embedded instrument.**

This was the single highest-rated recommendation of the original research and the one thing Part −1 did not do, on the grounds that it was a brand-identity call rather than a craft one. `ROADMAP.md` §4.5 held it open and gated further polish on `/` behind it. It is now decided and shipped.

### Why the dark rebuild was not enough

Part −1 fixed flatness and did not fix dominance. Measured on the shipped page at 1440×900, the first viewport still sat **89.1% inside a single 10-point luminance band**, and sections 04/05/07/08 were four dense dark tables in a row. The hero instrument — the object the whole page exists to show — was two surface steps from its own background and read as a slightly different rectangle.

A `#141920` panel dropped onto stock is an **APCA Lc ~95 figure–ground event**. That is the dominant object the composition never had, and it is the *product* doing the attracting rather than an ornament.

### The ground is cool, and that is the load-bearing constraint

Warm cream (~`#F4F1EA`) under a high-contrast serif with a terracotta accent is itself one of the three looks AI-assisted design currently defaults to. Flipping to cream would have traded a named tell (§ Part −1: near-black with one bright accent, *and* broadsheet hairlines) for a different named tell.

Paper is solved at **hue 258 — the Ink ramp's own hue**. That is not a new rule; it is §2.3's existing rule surviving the polarity change: *cold near-neutrals so the single warm accent is the only warm object on the page.*

```css
--color-ink-000: #f7f9fc;   /* the stock. L* 97.9, cool, not white */
```

Not pure white, so a nested bezel and a form field still have somewhere lighter to go.

### What the solver had to redecide rather than mirror

Mirroring the dark hexes would have been wrong four times over. Each of these is asserted in `tests/tokens.test.ts`.

| # | Finding | Consequence |
|---|---|---|
| **1** | **Surface steps are ~2.9 L\*, not 4.5.** The 4.5 floor was solved for a *dark screen*, where black-level crush and ambient glare eat small steps. At the top of the range the same step is comfortably supra-threshold. | A 4.5 ladder would have put the zebra row at L\* 79 — a stripe heavy enough to read as a selection. |
| **2** | **The ink ramp's index order encodes a dark-polarity assumption.** In normal polarity an Lc-30 axis mark lands at L\* 75 while a 2.07:1 divider lands at L\* 72. | Mirroring would invert the ladder, so marks read *fainter* than the rules they sit on. Every step is re-solved to keep the ladder monotonic. |
| **3** | **`rule-section` stops coinciding with `ink-400`.** On dark those were the same value; on paper WCAG 1.4.11's 3:1 for a meaningful non-text boundary is materially darker than an axis mark needs. | Solved independently. |
| **4** | **The accent ramps reverse.** `sodium-300` is Lc 30 on stock and cannot carry text or a rule; `proof-300` lands at Lc 37, *under the Lc 45 floor the tests already assert for the credibility layer*. | Each index keeps its role and the ramp runs the other way. What was the palest tint on dark is the darkest value here; `sodium-700` / `proof-700` become the pale opaque surface fills. |

One more, which is the reason a role token exists at all:

**5. The CTA fill does not move.** On dark, fill and mark are one token. On paper they separate — the mark darkens to `#996821` to carry a line, but the fill must not, because near-black on `#ffaf3d` is **10.06:1**. `--color-accent-fill` is declared once in `@theme` and overridden by neither scope, so the loudest object on the page is literally the same colour it was before the flip.

### The lower ramp is spaced by WCAG, not APCA

Solved purely on APCA floors, `ink-500` lands at L\* 53 — Lc 64 against a floor of 45, and **3.80:1, which fails AA**. Axis labels, run counts and timestamps are normal-size text. The dark ramp got AA for free at these roles; on paper it has to be paid for, and a product positioned on honesty does not ship sub-AA type to save four points of lightness. `ink-400` through `ink-900` are spaced on contrast instead.

### How it is wired

Redefining custom properties in a scope, not rewriting components. `ink-250` is 131 uses across `src/` and `ink-900` is 102 — a token-by-token migration would have touched 400+ class names and broken silently wherever it missed.

```
.paper        flips ink, rules and both accent ramps to normal polarity
.instrument   restores the dark ramp, and must appear AFTER .paper in source
html:has(.paper)   lands the stock on <html>, or overscroll paints dark
```

A component written against the dark ramp renders correctly on stock **without being touched**. `AnswerInstrument`, `DriftReferee`, `ChannelWipe`, `RecordTape` and `ScanConsole` opt back out.

**The rule for what is an instrument: a readout the machine produced.** A live record, a chart of measurements, an answer an assistant actually returned. A table *we* authored describing what we measure is paper. That rule is also what broke up the four-dark-tables run — it fell out of the semantics rather than being arranged.

### One prohibition relaxed, and why

| §2.11 prohibition | Verdict |
|---|---|
| No drop shadow except `--elev-overlay` | **RELAXED, on `.instrument` only.** Elevation on paper cannot be expressed by stepping the surface: there is nowhere lighter than the stock to go. The dark ramp's entire depth device is unavailable here *by construction rather than by taste*. One token, cool-tinted rather than black, tight and short — a haze reads as a 2015 card. |

> **Correction, 2026-07-27.** The row above used to end "`.raised`'s lit top edge inverts to a shaded one." **The stylesheet has never done that, and should not.** A panel on stock is `ink-050` (`#eef1f4`) — *darker* than the ground, because there is nowhere lighter than `#f7f9fc` to go. A shaded top edge on a surface already darker than its ground reads as a hole in the page, so the edge stays lit (`rgba(255,255,255,0.7)`) and the ring beneath it carries the ink. The claim was written against a `--color-lip` value in `.paper` that the hardcoded `.paper .raised` rule had been overriding since Part −2 shipped, i.e. against dead code. Both are now one tokenised rule; see Part −3.

### Result, measured the same way

First viewport, 1440×900, before and after the flip:

| Metric | Dark | Paper + instrument |
|---|---|---|
| Pixels in the single largest luminance band | 89.1% | **76.1%** (and it is now the *ground*, not the subject) |
| Pixels in the darkest band | 89.1% | **15.0%** — this is the instrument, as one contiguous object |
| Pixels above L\* 44 | 3.3% | **80.2%** |
| Luminance bands holding >1% share | 3 | **6** |
| Chromatic pixels | 1.93% | **3.02%** |
| Amber : cyan | 4.38 : 1 | **4.43 : 1** — brand dominance preserved through the flip |

Verified: `tsc --noEmit` clean · **349 tests across 12 files** · `next build` succeeds, 23 routes · no horizontal overflow at 390px · keyboard focus ring resolves to `#996821` on stock · `/dashboard` and `/app` unchanged.

---

## Part −1 — The 2026-07-26 rebuild, and what the first pass got wrong

**This document's Part 1 research still stands. Part 2's execution was measurably flat, and Parts 2.2–2.7 have been superseded.** What follows is the correction, kept in the same file because a design spec that disagrees with its own stylesheet is worse than no spec.

### What went wrong

The first build implemented Part 2 faithfully and produced a page with no focal points. Measured from the rendered output at 1440×900:

| Metric | Shipped | Problem |
|---|---|---|
| Chromatic pixels on `/` | **0.16%** | §2.3 targeted "≤2% of lit pixels". Delivered one-twelfth of its own floor. |
| Pixels in the darkest luminance band | **87.9%** | One flat field. No figure–ground anywhere. |
| Words at ≤13px | **57.2%** | Over half the page was micro-type. |
| Words at 20–34px | **0.2%** | The tier that makes a page skimmable carried nothing. |
| Words in 11px UPPERCASE tracked mono | **458** | Label type doing body-copy work. 214 of them inside a moving marquee. |
| Surface step size | **2.5 CIE L\*** | At or below the just-noticeable difference on dark. Five nominal surfaces rendered as one. |
| Hairline vs canvas | **1.33:1 · APCA Lc 0** | Below the floor where a border reads as a boundary at all. |
| Body ink | **10.2:1 · APCA Lc 65** | Passed every WCAG checker. Failed the APCA body floor of 75. |
| Words / headings | **2,525 / 8** | One heading per 315 words. Layer-cake scanning needs one per 120–300. |

**The diagnosis was dominance, not taste.** Every token in Part 2 was individually defensible. The composition had no loudest object, no perceptible surface ladder, and no mid-scale type tier, so a reader had no choice but to read linearly — which is precisely the complaint the page drew.

Two further findings matter because they invert Part 2's own reasoning:

1. **The austerity was not buying slop-immunity.** Two of the three looks AI design currently defaults to are *near-black with a single bright accent* and *broadsheet layout with hairline rules and zero border-radius*. Part 2 specified the intersection of both. `#FFAF3E`-on-near-black is now among the most-named 2026 tells, as is monospace body copy.

2. **The hatch was actively harmful.** §2.3 made a diagonal hatch the universal mark for modelled / unqueried / degraded, reasoning that a hue would read as an alarm. The instinct was right; the execution was measurably wrong. Prestby & Greatrex, *Information Visualization* (2026), [doi:10.1177/14738716251398423](https://doi.org/10.1177/14738716251398423), N=285: signalling unreliable data with a stippled overlay produced **51% lower odds of higher trust, 60% lower odds of a correct reading, and 57% lower confidence**, with perceived risk mediating the drop. The same paper's contrast case is the important half — uncertainty shown as *legible, separable* information **raised** trust. On a product whose entire wedge is being believed about its own limits, the texture halved trust in the qualified number.

### The four corrections

**1. A perceptible ladder, solved in APCA.** Surfaces step ~5 CIE L\* instead of 2.5. Text steps are solved against APCA floors (body ≥75, secondary ≥60, captions and intervals ≥45, non-text marks ≥30) rather than WCAG ratios, because WCAG 2's ratio is symmetric and therefore a poor model for light-on-dark. Depth also gains `.raised` — a 1px inset lit top edge — which does more work than any step-size change and still satisfies "no drop shadows" literally.

**2. Proof: the honesty layer gets its own colour.** A second hue at H≈232 (`#65bde8`), meaning **not measured**. Every caveat, interval, unqueried surface, modelled label, `UNVERIFIED` flag and roadmap item. Roughly a fifth of this product's content is caveat, and Part 2 rendered all of it in the same grey as everything else or hid it behind the hatch — burying the differentiator BUSINESS.md §1 identifies as the moat. Cyan sits outside the up/down vocabulary, so a Proof-marked column still says "we could not ask" and never "you lost", which was the original reason for the hatch. There is deliberately **no Proof-coloured hatch**: a texture in a new hue is still a texture.

**3. The crosshead tier exists.** 22px serif at weight 600 (`.t-cross`) plus a 19px standfirst (`.t-stand`). Newsreader ships weights 200–800 and Part 2 used exactly one of them, which is where much of the blandness came from — hierarchy by weight was available and unspent. The `opsz` axis is **VERIFIED** live: 14.6% width delta between `opsz 6` and `opsz 72`.

**4. Section surfaces alternate.** No two consecutive bands share a surface mode. This single change moved the darkest-luminance-band share from 87.9% to 37.4% and is most of what "lots of the same colours" was describing.

### Result, measured the same way

| Metric | Before | After |
|---|---|---|
| Chromatic pixels | 0.16% | **2.76%** |
| Pixels in darkest band | 87.9% | **37.4%** |
| Pixels above L=112 | 0.57% | **2.62%** |
| Luminance bands >1% share | 4 | **7** |
| Distinct colours | 3,898 | **6,782** |
| Words at 20–34px | 0.2% | **15.2%** |
| Words / headings | 2,525 / 8 | **2,499 / 14** |
| Amber : cyan | — | **5.0 : 1** (brand still dominates) |

### Two properties are now enforced by tests, not by prose

`tests/tokens.test.ts` parses `globals.css` and asserts them, because both are the kind of thing an eyedropper edit breaks silently while every value still looks fine:

- **Surface steps stay >4.5 L\* apart.**
- **The up/down semantic pair stays isoluminant.** The shipped pair was 20.0 L\* apart (`sig-up` L\* 78.3 vs `sig-down` L\* 58.3), so a rise popped harder than a fall preattentively. On a product that publishes its formula, a palette biased toward good news is the contradiction a sceptical buyer would enjoy finding. Now within 1.0 L\*.
- **Every text step clears its APCA floor**, plus WCAG AA as a side effect.

### Prohibitions from §2.11: kept, relaxed, dropped

| Prohibition | Verdict |
|---|---|
| No purple / blue-to-purple gradient, no mesh, no blob | **KEEP** |
| Zero gradients of any kind | **RELAX.** A gradient may only be *light*: radial or linear-to-transparent, ≤8% alpha, achromatic or accent-hued, never a fill, never behind text, never on a control. Banning lighting outright is why the page had none. |
| No Inter, no Poppins, no third typeface | **KEEP.** Two faces, but now using their weight axes. |
| No `backdrop-filter`, no glassmorphism | **KEEP** |
| No three-across icon row, no icons on `/` | **KEEP** |
| No drop shadow except `--elev-overlay` | **KEEP**, and `.raised` makes it unnecessary. |
| No `font-weight: 700` | **KEEP** ceiling, but 600 is now in active use for crossheads and lead-ins. |
| `border-radius` ≤4px | **RELAX** to a licensed 8px (`--radius-3`) for the hero instrument and key-number plates — objects, not data. Data stays at 0. Three radii, each meaning something. |
| No cards | **RELAX WITH RULES.** Enclosure is not a card; the tell is the rounded-shadowed-icon-topped card. Bounded regions are permitted and needed — enclosure beats whitespace for grouping. |
| One accent under 2% of pixels | **RELAX.** Raise the budget and *concentrate* rather than sprinkle: one accent event per viewport, plus exactly one full-bleed accent band per page. A timid even palette with no dominant colour was the measured failure. |
| No scroll-triggered reveal on text | **KEEP**, and enforce it — the drift annotation lane was violating it and rendering as a 240px empty box. |
| No count-up numbers, no shimmer skeletons | **KEEP** |
| Hatch for modelled / degraded | **DROPPED for data provenance** (see the study above). Retained *only* for genuine runtime failure, where no value is being read. |
| No stock or generated photography | **KEEP** |

---

## Part 0 — Verdict up front (original, 2026-07-26 first pass)

**Keep the skeleton. Replace three of the four ingredients.**

The "instrument panel" thesis — dark, dense, numeric, hairline-ruled, serif voice against monospace data — is correct and is the right answer for a product whose positioning is *editorial honesty about measurement* (BUSINESS.md §1: the drift referee, published confidence intervals, "we never ship a rank"). Nothing in the research argues against it.

But the specific ingredients currently chosen are, in mid-2026, the four highest-frequency markers of a machine-generated page:

| Current token | Problem | Replacement |
|---|---|---|
| **Instrument Serif** | The single most-used free display serif in AI-assisted design. Condensed, high-contrast, fashion-Didone. Reads *agency deck*, not *instrument*. One weight only. | **Newsreader Variable** (opsz 6–72, wght 200–800, italic) |
| **IBM Plex Sans** as body | A third face doing almost no work is itself a tell. Plex Sans is the blandest member of its own superfamily. | **Deleted.** Two faces only. |
| **#c6f24e signal lime** | Semantically collides with "up / good / positive" in a product built entirely on up-and-down deltas. Also the default acid-green of AI-generated dark pages. | **#FFAF3E "Sodium"** — warm accent, cool semantics, zero collision |
| **IBM Plex Mono** | Acceptable but wide and fussy at 11–12px, where 80% of this product's type lives. | **Geist Mono Variable** (or TX-02 Berkeley Mono, $75, if buying) |
| **#0b0c0e / 1px hairlines / 4px radii** | Correct. Keep. | Sharpened into a 14-step ramp + a 0px table class |

The functional argument that decides the accent: **lime is a green.** Cited's entire chart vocabulary is *visibility went up / visibility went down*. If the brand colour is a green, every "your brand is present" mark, every positive delta, and every CTA button are the same hue family, and the reader cannot tell brand chrome from data. Amber is not in the semantic vocabulary (positive/negative/neutral), so it can carry brand, interactivity, *and* the drift annotation — which is the product's actual thesis — without ever meaning "good."

> If Ado wants to keep lime regardless: use `#B8DE45` (desaturated, darkened), forbid it from ever encoding a positive value, and switch the positive semantic to cyan `#3FC9DC`. That works. It is the second-best answer.

---

## Part 1 — Research findings

### 1.1 Typography on elite technical sites, 2026

**What the award-winning technical sites actually run.**

| Site | Display / body | Data / mono | Notable specifics |
|---|---|---|---|
| Linear | Linear Display / Linear Text (Inter-derived) | Linear Mono | Display 80px, wght 600, lh 1.05, tracking **−3.0px**; body 16/1.5/−0.05px; eyebrow 13px wght 500 **+0.4px**. Weight **510** — a custom variable stop between Regular and Semibold. OpenType `cv01` + `ss03` mandatory. ([DESIGN.md](https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md), third-party extraction — `UNVERIFIED` against first-party) |
| Raycast | Inter with `font-feature-settings: "calt","kern","liga","ss03"` | — | display-xl 64/600/1.1; heavy negative tracking at display sizes. Single family from 11px badges to 64px hero. ([DESIGN.md](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/raycast/DESIGN.md)) |
| Vercel | Geist Sans + **Geist Mono for headings** | Geist Mono | heading-72/72, heading-40/48, heading-24/32, copy-16/24, copy-14/20, label-12/16. Line-height locked to 4px multiples. ([designsystems.one](https://www.designsystems.one/design-systems/vercel-geist)) |
| Stripe | Söhne variable, **wght 300 at 48–56px display** | — | `ss01` enabled globally (single-storey *a*). Light-weight headlines are the anti-convention move. ([shadcn.io/design/stripe](https://www.shadcn.io/design/stripe), [refero](https://styles.refero.design/style/48e5de76-05d5-4c4e-a269-c7c245b291ec)) |
| Supabase | Circular; **hierarchy by size, not weight — no 700 anywhere** | Source Code Pro | ([Supabase design system](https://supabase.com/design-system)) |

**Four transferable rules, all verified across ≥3 of the above:**

1. **Tracking is a function of size, and it is always negative above 20px.** −0.005em at 20px → −0.012em at 28px → −0.018em at 44px → −0.022 to −0.03em at 64px+. Linear's −3.0px at 80px is −0.0375em. Untracked large type is the most common single reason a page reads amateur.
2. **Positive tracking exists in exactly one place:** uppercase micro-labels ≤13px, at +0.04 to +0.10em. Linear's eyebrow is +0.4px at 13px (+0.031em); Raycast's caption-sm is +0.4px at 12px.
3. **Line-height is inverse to size and snaps to the 4px grid.** 1.0–1.1 at display, 1.4–1.6 at body, 1.2–1.3 at labels. Vercel locks every line-height to a multiple of 4.
4. **Weight range is narrow.** Nobody elite uses 700. Linear tops at 600 and lives at 510. Supabase has no bold at all. Stripe *headlines at 300*. Bold is how templates create hierarchy; size, colour, and tracking are how designed pages do it.

**Why editorial serif + monospace works, and when it reads as costume.**

The pairing works when the two faces have **non-overlapping jobs that map to real content types**. In a scientific journal: serif carries argument, mono carries measurement, and no reader has to be told. It reads as costume when:

- The serif is used for UI chrome (buttons, tabs, nav) — serif has no business in a control.
- The mono is used for prose longer than ~12 words — mono is a *tabular* device; running mono is set dressing.
- The serif is a **high-contrast condensed display face** (Instrument Serif, Playfair, Bodoni) rather than a text face with an optical-size axis. Fashion-Didone on a data product is the visual equivalent of a lab coat with shoulder pads.
- There are three faces. The third face is always the tell — it means no one decided.
- The mono has ligatures on in the UI. Coding ligatures (`=>`, `!=`) in marketing type are a costume marker.

The 2026 trend data confirms serif-on-tech is now mainstream ([madegooddesigns, Font Trends 2026](https://madegooddesigns.com/font-trends-2026/)), which raises rather than lowers the bar: the *choice* of serif is now the differentiator, not the presence of one. Editorial New and Instrument Serif are named there as the two most popular free display serifs — i.e. the two to avoid.

### 1.2 Colour in dark technical products

The pattern is consistent and narrow:

| Product | Canvas | Surfaces | Hairline | Accent count |
|---|---|---|---|---|
| Linear | `#010102` | `#0f1011` → `#141516` → `#18191a` → `#191a1b` | `#23252a` / `#34343a` / `#3e3e44` | **1** (`#5e6ad2`) |
| Raycast | `#07080a` | `#0d0d0d` → `#101111` → `#121212` | `#242728`, plus `rgba(255,255,255,.08/.16)` | **1** (red-orange) |
| Supabase | `#0f0f0f` / `#171717` | — | border contrast, **no shadows** | **1** (`#3ecf8e`) |
| Vercel | dark-as-canonical | 10-step gray scale | every divider on a deliberate step | **0** — "the ink IS the brand" |

Sources: [Linear DESIGN.md](https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md), [Raycast DESIGN.md](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/raycast/DESIGN.md), [Supabase](https://supabase.com/design-system), [Geist colours](https://vercel.com/geist/colors), [pixeldarts](https://www.pixeldarts.com/en/post/four-design-principles-behind-stripe-linear-and-vercel).

**Extracted laws:**

- **Four to five surface steps, each 3–6 sRGB points apart.** Linear's ladder is 0f→14→18→19: the last two steps are 1 point apart and still deliberate. The steps are *tiny*. Big jumps between surfaces are a template tell.
- **Two to three hairline values, not one.** A default hairline (~`#23`), a strong one for focus/active (~`#34`), and often an alpha-white variant for use over unknown backgrounds.
- **Nine to eleven neutral steps total.** Not five, not twenty.
- **Exactly one chromatic accent, and it appears on <2% of pixels.**
- **Zero drop shadows.** Both Linear and Raycast explicitly express depth through surface stepping plus 1px borders. Supabase "uses almost no shadows in its dark theme."
- **Semantic colours are text and 1px marks, never fills.** Raycast defines each semantic as a pair: the hue plus a `rgba(hue, 0.15)` "soft" — the soft is for a 1px-bordered tint at most, never a saturated Bootstrap-alert block.
- **Greys are cold and near-neutral, never warm**, unless the accent is cold (then they can drift warm for contrast).

The 2026 colour-trend reading agrees on restraint: *"one memorable accent, not a full bright palette"*, with bright tones "paired with calm neutral bases" ([AND Academy](https://www.andacademy.com/resources/blog/graphic-design/color-trends-for-designers/)). Acid green is explicitly named as a 2026 pattern — which is precisely why it no longer differentiates.

### 1.3 Layout and density

- **Max-widths are narrower than instinct.** Stripe's content column is **~1080px** with the nav going to 1264px. Data-dense dashboard convention is a 1280px 12-column grid with an **8px gutter** and a **240px sidebar / 56px header** ([designmd.app](https://designmd.app/library/data-dense-dashboard/), [shadcn.io/design/stripe](https://www.shadcn.io/design/stripe)).
- **Hairline rules replace cards for section separation.** Stripe: *"no decorative elements — just a quiet horizontal rule that resets the page rhythm... there are no shadows, no background shifts between sections."*
- **Section gaps clamp.** `clamp(4rem, 8vw, 8rem)` is the dashboard convention; Linear and Raycast both define a discrete `section: 96px` token.
- **Table rows: 36px, monospace numerals, right-aligned, sticky headers, zebra striping.** ([designmd.app](https://designmd.app/library/data-dense-dashboard/))
- **The 2026 layout move away from grids is toward asymmetry and single-pixel borders** — "Tactile Brutalism... sharp geometry, stark contrasts, and single-pixel borders," and "anti-grid layouts challenge the rigid uniformity of the past decade" ([line25](https://line25.com/articles/web-design-trends-2026/)). Bento fatigue is named explicitly.
- **How elite sites avoid the centred-column-of-cards:** a persistent off-centre structural element. Stripe uses a full-bleed rule. Linear uses full-bleed product imagery breaking the container. The reusable device is a **spine** — a narrow persistent left column carrying section indices/metadata that forces all content off-centre without needing decoration.

### 1.4 Motion

The most concrete source is Vercel's design-engineering guidance, attributed to Emil Kowalski ([mcpservers.org/agent-skills/vercel/emil-design-eng](https://mcpservers.org/agent-skills/vercel/emil-design-eng)):

**Durations:** button press feedback 100–160ms · tooltips/small popovers 125–200ms · dropdowns/selects 150–250ms · modals/drawers 200–500ms · marketing/explanatory may exceed 300ms. **Core rule: UI animations stay under 300ms.**

**Easings — the three curves used:**
```
--ease-out:     cubic-bezier(0.23, 1,     0.32, 1)      /* entering, appearing */
--ease-in-out:  cubic-bezier(0.77, 0,     0.175, 1)     /* on-screen movement, morphing */
--ease-drawer:  cubic-bezier(0.32, 0.72,  0,    1)      /* iOS-like drawer */
```
Built-in CSS easings are "too weak and lack the punch that makes animations feel intentional." **Never `ease-in` in UI** — it delays movement at the exact moment users are watching.

**What to animate at all — the frequency test:**

| Frequency | Decision |
|---|---|
| 100+ times/day (keyboard shortcuts) | **No animation, ever.** Raycast's palette has no open/close animation; that is optimal. |
| Tens of times/day (hover, list nav) | Remove or drastically reduce |
| Occasional (modal, drawer, toast) | Standard |
| Rare / first-time (onboarding) | Delight permitted |

**Property discipline:** `transform` and `opacity` only. Never `width/height/margin/padding`. In Framer Motion, `x`/`y`/`scale` shorthands are **not** hardware-accelerated — use full transform strings. Scroll-driven CSS animations run on the compositor and hold 60fps even under main-thread load; JS scroll listeners and IntersectionObserver do not ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations/Timelines), [cssawwwards](https://cssawwwards.com/blog/css-scroll-driven-animations-guide-2026)). Browser support for scroll-driven animations was reported at ~84% global mid-2026 — `UNVERIFIED`, single secondary source; verify on caniuse before shipping without a fallback.

**Reads expensive:** interruptible CSS transitions (a toast re-triggered mid-flight resolves smoothly rather than restarting); `transform-origin` set to the trigger, not the centre; `scale(0.97)` on `:active` at 160ms; percentage-based `translateY(100%)` so motion scales with content; `clip-path: inset()` reveals; a first-hover delay on tooltips that is skipped on subsequent hovers.

**Reads cheap:** identical fade-in-and-up on every element on scroll; `ease-in`; toasts starting from `scale(0)`; hover states that do nothing; buttons that snap; any animation over 400ms on a control; staggered reveals of more than ~6 items.

### 1.5 The five "impossible to skip" patterns

Interactive demos above the fold replacing static screenshots is the dominant 2026 pattern, with embedded demos raising time-on-page ([SaaSFrame](https://www.saasframe.io/blog/10-saas-landing-page-trends-for-2026-with-real-examples), [saashero](https://www.saashero.net/design/landing-page-design-inspiration-2026/)). The three traits shared by SaaS pages converting >4% visitor-to-trial: pricing visible without a sales call, real product visuals in the hero, and a primary CTA repeated every scroll-height — `UNVERIFIED`, agency-blog sourced, no methodology published.

| # | Pattern | Executed well by | Why it holds attention |
|---|---|---|---|
| **1** | **Type your own input, get a real result** | **Resend** (send yourself an email from the hero); **Clerk** (a working sign-in component, not a picture of one) | Converts a claim into a personal fact in under 5 seconds. The visitor's own data is the only content they cannot skim past. |
| **2** | **Ambient live data proving the system is running** | **Liveblocks** (other visitors' cursors on the marketing page); **Vercel** (live deploy feed); **Val Town** (code evaluated in-page) | Motion that is *not decoration* — it is evidence. Cannot be faked by a competitor with a screenshot. |
| **3** | **One artifact that persists and accretes through scroll** | **Stripe** (the gradient/globe carried across sections); **Framer** (hero is a site being built in Framer, components animate on hover) | The reader's model of the object is being built, so leaving mid-scroll feels like leaving mid-sentence. Beats N independent scroll-reveals. |
| **4** | **Before/after against a system the reader already uses** | **Linear** (against Jira); **Cursor** (against a plain editor) | Anchors to an existing frustration rather than an abstract benefit. Strongest when the "before" is the reader's incumbent tool, shown accurately. |
| **5** | **Keyboard-first interaction on the marketing page itself** | **Linear** (⌘K works before you sign up); **Raycast** | A credibility signal legible only to the target audience. Costs nothing, and self-selects the reader you want. |

### 1.6 AI-slop tells, current as of mid-2026

Compiled from [925studios](https://www.925studios.co/blog/ai-slop-web-design-guide), [sailop](https://www.sailop.com/blog/ai-slop-2026-state-of-the-ai-generated-web), [monet.design](https://www.monet.design/blog/posts/escape-ai-slop-landing-page-design).

**Colour**
- Gradient running Tailwind `blue-600` → `purple-500`/`pink-500` in the hero or primary CTA. Named as *"the single most reliable visual fingerprint."*
- Any mesh gradient, animated blob, or radial glow behind the hero.
- Acid green or emerald as the sole accent on near-black (2025–26 successor to the purple gradient).
- Colour used decoratively rather than semantically.

**Typography**
- **Inter** (or Poppins) with a system fallback and no second considered face.
- No tracking adjustment at display sizes.
- Bold (700) used as the only hierarchy device.
- Gradient-filled text.

**Layout**
- Uniform 16px radius on everything; identical 24px padding everywhere; uniform card heights.
- Icons from Lucide or Heroicons in a **three-across feature row** with a title and two lines of body.
- Bento grid used because it is a bento grid.
- Everything centred; a single column of cards down the page.
- Glassmorphism panels (`backdrop-filter: blur()` + white 10% fill + white 20% border).
- Emoji as bullets or as section icons.

**Section rhythm**
- The canonical order: `nav → hero → logo strip → 3-feature row → testimonials → pricing (3 cards, middle one "Most popular") → FAQ accordion → CTA band → footer`. Real pages show far higher structural variance.

**Copy**
- "Build the future of work," "Your all-in-one platform," "Scale without limits," "Effortlessly," "Seamlessly," "AI-powered," "Streamline your workflow."
- Em-dash frequency 4–6× a 2019 baseline per 1,000 words (`UNVERIFIED` — single source, no methodology; directionally useful).
- Rule-of-three parallel constructions in every heading.

**Motion**
- The same fade-in-and-up on every element on scroll, identical timing.
- Hover states that do nothing; buttons that snap with no transition.
- Or the inverse: animation on everything, including things that appear 100× a day.

**Imagery**
- Stock photography of teams around laptops; AI-generated illustration with the characteristic "too smooth, too symmetrical, plastic" quality.

---

# Part 2 — The Cited specification

## 2.1 Principle

> **Cited is a measuring instrument that publishes its own error bars.**

Three consequences that govern every token below:

1. **Every number appears with its uncertainty.** A metric without a run count and a confidence interval is a design bug, not just a copy omission. This is the one thing competitors structurally cannot do (BUSINESS.md §1) and it must be visible in the *typography*, not buried in a tooltip.
2. **Absence is a first-class state.** "Your brand was not mentioned" is Cited's most important reading. It gets a dedicated visual: an empty cell with a hairline and nothing in it. Never a grey dot, never a zero, never a red X.
3. **The serif speaks; the mono measures.** If a string is a claim, argument, or annotation, it is Newsreader. If it is a value, label, control, or identifier, it is Geist Mono. There is no third case.

---

## 2.2 Typography

### Font stack

```css
--font-display: "Newsreader Variable", "Newsreader", ui-serif, Georgia, "Times New Roman", serif;
--font-mono:    "Geist Mono Variable", "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace;
/* No sans. Deleted deliberately. */
```

**Newsreader** (Production Type, SIL OFL, Google Fonts). Variable: `opsz 6–72`, `wght 200–800`, upright + italic. `UNVERIFIED` — my fetch of the Google Fonts specimen failed; confirm the axis ranges and that the `opsz` axis is exposed in the Google Fonts CSS2 API before wiring. If `opsz` is not exposed, self-host the variable file from the [Production Type GitHub release](https://github.com/productiontype/Newsreader).

Why Newsreader over Instrument Serif:
- **It has a real optical-size axis.** At `opsz 72` it sharpens and tightens; at `opsz 16` it opens up for reading. Instrument Serif has one master and one weight, so it is wrong at every size except the one it was drawn for. An optical-size axis is the closest thing typography has to an instrument calibration, which is on-brief in a way nothing else is.
- Low-to-moderate contrast, sturdy serifs, slight ink-trapping — reads *journal*, not *fashion magazine*.
- 200–800 weight range means hierarchy can be built without ever reaching for 700.
- Materially less used in 2026 than Instrument Serif or Editorial New.
- The name is a free gift for a product about what machines read and cite.

**Geist Mono** (Vercel, SIL OFL). Variable 100–900, tabular by default, compressed proportions, sharp terminals, pairs cleanly against a serif because it is industrial-neutral rather than characterful. Turn **ligatures off** (`font-variant-ligatures: none`).

> **Paid upgrade, if there is $75:** replace Geist Mono with **TX-02 Berkeley Mono** ([usgraphics.com](https://usgraphics.com/products/berkeley-mono)) — *"the objectivity of machine-readable typefaces of the 70's with humanist sans-serif qualities,"* and reportedly the most-coveted paid programming font of 2026 ([madegooddesigns](https://madegooddesigns.com/best-monospace-fonts-2026/)). It is the single highest-leverage purchase available to this product and would make the whole system unmistakable. Verify the webfont licence tier covers a commercial marketing site. `UNVERIFIED` — I did not read the licence.

### Feature settings

```css
/* global */
font-variant-ligatures: none;

/* every element that can contain a changing number */
.tnum { font-variant-numeric: tabular-nums slashed-zero; }

/* Newsreader running text only */
.prose { font-variant-numeric: oldstyle-nums proportional-nums; }
```
Old-style figures in serif prose, lining tabular figures in every mono context. That split is the single most "designed" detail in the system and costs one line.

### Type scale

**Display / prose — Newsreader.** `opsz` is set to match the rendered size; that is the whole point of the axis.

| Token | Size (px / rem) | Weight | opsz | Line-height | Tracking | Use |
|---|---|---|---|---|---|---|
| `d1` | `clamp(40px, 6.4vw, 68px)` | 400 | 72 | 0.98 | −0.022em | Hero headline. One per page. |
| `d2` | `clamp(30px, 3.6vw, 44px)` / 2.75rem | 400 | 48 | 1.06 | −0.018em | Section opener |
| `d3` | 28px / 1.75rem | 400 | 32 | 1.16 | −0.012em | Sub-section, pricing tier name |
| `d4` | 20px / 1.25rem | 400 | 24 | 1.34 | −0.005em | Panel title, prose lead-in |
| `prose` | 17px / 1.0625rem | 400 | 16 | 1.62 | 0 | Running argument. Max measure **68ch**. |
| `prose-sm` | 15px / 0.9375rem | 400 | 14 | 1.58 | 0 | Footnotes, methodology |
| `annot` | 17px / 1.0625rem | 400 **italic** | 16 | 1.48 | 0 | **Drift annotations only.** The house voice. |

**Data / UI — Geist Mono.** All tabular unless noted.

| Token | Size | Weight | Line-height | Tracking | Case | Use |
|---|---|---|---|---|---|---|
| `metric-xl` | 56px | 500 | 0.96 | −0.03em | — | The one hero figure |
| `metric-lg` | 34px | 500 | 1.0 | −0.025em | — | KPI cell value |
| `metric-md` | 22px | 500 | 1.08 | −0.018em | — | Panel headline value |
| `metric-sm` | 15px | 500 | 1.2 | −0.01em | — | Inline delta, table emphasis |
| `data` | 13px | 400 | 1.46 | 0 | — | Table cells, default data |
| `data-sm` | 12px | 400 | 1.40 | 0 | — | Dense table, axis values |
| `ui` | 13px | 500 | 1.0 | +0.005em | — | Buttons, tabs, nav, inputs |
| `label` | 11px | 500 | 1.2 | **+0.09em** | UPPER | Column heads, eyebrows, panel labels |
| `label-lg` | 12px | 500 | 1.2 | +0.08em | UPPER | Section index in the spine |
| `micro` | 10px | 400 | 1.3 | +0.06em | UPPER | Timestamps, run counts, CI, legal |

**Enforced rules**
- Never `font-weight: 700` anywhere in this product. Ceiling is 500 in mono, 500 in serif (600 permitted once, on the hero only, if it needs it — it will not).
- Tracking is negative above 20px, zero from 13–20px, positive only on uppercase ≤12px.
- Serif is never used below 15px and never inside a control.
- Mono is never used for a string longer than ~14 words except a code block or a raw log line.
- Line-heights round to a whole px on the 4px grid wherever they land within 1px.

---

## 2.3 Colour

### Neutral ramp — "Ink" (cold, 14 steps)

Cold near-neutrals so that the single warm accent is the only warm object on the page.

```css
--ink-000: #08090B;  /* Void. Page background. */
--ink-050: #0D0F12;  /* Base panel surface */
--ink-100: #121519;  /* Raised surface, table header, sticky bar */
--ink-150: #171A1F;  /* Input fill, hover surface */
--ink-200: #1C2026;  /* Active surface, zebra row, selected */
--ink-250: #23272E;  /* Hairline — default border. THE workhorse. */
--ink-300: #2E333C;  /* Hairline strong — hover/active border, chart gridline */
--ink-400: #3D434D;  /* Non-text marks: axis rules, disabled hairline, sparkline base */
--ink-500: #5A616C;  /* Faint text: axis labels, CI values, disabled. 3.2:1 — NON-BODY ONLY */
--ink-600: #838B96;  /* Muted text: secondary, captions. 5.8:1 */
--ink-700: #B4BBC4;  /* Body text. 10.2:1 */
--ink-800: #D7DCE2;  /* High-emphasis data, table values */
--ink-900: #ECEFF2;  /* Headings, primary ink. ~17:1 */
--ink-max: #FFFFFF;  /* Reserved. Hover-on-interactive only. Never a resting state. */

--alpha-hairline:        rgba(255,255,255,0.07);  /* hairline over unknown/coloured bg */
--alpha-hairline-strong: rgba(255,255,255,0.14);
```

Contrast measured against `--ink-000`. `--ink-500` fails WCAG AA for body copy at 3.2:1 — it is licensed for axis labels, confidence intervals, and disabled states **only**, all of which are non-essential duplicated information. Everything load-bearing sits at `--ink-600` or above.

Surface steps are 3–6 points apart, matching Linear's ladder.

### Accent — "Sodium"

Sodium-vapour amber, ~589nm. One accent. Target ≤2% of lit pixels on any screen.

```css
--sodium-100: #FFE0AE;  /* Accent text on accent-tinted surface */
--sodium-200: #FFC875;  /* Hover state of accent text/icon */
--sodium-300: #FFAF3E;  /* ★ THE ACCENT. Brand, focus, drift, active. 10.9:1 on void */
--sodium-400: #E08D22;  /* Pressed / active */
--sodium-500: #8A5410;  /* Accent hairline, chart annotation stem */
--sodium-tint: rgba(255,175,62,0.10);  /* 1px-bordered tint fill. Never a solid block. */
--sodium-glow: rgba(255,175,62,0.22);  /* Focus ring only */
```

Distinct from Tailwind `amber-400` (#FBBF24, yellower) and `orange-400` (#FB923C, redder).

**Where Sodium is allowed — the complete list. Nowhere else.**
1. The primary CTA (one per viewport, maximum).
2. Focus rings.
3. The active/selected state of exactly one element at a time.
4. **Drift annotation marks and their leader lines** — the signature use.
5. The "your brand" series in any chart where competitors are also plotted.
6. The wordmark dot.

### Semantic — cool, so it can never be mistaken for brand

```css
--sig-up:      #3FD9AE;  /* Positive delta, visibility gained, positive sentiment */
--sig-down:    #F0566B;  /* Negative delta, visibility lost, negative sentiment */
--sig-flat:    #7C8490;  /* No change, neutral sentiment */
--sig-absent:  transparent; /* NOT MENTIONED. Renders as an empty hairline cell. */

--sig-up-tint:   rgba(63,217,174,0.09);
--sig-down-tint: rgba(240,86,107,0.09);
```

**Rules that stop this reading as Bootstrap:**
- Semantic colour is applied to **type and 1px marks only**. There are no filled semantic chips, no coloured alert boxes, no rounded pills with white text on green.
- A delta renders as: `▲ 4.2` where the triangle is a 6px CSS glyph in the semantic hue and the number is `metric-sm` in `--ink-800`. **The number is never coloured; only the direction mark is.** This is the difference between a dashboard and an instrument.
- Sentiment renders as a 2px × 12px vertical tick, not a badge.
- "Absent" renders as an empty cell with `--ink-250` hairlines and nothing else. Emptiness is the most legible thing on a dense grid.
- Warnings and errors do **not** get a colour. A degraded scan, a rate-limited engine, or a stale run gets a **diagonal hatch** at `--ink-300` on 6px pitch plus a `label` in `--ink-600`. Colour is too scarce here to spend on chrome states.

### Assistant series colours (tuned)

`src/lib/types.ts` currently carries brand-true hexes. Six saturated hues at full chroma on a dark instrument reads as confetti and collides with Sodium (Copilot `#f59e0b`) and near-collides (Claude `#d97757`). Tune to a controlled categorical scale at roughly matched lightness, and use them **only as 2px series strokes and 8×2px legend keylines — never as fills**.

| Assistant | Brand hex (current) | **Tuned series hex** | Note |
|---|---|---|---|
| ChatGPT | `#10a37f` | `#2FBF97` | lightened to match set |
| AI Overviews | `#4285f4` | `#5A9BF6` | |
| Gemini | `#8b5cf6` | `#9B87F5` | chroma reduced |
| Perplexity | `#20b8cd` | `#38BFD4` | |
| Claude | `#d97757` | `#DC7B5E` | pushed red, away from Sodium |
| Copilot | `#f59e0b` | `#B79A5E` | **deliberately desaturated to a warm grey-gold** — it is the 4%-weight engine and it must never compete with the accent |

Losing Copilot's brand yellow is a real cost. It is worth it: one warm saturated hue on the page, and it belongs to Cited.

---

## 2.4 Spacing

4px base. Named, not numeric-in-markup.

```css
--s-05:  2px;   --s-1:  4px;   --s-2:  8px;   --s-3:  12px;
--s-4:   16px;  --s-5:  20px;  --s-6:  24px;  --s-8:  32px;
--s-10:  40px;  --s-12: 48px;  --s-16: 64px;  --s-20: 80px;
--s-24:  96px;  --s-32: 128px; --s-40: 160px;

/* dense sub-scale — tables and instrument rows only */
--row-tight:  28px;
--row-base:   32px;
--row-loose:  36px;
```

**Section rhythm — three values, not one.** Uniform spacing is a template tell; a three-tier rhythm is what makes a page feel edited.

| Level | Desktop | Mobile | Rule |
|---|---|---|---|
| Between major sections | `--s-32` (128px) | `--s-20` (80px) | **Always terminated by a full-bleed 1px `--ink-250` rule**, edge to edge, not inset |
| Between blocks inside a section | `--s-12` (48px) | `--s-10` (40px) | |
| Between items inside a block | `--s-4` (16px) | `--s-4` | |
| Panel internal padding | `--s-5` (20px) | `--s-4` | Header row `--s-3` `--s-4` |
| Table cell padding | `--s-2` `--s-3` | same | |

The full-bleed rule at every section boundary is the Stripe device: *the rule resets the rhythm, so the whitespace does not have to*. It lets Cited be dense without feeling cramped, because the reader gets a hard beat.

---

## 2.5 Layout

### Containers

```css
--w-page:    1240px;  /* marketing outer container */
--w-content: 1000px;  /* marketing content, offset right of the spine */
--w-prose:     640px;  /* running serif argument. ~68ch at 17px */
--w-spine:      96px;  /* the signature column */
--gutter:       24px;  /* desktop; 16px ≤1024px */
--rail:        216px;  /* dashboard left rail */
--rail-min:     52px;  /* collapsed */
--topbar:       44px;
```

12 columns, 24px gutter. Dashboard is **full-bleed** — no max-width. An instrument uses the whole glass.

### The signature layout device — the Spine

A persistent 96px left column running the entire marketing page, separated from content by a 1px `--ink-250` vertical rule that never breaks. It carries, in `label-lg` and `micro`:

```
        │
  01    │
        │
  ANSWER│
  TAPE  │
        │
  UTC   │
  14:22 │
        │
```

— the section index, the section short-name set vertically or stacked, and a live UTC clock synced to the last scan. Sticky within each section.

What it buys:
- Every piece of content is off-centre by construction. The centred-column-of-cards look becomes structurally impossible.
- The numbering is honest: the landing page *is* a sequence (measure → problem → method → evidence → price), so `01/…/09` encodes real order rather than decorating.
- It is a running instrument bezel. It is the thing someone remembers.

On ≤768px the spine collapses to a 28px horizontal bar above each section carrying `01 · ANSWER TAPE · 14:22 UTC`.

### Cards: forbidden on the landing page

There are zero cards on `/`. Content groups are separated by hairlines and position. The dashboard has **panels** — `--ink-050` fill, 1px `--ink-250`, 4px radius — and nothing else has a border box.

---

## 2.6 Border, radius, elevation

```css
--r-0:    0px;      /* data tables, the answer tape, full-bleed rules */
--r-1:    2px;      /* inputs, buttons, chips, tabs */
--r-2:    4px;      /* panels, popovers, the one radius that shows */
--r-full: 9999px;   /* avatars only. Not buttons. Not badges. */

--border:        1px solid var(--ink-250);
--border-strong: 1px solid var(--ink-300);
--border-accent: 1px solid var(--sodium-500);
```

**Rules**
- Borders are **only ever 1px**. A 2px border does not exist in this system. Emphasis comes from `--ink-300`, from `--sodium-500`, or from the inset shadow trick below — never from thickness.
- The `--r-0` class on tables and the answer tape is what separates this from every rounded SaaS dashboard. Data is not rounded.
- **No drop shadows anywhere in the product surface.** Depth is `--ink-000 → 050 → 100 → 150 → 200` plus a hairline, per Linear and Raycast.
- **Exactly one shadow token**, for detached overlays that float above the whole document (command palette, popover, dialog):
  ```css
  --elev-overlay: 0 24px 64px -20px rgba(0,0,0,0.80),
                  0 2px 8px rgba(0,0,0,0.40);
  ```
  paired with `border: 1px solid var(--ink-300)`.
- **Focus:**
  ```css
  :focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 1px var(--sodium-300),
                0 0 0 3px var(--sodium-glow);
  }
  ```
  Inset, so focus never changes layout in a dense grid.
- **Selected row** in a table: `background: var(--ink-200)` + `box-shadow: inset 2px 0 0 var(--sodium-300)` — a left tick, not a border.
- No `backdrop-filter` anywhere. Glass is a 2022 tell.

---

## 2.7 Motion

```css
/* durations */
--dur-instant: 90ms;    /* colour/opacity on hover */
--dur-fast:   140ms;    /* press feedback, tab switch, tooltip */
--dur-base:   200ms;    /* popover, dropdown, panel state change */
--dur-slow:   320ms;    /* drawer, dialog, route transition */
--dur-reveal: 460ms;    /* first-paint hero sequence only */
--dur-draw:   900ms;    /* chart line draw, once, on first view only */
--dur-tape:    28s;     /* drift ticker marquee cycle, linear */

/* easings */
--ease-out:      cubic-bezier(0.23, 1,    0.32, 1);
--ease-out-soft: cubic-bezier(0.16, 1,    0.30, 1);
--ease-in-out:   cubic-bezier(0.77, 0,    0.175, 1);
--ease-drawer:   cubic-bezier(0.32, 0.72, 0,    1);
--ease-linear:   linear;   /* tickers and determinate progress ONLY */
/* ease-in does not exist in this system. */
```

Curves are taken directly from Vercel's design-engineering guidance ([source](https://mcpservers.org/agent-skills/vercel/emil-design-eng)).

**Mapping**

| Thing | Duration | Easing |
|---|---|---|
| Button/row hover (colour, border) | `--dur-instant` | `ease` |
| Button `:active` `transform: scale(0.98)` | `--dur-fast` | `--ease-out` |
| Tooltip / popover in | `--dur-fast` | `--ease-out`, `transform-origin` at trigger |
| Tab / segmented control indicator | `--dur-base` | `--ease-in-out` |
| Panel expand, filter apply | `--dur-base` | `--ease-out` |
| Command palette | **0ms** | — (keyboard-initiated: never animate) |
| Drawer / dialog | `--dur-slow` | `--ease-drawer` |
| Chart line first draw | `--dur-draw` | `--ease-out-soft`, once per session |
| Hero answer-tape cell fill | 70ms each, 24ms stagger | `--ease-out` |
| Drift ticker | `--dur-tape` | `--ease-linear` |
| Number change in a live cell | **0ms** | — (see below) |

**The eight restraint rules**

1. **`transform` and `opacity` only.** Never `height`, `width`, `margin`, `padding`, `top`. Use `clip-path: inset()` for reveals and `scaleY` for bar growth.
2. **No scroll-triggered fade-up on text.** This is the single loudest AI tell. Copy, headings and tables appear at full opacity, immediately. The *only* scroll-triggered animations in Cited are: the chart draw, the answer-tape fill, and the before/after wipe.
3. **Scroll-driven work uses CSS `animation-timeline: view()`,** not IntersectionObserver — compositor thread, no jank under load ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations/Timelines)). Provide a static fallback where unsupported.
4. **Stagger ≤ 24ms per item, ≤ 8 items,** and only in the hero. Nowhere else.
5. **Numbers never animate.** No count-up, no odometer, no roll. A number that lies for 800ms while it tweens is the exact opposite of this product's promise. A changing value **cross-fades in place over `--dur-instant`** and the cell flashes `--sodium-tint` for 400ms. Because every number is `tabular-nums`, nothing reflows.
6. **Never animate a keyboard-initiated action.** ⌘K opens instantly.
7. **Hover effects gated:** `@media (hover: hover) and (pointer: fine)`.
8. **Reduced motion:** kill every transform and every scroll-driven animation; keep opacity and colour transitions so state changes stay comprehensible; the chart renders drawn, the tape renders filled.

**Cited-specific "expensive" details worth the effort**
- The hero tape uses CSS *transitions*, not keyframes, so a second submission mid-run resolves smoothly instead of restarting.
- Popovers set `transform-origin` from the Radix/Base UI CSS variable so they grow out of their trigger.
- Tooltip has a 400ms delay on first hover, 0ms on subsequent hovers within 800ms (`data-instant` attribute → `transition-duration: 0ms`).
- The drift ticker pauses on hover and on `:focus-within`, and each entry is a real link.

---

## 2.8 Landing page — section by section

Full-bleed 1px `--ink-250` rule between every section. Spine runs continuously down the left.

---

### `00` Nav — 44px

`--ink-000`, 1px bottom hairline, not sticky until scrolled past the hero, then sticky with `--ink-050` fill and no shadow.

Left: wordmark **Cited** in Newsreader `d4`, `--ink-900`, followed by a 3px Sodium square baseline-aligned to the *x*-height. That square is the only logo. Right: `ui` mono links — `Method · Pricing · Drift Index · Sign in` — plus one Sodium-bordered button `Run a free check`. Far right: `⌘K` in `micro` inside a 1px `--ink-300` keycap at `--r-1`.

**⌘K works on the marketing page.** It opens a real palette: jump to section, run a check on a domain, open the public drift index, view the methodology. Pattern 5 from §1.5 — costs a day, and the audience is SEO operators and agency founders who will notice.

---

### `01` Hero — **The Answer Instrument**

This is the entire page. Everything else is support.

**Layout.** No centring. Content starts at the spine edge. Left 42% is the argument, right 58% is the instrument, no gap fill, no illustration, no glow.

**Left column** (max 480px):
- `label` eyebrow: `AI SEARCH VISIBILITY · MEASURED, NOT SIMULATED`
- `d1` headline, three lines, Newsreader 400:
  > *When a buyer asks an AI which tool to use, does it say your name?*
- `prose` at `--ink-700`, 2 sentences, max 40 words. States the mechanism, not the benefit. No "seamlessly," no "AI-powered," no rule of three.
- Input row: a single 40px field, `--r-1`, `--ink-150` fill, 1px `--ink-250`, `ui` mono, placeholder `yourdomain.com`, prefilled `stripe.com`. Adjacent Sodium button `Run 6 prompts →`. Below in `micro` `--ink-500`: `Free · no account · 6 prompts × 4 engines · results in ~40s`.
- **`/` focuses the input.** The hint sits in the field's right edge as a `micro` keycap.

**Right column — the instrument.** 560px tall desktop, `--r-0`, `--ink-050`, 1px `--ink-250`.

Header strip, `--ink-100`, 32px, `label` columns: `ENGINE ⏐ RUNS ⏐ 40-RUN TAPE ⏐ VISIBILITY`

Six rows, `--row-loose` (36px), hairline-separated:

```
CHATGPT      ·42%   ▌▌ ▌▌▌  ▌  ▌▌▌▌ ▌ ▌▌   ▌▌▌▌▌   42.5% ±6.1
AI OVERVIEWS ·21%   ▌   ▌▌▌▌▌▌  ▌▌   ▌▌ ▌▌▌ ▌▌     38.0% ±7.4
GEMINI       ·14%      ▌▌  ▌ ▌▌▌▌    ▌ ▌▌▌▌  ▌     31.7% ±8.0
PERPLEXITY   ·11%   ▌▌▌▌▌ ▌▌▌ ▌▌▌▌▌▌▌ ▌▌  ▌▌▌▌▌    62.5% ±5.9
CLAUDE       ·08%      ▌      ▌▌   ▌      ▌▌       18.2% ±8.8
COPILOT      ·04%   ▌▌  ▌▌▌  ▌ ▌▌ ▌▌▌▌  ▌  ▌▌      44.0% ±9.1
```

- Engine name: `label`, `--ink-800`, preceded by a 2px × 12px keyline in the tuned series hue.
- Weight (`·42%`): `data-sm`, `--ink-500`.
- **The tape:** 40 cells, each 8px wide × 16px tall, 2px gap, `--r-0`. **Cited** = solid `--sodium-300`. **Mentioned but not cited** = 1px `--sodium-500` outline, no fill. **Absent** = 1px `--ink-250` outline only. Three states, no legend needed after five seconds of watching.
- Visibility: `metric-md` in `--ink-900`, then `±6.1` in `data-sm` `--ink-500` — **the confidence interval is set in the hero at the same visual weight as the value's own decimal.** That is the positioning, expressed typographically. Nobody else in the category can put that there.

**Behaviour.** On load, tapes fill left-to-right, 70ms per cell, 24ms row stagger, `--ease-out`. On submit, tapes clear to `--ink-250` outlines and refill against the real API (BUSINESS.md's Pulse grader, rate-limited to 6 prompts, cached per domain for 24h). Below the instrument, a `data-sm` log line streams the actual prompt currently running: `> "best payment processor for marketplaces" → chatgpt · run 14/40`.

**Why this is the right hero.** It is Pattern 1 and Pattern 2 simultaneously: the visitor's own domain, measured live, with the uncertainty shown. It is also the free lead magnet from BUSINESS.md §3 promoted from a footer link to the entire above-the-fold. The largest element on the page is a running measurement, not a sentence and not a screenshot.

**Risk, stated:** if the API is slow or an engine is rate-limited, the hero is broken in public. Mitigation: seeded demo data renders instantly for `stripe.com`; a real submission that stalls >12s degrades to a hatched row with `label` `ENGINE RATE-LIMITED · RETRYING` in `--ink-600`. Degradation must be honest, not hidden — that is the brand.

---

### `02` The Tape — public drift index

Full-bleed, 64px, `--ink-050`, hairlines top and bottom, `--r-0`. A single linear marquee, `--dur-tape` 28s, pausing on hover/focus. Real entries from the free public drift index (BUSINESS.md, weeks 3–4):

```
14 JUL · CHATGPT CITATION SET SHIFTED 31% ⏐ 12 JUL · AI OVERVIEWS ADDED 1.4 SOURCES/ANSWER (MED.) ⏐ 09 JUL · PERPLEXITY DROPPED REDDIT TO #4 SOURCE ⏐ …
```

`label` in `--ink-600`, dates in `--sodium-300`, `⏐` separators in `--ink-300`. Each entry links to the dated index page.

This is the second half of Pattern 2, and it is the only place ambient motion appears on the page. It is credible because it is *published* — the drift index is a real artifact, not a decoration.

---

### `03` The problem — before / after

`d2`: *Most of your AI traffic is filed as "Direct."*

A two-panel wipe, 480px, `--r-0`, split by a draggable 1px `--sodium-300` handle. Left: a GA4-style channel table with one enormous `Direct — 71.4%` row. Right: the same table with Direct decomposed into `ChatGPT 22.1% · Perplexity 8.4% · Gemini 5.9% · Unattributed 35.0%`, the four new rows carrying `--sodium-tint` with a 1px left tick.

Implemented as `clip-path: inset()` on the top panel, driven by pointer *and* by `animation-timeline: view()` so it self-demonstrates once as it scrolls in, then hands control to the reader.

Below, in `prose` at `--w-prose`: the 70.6% no-referrer finding, **with the `UNVERIFIED, single source` caveat shown inline in `prose-sm` `--ink-500`**, exactly as BUSINESS.md §1 states it. Publishing the caveat is the differentiator. Do not launder it.

Pattern 4 from §1.5, against a tool every single visitor already has open.

---

### `04` What we measure — a specification table, not a feature row

**No three-icon row. No icons at all on this page.**

A `--r-0` ruled table, full content width, header in `label` on `--ink-100`:

| MEASURE | METHOD | CADENCE | ENGINES | SHIPPED AS |
|---|---|---|---|---|
| Visibility rate | Live prompt runs, disclosed set | Weekly / daily | 6 | Rate ± CI, run count |
| Answer position | First-mention rank among named brands | Weekly / daily | 6 | Ordinal + tape |
| Cited sources | Domains the model actually linked | Weekly | 6 | Ranked domain list |
| Crawler hits | Server log / edge worker | Real time | GPTBot, ClaudeBot, PerplexityBot, … | Hit stream |
| No-referrer sessions | Session reconstruction | Real time | — | Channel decomposition |
| Drift | Fixed control prompt set | Daily | 6 | Annotated event |

Then, set apart below the rule, in `d3` and `prose`:

> **What we do not measure: a rank.** There is no ranking position in AI. We publish a visibility rate, the run count behind it, and the interval. The prompt set is disclosed.

That block is the most persuasive 40 words on the site (BUSINESS.md §1) and it earns the largest type on the section.

---

### `05` The drift referee — the scroll-driven artifact

Pattern 3. **One chart persists across three scroll states** while the copy in the spine-adjacent column changes.

Sticky chart, 380px, full content width, `--r-0`, `--ink-050`:
- Axes: 1px `--ink-400` baseline; gridlines `--ink-300` at 12% opacity; `data-sm` axis labels in `--ink-500`.
- Series: your brand in `--sodium-300` at 2px; competitors in tuned series hues at 1px; no fills, no gradients, no area shading, no dots except at annotated points.

Scroll states, driven by `animation-timeline: view()`:
1. **Raw line.** Copy: *"Every vendor shows you this line and lets you assume it's your fault."*
2. **Confidence band appears** — a `--sodium-500` 1px dashed envelope, `clip-path` reveal. Copy: *"Two identical prompts return the same brand list less than 1 time in 100."*
3. **Drift annotations appear** — vertical 1px `--sodium-500` stems at three dates, each terminating in a 5px `--sodium-300` square with a leader line to an **italic Newsreader `annot`** note in `--ink-700`:
   > *14 Jul — ChatGPT's retrieval index refreshed. Your set moved 31%. Nothing on your site changed.*

The italic serif is used **only here and in the dashboard's annotation lane.** That is the entire justification for having a serif in a data product: it is the voice of the referee, and it is visually incapable of being confused with a measurement.

---

### `06` The worklist

Two columns, 62/38, asymmetric. Left: a real diff — the third-party page a model cited, versus the client's equivalent, rendered as a `--r-0` two-column ruled comparison with present/absent marks (`--sodium-300` filled square / empty hairline cell) across `H2 coverage · entity coverage · schema · freshness · direct-answer format`. Right: the exported CSV, shown as literal monospace text at `data-sm` in `--ink-600`, no chrome.

Copy angle from BUSINESS.md §7.3: an agency can bill against a worklist; it cannot bill against a dashboard.

---

### `07` Method & honesty

Serif prose at `--w-prose`, offset to start at grid column 3 — the only section that is a single narrow measure, which makes it read as a signed statement.

Contains: the disclosed prompt set, how the CI is computed, the run count policy, what Cited will not claim. Set in `prose` with old-style figures. `UNVERIFIED` and `assumption:` markers rendered inline in `prose-sm` `--ink-500`, exactly as in BUSINESS.md.

This section is a competitive weapon disguised as a legal page. Give it real typographic care.

---

### `08` Pricing — a spec sheet, not three cards

**No card grid. No "Most popular" badge. No checkmark icons.**

One `--r-0` table, three columns, hairline-ruled, sticky header. Row heads in `label`, `--ink-600`, left-aligned. Values in `data`. Prices in `metric-lg` mono with the annual figure in `data-sm` `--ink-500` beneath.

Included = a 6px `--sodium-300` filled square. Excluded = an empty 6px hairline square. Never `✓`/`✗`, never emoji.

`Signal` gets one signal: a 1px `--sodium-500` column border and a `--sodium-tint` header cell. That is the entire emphasis treatment. `Attribution` and `Drift annotations` rows sit at the top of the table, above prompt counts, because that is the actual argument (BUSINESS.md §1: never lead with prompt count).

Below: `metric-sm` — `Free Pulse grader · 5 prompts · 1 brand · monthly · no card, ever.`

---

### `09` Footer

Three-column, hairline top, `--ink-050`. Left: wordmark + the same UTC clock the spine carries, still ticking. Centre: `label` link columns. Right: last drift index update and a `micro` line: `Prompt sets disclosed · methodology published · v0.x`.

---

## 2.9 Dashboard — art direction

Full-bleed. No max-width. No page-level padding beyond `--s-4`.

**Chrome**
- **Top bar, 44px**, `--ink-050`, hairline bottom. Left: wordmark + workspace switcher (`ui`, chevron, no border until hover). Centre: nothing. Right: run status — a 6px square (Sodium = scanning, `--ink-400` = idle) with `micro` `LAST SCAN 14:22 UTC · 240 RUNS · WEEKLY`, then `⌘K`.
- **Left rail, 216px**, `--ink-050`, hairline right. Sections as `label` heads with `ui` items. Active item: `--ink-200` fill + 2px inset Sodium left tick. **No icons.** Collapses to 52px showing two-letter mono abbreviations.

**Header block** (before any data, 88px)
`d3` workspace name in Newsreader, then a `micro` metadata line in `--ink-500` that is always present:
`PROMPTS 100 · ENGINES 6 · WINDOW 28D · RUNS 2,400 · CI 95% · SET v3 (DISCLOSED)`

**Row 1 — KPI strip.** Not cards. A single 96px band, `--ink-050`, hairline top and bottom, divided into four by 1px vertical `--ink-250` rules that run the full band height. Each cell: `label` head, `metric-lg` value in `--ink-900`, then on one line `▲ 4.2` (mark coloured, number in `--ink-800`) + `±6.1` in `data-sm` `--ink-500`, then a 28px sparkline at 1px `--ink-400` with the last point marked in Sodium.

**Row 2 — Visibility over time.** Full width, 320px panel. Same chart language as landing `05`. The **drift annotation lane** is a dedicated 24px strip *below the axis*, not overlaid: 1px Sodium stems dropping to italic Newsreader `annot` labels, truncated, expanding on hover into a popover. Giving drift its own lane rather than floating it over the plot is what makes the annotation read as an editorial layer rather than a tooltip.

**Row 3 — The Matrix.** The product's centre of gravity. Prompts (rows) × engines (columns).
- Row height `--row-tight` (28px). `--r-0`. Sticky header (`--ink-100`) and sticky first column.
- Zebra: even rows `--ink-050`, odd `--ink-000`. Hover: `--ink-150`. Selected: `--ink-200` + Sodium left tick.
- Prompt text: `data` in `--ink-700`, truncated with a real `title`, prefixed by a 2px intent keyline (discovery/comparison/evaluation/brand → four steps of `--ink-400`…`--ink-700`, **not four hues**).
- Cells: the same three-state tape glyph as the hero — filled Sodium (cited), Sodium hairline (mentioned), empty hairline (absent). Right-aligned rank in `data-sm` `--ink-600` beside it.
- Rightmost column: visibility % in `metric-sm`, tabular, right-aligned, with `±CI` beneath in `micro` `--ink-500`.
- Column heads carry the engine keyline and the weight (`·42%`).
- Degraded engine column: 6px diagonal hatch in `--ink-300` across the whole column + `label` `RATE-LIMITED`.

**Row 4 — asymmetric 62/38.**
- Left: **Answer ticker.** Real excerpts, newest first. Each entry: `micro` timestamp + engine keyline, then the excerpt in **Newsreader `prose-sm`** with the brand name in `--sodium-300` and competitor names in their tuned series hues at `--ink-700` weight. Serif here is correct — these are sentences a model wrote, not measurements. This is the most persuasive object in the product and it is currently a component (`AnswerTicker.tsx`) worth investing in.
- Right: **Source gap worklist.** Ranked list, `--row-base`, each row: cited domain in `data` `--ink-800`, gap count in `metric-sm`, and a 1px Sodium-bordered `ui` button `Open diff`.

**States**
- **Empty:** never an illustration. A `--r-0` panel with a hairline, `label` `NO RUNS IN WINDOW`, one `prose` sentence saying what will happen and when, and one action. *"First scan runs Monday 06:00 UTC. Add prompts now and they'll be included."*
- **Loading:** skeleton rows are 1px `--ink-250` hairline outlines at the correct row height with an 8px `--ink-200` block where the value will be. **No shimmer.** Shimmer is a tell.
- **Error:** hatch + `label` + the literal engine response in `data-sm` `--ink-600`. Errors state what happened and what to do; they do not apologise.

---

## 2.10 Delta against the current repo

| `globals.css` token | Action |
|---|---|
| `--color-bg: #0b0c0e` | → `--ink-000: #08090B` |
| `--color-surface / -2` | → `--ink-050 / --ink-100`, plus `--ink-150`, `--ink-200` |
| `--color-border / -strong` | → `--ink-250: #23272E` / `--ink-300: #2E333C`, add `--ink-400` |
| `--color-ink / muted / faint` | → `--ink-900 / --ink-600 / --ink-500`, add `--ink-700`, `--ink-800` |
| `--color-signal: #c6f24e` | → `--sodium-300: #FFAF3E` + full 5-step ramp |
| `--color-positive: #4ade80` | → `--sig-up: #3FD9AE` |
| `--color-warn: #ffb454` | **Delete.** Warnings become hatch + label. |
| `--color-critical: #ff6b6b` | → `--sig-down: #F0566B` |
| `--font-display: Instrument Serif` | → Newsreader Variable, with `opsz` set per token |
| `--font-sans: IBM Plex Sans` | **Delete the family and the import.** |
| `--font-mono: IBM Plex Mono` | → Geist Mono Variable (or TX-02) |
| `--radius-panel: 4px` | Keep as `--r-2`; add `--r-0: 0` and `--r-1: 2px` |
| `.grid-rule` 48px background grid | **Delete.** A decorative grid behind the hero is a tell, and the spine now does the structural work honestly. |
| `.animate-rise` (0.5s, applied broadly) | Restrict to the hero sequence only. Never on scroll for text. |
| `.animate-draw` (1.4s) | → 900ms, `--ease-out-soft`, first-view only |
| `cubic-bezier(0.22,1,0.36,1)` | → `--ease-out: cubic-bezier(0.23,1,0.32,1)` |
| `.tnum` | Keep. Add `slashed-zero`. Extend to every changing number without exception. |
| `sentimentColor()` in `format.ts` | Repoint to `--sig-up / --sig-flat / --sig-down`; add a fourth return for `absent` → `transparent` |
| `ASSISTANTS[].accent` in `types.ts` | Replace six brand hexes with the tuned series hexes in §2.3 |

---

## 2.11 The AI-slop checklist for this build

Ship-blockers. If any is true, the page is not done.

- [ ] No purple, no blue-to-purple gradient, no mesh, no glow, no blob. **Zero gradients in the product.**
- [ ] No Inter. No Poppins. No third typeface.
- [ ] No `backdrop-filter`. No glassmorphism.
- [ ] No three-across icon feature row. **No Lucide/Heroicons anywhere on `/`.** No emoji.
- [ ] No three pricing cards. No "Most popular" badge. No `✓` glyphs.
- [ ] No `font-weight: 700`.
- [ ] No `border-radius` above 4px except avatars.
- [ ] No drop shadow except `--elev-overlay` on detached overlays.
- [ ] No scroll-triggered fade-up on any text block.
- [ ] No count-up number animation.
- [ ] No shimmer skeletons.
- [ ] No stock or generated photography or illustration.
- [ ] Section order is not `hero → logos → 3 features → testimonials → pricing → FAQ → CTA`.
- [ ] No headline containing: *seamlessly, effortlessly, all-in-one, AI-powered, scale without limits, built for modern, streamline, unlock, supercharge, transform your.*
- [ ] Every headline in the deck could only describe Cited. Swap in a competitor's name — if it still reads, rewrite it.
- [ ] Every metric shown anywhere has a run count and an interval within 4px of it.
- [ ] Every hover state does something. Every button has an `:active` transform.
- [ ] Em-dash count in the marketing copy is under 6 for the whole page.

---

## Sources

Design system extractions (all third-party reverse-engineering; treat token values as `UNVERIFIED` against first-party sources):
- Linear — https://github.com/voltagent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md
- Raycast — https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/raycast/DESIGN.md
- Vercel Geist — https://www.designsystems.one/design-systems/vercel-geist · https://vercel.com/geist/colors · https://designmd.cc/benchmarks/vercel
- Stripe — https://www.shadcn.io/design/stripe · https://styles.refero.design/style/48e5de76-05d5-4c4e-a269-c7c245b291ec
- Supabase — https://supabase.com/design-system
- Data-dense dashboard conventions — https://designmd.app/library/data-dense-dashboard/

Motion:
- Vercel / Emil Kowalski design-engineering guidance — https://mcpservers.org/agent-skills/vercel/emil-design-eng
- MDN scroll-driven animation timelines — https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations/Timelines
- https://cssawwwards.com/blog/css-scroll-driven-animations-guide-2026

AI-slop tells:
- https://www.925studios.co/blog/ai-slop-web-design-guide
- https://www.sailop.com/blog/ai-slop-2026-state-of-the-ai-generated-web
- https://www.monet.design/blog/posts/escape-ai-slop-landing-page-design

Typography and colour trends:
- https://madegooddesigns.com/font-trends-2026/ · https://madegooddesigns.com/best-monospace-fonts-2026/
- https://maxibestof.one/typefaces/instrument-serif (403 on fetch — findings taken from search snippet only, `UNVERIFIED`)
- https://usgraphics.com/products/berkeley-mono
- https://www.andacademy.com/resources/blog/graphic-design/color-trends-for-designers/

Layout and landing-page patterns:
- https://line25.com/articles/web-design-trends-2026/
- https://www.saasframe.io/blog/10-saas-landing-page-trends-for-2026-with-real-examples
- https://www.saashero.net/design/landing-page-design-inspiration-2026/
- https://www.pixeldarts.com/en/post/four-design-principles-behind-stripe-linear-and-vercel · https://mantlr.com/blog/stripe-linear-vercel-premium-ui
- https://www.awwwards.com/websites/sites_of_the_year/ · https://godly.design/sites

**`UNVERIFIED` — could not confirm within this pass:**
- Newsreader's exact variable axis ranges and whether Google Fonts CSS2 exposes `opsz` (fetch of the specimen returned no content).
- Instrument Serif's shipped weight/style count (source 403'd).
- Whether Linear, Raycast, Stripe or Vercel currently ship the exact token values cited — all figures come from third-party extraction sites, not first-party design docs. Rauno Freiberg's https://rauno.me/craft/vercel was referenced in search results as the authoritative first-party-adjacent account but was **not fetched**.
- Awwwards did not surface a 2026 "analytics / devtool" category winner list; the developer-site awards found were unrelated to B2B SaaS. No award-winner evidence supports the analytics-specific claims above; §1.5 rests on named-site observation and secondary trend reporting.
- The ">4% conversion sites share three traits" claim and the em-dash frequency statistic are agency-blog sourced with no published methodology.
- Scroll-driven animation global support (~84% mid-2026) is single-source; verify on caniuse before removing fallbacks.