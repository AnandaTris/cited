# Cited — Design System

### Concourse Board: a bright hall with dark boards bolted into it

*Rebuilt 2026-07-29. This file replaces the previous specification entirely.
It is written from the built world, not ahead of it — every value below is in
`src/app/globals.css` and can be read out of the running page.*

---

## 0. The direction

> **A measurement you can act on names its own cause.**

Cited is a departure board. Not as decoration — as the governing grammar. A rail
concourse is the one interface this audience already trusts to deliver bad news
precisely: a delayed train does not say *something went wrong*, it says
*delayed 14 min, awaiting inbound stock*. That is exactly the product's
differentiator. Five of the six assistant surfaces Cited weights cannot be
queried, and the old page rendered that as an absence. A board renders it as a
struck row with a stated cause.

**Three rules carry the whole system.** They are the three rules a real board obeys.

1. **Columns never move.** Rows change; the grid does not.
2. **Every row carries a lamp, and the lamp has exactly one meaning.**
3. **A row that cannot depart states a reason code.** It is never left blank.

Rule 3 is the commercial one. It is why `.reason-code` exists and why it is set
at the same size as the row it explains: a caveat set smaller than its claim is
a caveat designed not to be read.

**What this refuses.** The category page — dark hero, product screenshot in a
browser frame, three feature cards, logo wall, three pricing tiers. And its
predictable opposite, the austere broadsheet — cream ground, high-contrast
display serif, hairline rules, small tracked mono labels. The second one is what
this site *was*, which is why it was doubly spent.

Seed key `501e81a2`, assigned index 6 of a 7-candidate resonance-ordered list,
fused with the split-flap concourse staging. The contract is emitted as an HTML
comment in `src/app/layout.tsx` and survives the production build — `grep -r
501e81a2 .next/` returns 19 hits.

---

## 1. Typography

### Two faces, and the rule that separates them

| Token | Face | Carries |
|---|---|---|
| `--font-sans` / `--font-display` | **Radio Canada** (variable, `wght` 300–700 + `wdth` 75–100) | Everything that is read as language |
| `--font-mono` | **Geist Mono** | Figures, codes, identifiers, verbatim prompt text |

**Radio Canada** was drawn by Coppers and Brasses as a public broadcaster's
wayfinding and identity face. It exists to be read off a wall, at an angle, by
someone who is late — which is the concourse this system borrows its entire
grammar from. It was chosen for its **width axis**, because a board expresses
hierarchy by condensation before it reaches for size. Display type sets narrow
and heavy the way a destination row is painted; body type sets at normal width
and is simply readable.

**Why it replaced Archivo.** Archivo had the right lineage — American gothic
signage — but the wrong specificity: rank 35 on Google Fonts, drawn for general
use, and therefore carrying no particular argument about *this* product. Radio
Canada carries the argument in its own brief. Two axis ranges narrowed in the
swap and both were checked against what the scale asks for rather than assumed:

| Axis | Archivo | Radio Canada | Asked for | Verdict |
|---|---|---|---|---|
| `wdth` | 62–125 | **75–100** | 84–92% (8 declarations) | fits, 9 points of floor spare |
| `wght` | 100–900 | **300–700** | 400 / 500 / 600 / 650 / 700 | fits, **no headroom above 700** |

The weight ceiling is the live constraint. `.t-d1` and `.t-d2` now set at the
face's maximum rather than mid-range, so display type cannot be made heavier —
if a headline needs more presence, it has to come from condensation or size.
A value outside a variable axis clamps silently and looks deliberate, which is
why these ranges are written down here rather than rediscovered later.

### The single largest change in this rebuild

The previous system set `--default-font-family: var(--font-mono)`. **Monospace
was the default family for the entire document.** Every spec table, caption,
button label and paragraph not explicitly set in the display serif rendered in
Geist Mono, much of it uppercase and tracked out.

Monospace is a fixed-cell face. Asked to carry running prose it destroys word
shape, and word shape is most of what makes reading fast. The page measured as
hard to read for exactly this reason, and no amount of colour or spacing work
could have fixed it while that default stood.

```css
/* was */ --default-font-family: var(--font-mono);
/* now */ --default-font-family: var(--font-sans);
```

**Mono is now opt-in and means one thing: this content lives in a fixed cell.**

The rule, applied consistently:

| Content | Face | Why |
|---|---|---|
| A figure, a code, an identifier, a verbatim prompt | mono | Alignment down a column matters |
| A sentence, a label, a button, a caption, a reason code | Radio Canada | It is language |

`.reason-code` is the instructive case. The first build set it in mono to look
like a board readout, and it pushed the surfaces table 170px past its scroll
container — so the one element the direction exists to show could only be read by
scrolling sideways. The marker (`▸`) carries the board character; the words
carry the meaning.

### Scale

The scale itself survived the rebrand; only the family and the weights changed.
Display tiers gained condensation and weight because a grotesk at 300 has none
of the authority a serif at 300 has.

| Class | Size | Weight | Width |
|---|---|---|---|
| `.t-d1` | clamp 40→60px | 700 | 84% |
| `.t-d2` | clamp 30→42px | 700 | 86% |
| `.t-d3` | 28px | 650 | 90% |
| `.t-d4` | 20px | 600 | 92% |
| `.t-cross` | 22px | 650 | 92% |
| `.t-stand` | 19px | 400 | normal |
| `.t-prose` | 17px / 1.62 | 400 | normal |
| `.t-prose-sm` | 15px / 1.58 | 400 | normal |
| `.t-cell` | **14px / 1.5** | 400 | normal |
| `.t-data` | 13px | 400 | mono |
| `.t-ui` | 13px | 500 | normal |
| `.t-label` | 11px UPPER | 500 | normal |
| `.t-micro` | 10px UPPER | 500 | normal |

`.t-cell` is new and is the default for `<table>`. The old system set the entire
table element in `.t-data`; eight rows of monospaced prose was the densest,
slowest block on the page. Only `TD numeric` opts back into mono.

**Retired:** Newsreader and its `opsz` axis. The `.opsz-*` utilities are kept as
no-ops so nothing breaks, and `font-variant-numeric: oldstyle-nums` was repointed
to `proportional-nums slashed-zero` — neither Archivo nor Radio Canada ships an
oldstyle figure set, so the old declaration silently fell back and lost the
alignment it was asking for.

---

## 2. Colour

### The three-lamp vocabulary

A concourse board has exactly three status colours, and this product has exactly
three states to express. They map one-to-one.

| Role | Means | Dark ramp | Light ramp |
|---|---|---|---|
| **Departure green** (`sodium`) | Live. Measured. This actually happened. | `#3ddc8f` | `#11794d` |
| **Advisory amber** (`proof`) | Modelled, unverified, not shipped, illustrated. | `#ffc247` | `#8a6510` |
| **Stop red** (`stop`) | Not queried. Cancelled. Struck from the run. | `#ff6b5e` | `#b3271b` |

**Why the primary moved off amber.** Amber-on-near-black is one of the
most-named AI-generated tells of 2026, and on a board amber already has a job —
it means *advisory*, which is not what a measured value is. Departure green takes
the brand position: the CTA, the focus ring, the wordmark dot, the live lamp.

**Why amber survives as Proof.** `tests/tokens.test.ts` asserts the two accents
sit more than 90° apart in hue, because Sodium means *measured* and Proof means
*not measured* — if a reader has to compare them side by side, the distinction
the whole palette rests on has failed. Green (151°) against steel blue (208°) is
57° and **failed that test**. Green against amber (40°) is 111° and passes. The
constraint and the world agreed: the board's own advisory lamp is the right
answer for "we could not confirm this".

`--color-accent-fill` is declared once and overridden by neither scope, so the
loudest object on the page is the same colour on both grounds. The test asserts
it equals `sodium-300`.

### Ground and board

The neutral ramp is **retained from the previous system** — it was well solved,
and a cool graphite reads as brushed steel, which is what the board is made of.

- **The hall:** `#f7f9fc`, L\* 97.9. Cool, bright, not pure white, so a nested
  panel and a form field still have somewhere lighter to go.
- **The board:** `#0a0d13` void through `#141920` panel. Dark by construction,
  not by preference.

`.instrument` restores the dark ramp inside a light page, which is what makes
"bright hall, dark boards" a single mechanism rather than two themes. The rule
for what earns it is unchanged and still correct: **a readout the machine
produced.** A table *we* authored describing what we measure is paper.

### Polarity is the reader's

`<html>` carries `data-theme` (resolved) and `data-theme-choice` (requested),
both stamped before first paint by `THEME_INIT_SCRIPT`. Retained wholesale from
the previous system, including the 23 tests in `tests/theme.test.ts`.

Dark mode remains the weaker of the two grounds on `/`, for the reason recorded
before the rebrand: the board is dominant *because* it is dark on a bright hall,
and in dark mode that inverts to two surface steps. Light is still the default
for anyone whose OS has not said otherwise.

---

## 3. Board grammar

| Class | What it is |
|---|---|
| `.board` | The slab. Steel frame, seated into the hall. |
| `.board-head` | Brushed-steel header strip above the flaps. |
| `.board-row` | A departure. Fixed height, so a changing value never reflows the grid. |
| `.board-dest` | Destination type: condensed, 600, the way a flap is painted. |
| `.lamp` + `.lamp-live` / `.lamp-stopped` / `.lamp-modelled` | One dot, three meanings, never a fourth. |
| `.board-row-stopped` | Strikes the destination through in stop red. |
| `.reason-code` | The stated cause. Text face, `▸` marker, wraps. |
| `.sign` | Concourse signage — the section index bolted to the wall. |
| `.field-live` | Committed colour: green owning a whole region, not an accent. |
| `.flap-cell` | The split-flap cascade. Used once, on a value that genuinely changes. |

The flap animation is deliberately bounded to a single element. A page of
flapping cells is a novelty; the board's authority comes from being still except
where something changed. Gated behind `prefers-reduced-motion`.

---

## 4. Prohibitions

Ship-blockers. If any is true, the page is not done.

- [ ] No monospace carrying a sentence. Mono means fixed cell.
- [ ] No purple, no blue-to-purple gradient, no mesh, no glow, no blob.
- [ ] No third typeface.
- [ ] No `backdrop-filter`, no glassmorphism.
- [ ] No three-across icon feature row. No Lucide/Heroicons on `/`. No emoji.
- [ ] No three pricing cards. No "Most popular" badge.
- [ ] No `border-radius` above 4px except avatars.
- [ ] No drop shadow except `--elev-overlay` and the licensed `.instrument` shadow on paper.
- [ ] No count-up number animation. No shimmer skeletons.
- [ ] No stock or generated photography.
- [ ] **No absence rendered as blank space.** A state we cannot measure gets a
      struck row and a stated reason, at the same size as the claim it qualifies.
- [ ] Every metric has a run count and an interval within 4px of it.
- [ ] Every hover state does something. Every button has an `:active` transform.
- [ ] Every headline could only describe Cited. Swap in a competitor's name — if
      it still reads, rewrite it.

---

## 5. Verified

As built, 2026-07-29:

```
npx tsc --noEmit    clean
npx vitest run      372 passed, 13 files
npx next build      compiled, 23 routes
```

- Zero console errors on `/` in both polarities.
- No horizontal overflow at 390px.
- All tables fit their scroll containers at 1440px.
- Direction contract present in built output (`grep -r 501e81a2 .next/` → 19).
- Newsreader absent from the built bundle; Archivo present.

### Re-verified after the Radio Canada swap, 2026-07-29

```
npx tsc --noEmit    clean
npx vitest run      372 passed, 13 files
npx next build      compiled, 21 routes listed + middleware
```

- Production CSS declares `Radio Canada` and `Radio Canada Fallback` alongside
  `Geist Mono`; the `--font-sans` / `--font-display` / `--font-mono` indirection
  is intact.
- Archivo is absent from the production bundle. `grep -ri archivo .next/` still
  returns hits, and both kinds are false positives worth naming so the next
  person does not re-investigate them: Zod's Spanish locale ships the string
  `file:"archivo"`, and `.next/dev/` holds a stale chunk from an earlier dev
  server. Neither is in `.next/static/`.
- Direction contract still present (`grep -rl 501e81a2 .next/` → 21 files).
- **No visual review of the swap.** Nothing below was re-checked with eyes on
  the page: the type scale was verified to be *in range*, not to *look right*.
  Radio Canada is a narrower and lighter face than Archivo at equal settings,
  so the display tiers are the thing to look at first.

### Not verified, and honest about it

- **Only `/` was visually reviewed.** `/scan`, `/login`, `/signup`, `/app/*` and
  `/dashboard` inherit the token layer and therefore the new type and palette,
  but were not individually inspected. They are the first thing to look at next.
- **No APCA re-solve of the new accent ramps.** The green and amber ramps were
  solved for WCAG AA and for the 90° hue-separation test, not re-derived against
  the APCA floors the neutral ramp uses. The tests that existed all pass; a fresh
  perceptual solve was not done.
- **`prefers-contrast` and `forced-colors`** remain unconsidered, as before.
- **No visual-regression snapshots.** Token and structural drift is held by unit
  tests; a layout regression in either ground would not be caught.
- **The finish review ran in-thread**, not through impeccable's shipped
  `finish-reviewer` subagent, because this session is configured not to spawn
  subagents unless asked. A fresh context would find more than a self-review does.
- **No comp round.** Image generation was unavailable (`OPENAI_API_KEY` unset),
  so the three rendered compositional options the flow calls for were skipped and
  the direction went straight from the roll to code.
