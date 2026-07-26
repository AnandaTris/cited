# local.md — working roadmap

**Purpose.** A handoff document. Anything a future session (or another device) needs
to pick this up without re-deriving it. Updated as work lands, not at the end.

**Branch:** `build/production-foundation` — **committed and pushed**, in sync with
`origin/build/production-foundation` (`git rev-list --left-right --count` returns `0 0`).
**Last updated:** 2026-07-27, end of session "light/dark toggle + ui-ux-pro-max".
**State on stopping:** clean tree, nothing staged, nothing to push.

### Read this before you panic

`main` is still just `b39a5b3 Initial commit from Create Next App` — one commit, a
bare scaffold. If you land on `main` the project will look **deleted**: no `tests/`,
no `src/lib/`, `src/app/` holding four files, and `npx vitest run` reporting "No test
files found". Nothing is wrong. You are on the wrong branch.

```bash
git switch build/production-foundation
```

The same goes for `.gitignore`: `.claude/`, `.agents/`, `.gstack/` and
`skills-lock.json` show up as untracked **on `main` only**, because the ignore rules
are committed on the work branch and `main` still has the scaffold's `.gitignore`.

Deciding whether to merge this branch into `main` is still open — see *Next up*.

---

## The angle I am working to

> **Polarity is the reader's, not the route's — and the instrument stays dark on
> either ground.**

That sentence is the whole brief, and every decision below is downstream of it.

Why this framing rather than "add a dark mode": the codebase already had two fully
solved, separately-measured grounds (`DESIGN.md` Part −1 dark, Part −2 paper). The
work was never to *design* a second theme. It was to move the choice from the URL
to the person, without breaking the one thing Part −2 bought — the dark
`.instrument` panel as the dominant figure–ground object on the page.

### Definition of done

This is finished, and I stop, when all seven hold:

1. `/`, `/scan`, `/login`, `/signup`, `/app/*`, `/dashboard` all render correctly in
   **both** polarities. No route pins a scheme.
2. No flash of the wrong ground on hard load, on any route.
3. `.instrument` panels stay dark in light mode and keep a depth cue in dark mode.
4. The toggle is reachable and operable by keyboard and screen reader, and clears
   WCAG AA in both polarities.
5. `npx vitest run`, `npx tsc --noEmit` and `next build` all clean.
6. The regressions are held by tests, not by prose — same standard as
   `tests/tokens.test.ts`.
7. `DESIGN.md` no longer contradicts the stylesheet.

---

## Status

| # | Item | State |
|---|---|---|
| 1 | Depth layer tokenised; paper scope root-drivable | **done** |
| 2 | Pre-paint theme script + root `viewport` fixed | **done** |
| 3 | `ThemeToggle` component built | **done** |
| 4 | Route polarity unpinned | **done** |
| 5 | Toggle mounted in all six chromes | **done** |
| 6 | `tests/theme.test.ts` — 23 tests, 5 mutation-checked | **done** |
| 7 | Full verify: 372 tests / tsc / build 23 routes | **done** |
| 8 | `DESIGN.md` Part −3 + false-claim correction | **done** |
| 9 | Cross-polarity visual QA in a real browser | **done** |
| 10 | `PROGRESS.md` entry | **done** (commit `328ecd8`) |
| 11 | Committed as 9 conventional commits, pushed | **done** (`c0eff2c`..`b861d0f`) |
| 12 | Re-verified on the committed branch, not just the dirty tree | **done** |
| 13 | Re-measure dark `/` dominance | not started |
| 14 | 768px QA · `prefers-contrast` / `forced-colors` | not started |
| 15 | Merge decision for `main` | not started |

All seven conditions in the definition of done above are met. Items 13–15 are
follow-on work, not unfinished work — the toggle itself is complete.

### The nine commits

```
b861d0f chore: ignore session-local agent skills
328ecd8 docs: record the design rebuild, the ground flip and the polarity toggle
a151417 test: lock the palette's perceptual properties and the polarity machinery
085049c feat(theme): make light and dark a reader preference, not a property of the route
639aba8 feat(scan): carry the hero domain through to the grader
ad651e9 fix(landing): set the record tape in prose and tighten the drift plot
a6617c2 feat(landing): rewrite the hero as a real answer readout
95967e5 refactor(app): mark disclosed plan ceilings with Proof, not the hatch
c0eff2c feat(ui): add the editorial tier and give the honesty layer its own hue
```

`085049c` is deliberately large: it merges the Part −2 ground flip with the Part −3
toggle. Both touch the same six files and **neither had ever been committed**, so
splitting them would have meant hunk-level surgery to manufacture an intermediate
state that never existed. If a reviewer wants them separate, that is a rewrite of
this commit, not a fix.

### Verified on the committed branch

Re-run after committing, not just on the dirty tree — the earlier numbers were
measured before the commits existed, which is a real gap and is now closed:

```
npx vitest run     372 passed, 13 files
npx tsc --noEmit   clean
npx next build     compiled, 23/23 static pages
```

---

## What is implemented

### 1. The depth layer is tokenised

`src/app/globals.css`

`.raised`, `.raised-strong`, `.well`, `.dotfield`, `.gridfield`, `.spot` and
`.spot-proof` each used to be defined twice: once with dark literals, then again
under a `.paper X` descendant selector with light literals. Ten new `--color-*`
tokens replace the second copy:

```
--color-ring-inset          --color-texture-dot     --color-spot-near
--color-ring-inset-strong   --color-texture-grid    --color-spot-far
--color-well-shade          --color-scrim           --color-spot-proof-near
                                                    --color-spot-proof-far
```

**Correction to an earlier claim in this file.** I first wrote that this fixed a
live bug — a 70%-white lip painting onto the dark `AnswerInstrument` and
`RecordTape` panels, because `.paper .raised` (0,2,0) outranks `.raised` (0,1,0).
**That was wrong, and I verified it in the browser rather than leaving it
standing.** Both of those elements carry `instrument` *and* `raised` on the same
node, and `.paper .instrument`'s drop shadow (also 0,2,0, declared later) replaced
the whole `box-shadow` property anyway. Measured in light mode, both compute to
the drop shadow alone. Nothing visible was broken.

So this is a **maintenance change, not a rendering fix**, and the rendering is
unchanged — confirmed: a non-instrument `.raised` on stock still computes exactly
`rgba(19,28,41,0.05)` ring + `rgba(255,255,255,0.7)` lip. What it actually buys:

1. Six duplicated rule blocks deleted.
2. A **latent** hazard closed. There are currently zero `.raised` / `.well` /
   `.dotfield` / `.gridfield` elements nested *inside* an `.instrument` (checked:
   zero on `/`). The moment one appears, the old `.paper X` form would have
   painted the light-ground treatment on a dark panel and no specificity trick
   could stop it. Tokens self-correct, because `.instrument` redeclares them on
   itself and an element-level custom property always beats an inherited one.

Only two polarity rules survive as descendant selectors, because neither is a
colour swap — the effect genuinely does not exist on the other ground:
`.instrument`'s licensed drop shadow (scoped `:not(.bleed)`, see below) and
`--shadow-overlay`.

Genuinely found on the way: `--color-lip` in `.paper` was **dead code** — the
hardcoded rule had been overriding it since Part −2 shipped. Its value is now
what actually renders, and `DESIGN.md`'s Part −2 claim that the lit edge "inverts
to a shaded one" was **false about the stylesheet** and is now corrected there.

### 2. Two ways into one ramp

The paper token block is now a selector list:

```css
:root[data-theme="light"],
.paper { /* the light ramp, declared once */ }
```

`:root[data-theme="light"]` is the global switch. `.paper` stays a **local** scope
so a light region can still be placed inside a dark page by hand. `.paper` must
stay last in the list — `tests/tokens.test.ts` finds the block by matching
`.paper {` at line start.

### 3. Pre-paint, per Next's own guide

`src/lib/theme.ts`, `src/app/layout.tsx`

`<html>` carries two attributes:

- `data-theme` — `light` \| `dark`, the **resolved** polarity. What the CSS keys off.
- `data-theme-choice` — `system` \| `light` \| `dark`, what the reader **asked for**.

Both stamped by `THEME_INIT_SCRIPT` in `<head>` during HTML parsing, so the
correct ground is painted first. Follows
`node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md`
verbatim, including `suppressHydrationWarning` on `<html>` — without it React
treats the changed attributes as a hydration error, client-renders the tree, and
*loses* the correction.

`data-theme-choice` exists separately for one reason: it is the only way to render
the toggle's selected cell correctly in server HTML. CSS can match an attribute
and cannot read `localStorage`.

`viewport` in the root layout also had a real bug — `themeColor: "#08090b"` was two
revisions of the ink ramp out of date (`--color-ink-000` is `#0a0d13`). Now
`colorScheme: "light dark"` with two media-scoped colours, and `CANVAS` in
`src/lib/theme.ts` is the single source both read from.

`"system"` **clears** the storage key rather than storing a third value, so a
reader who has never touched the control and one who chose Auto are the same
reader, and the init script has one less branch.

### 4. `ThemeToggle`

`src/components/ui/ThemeToggle.tsx`

Three-cell segmented control, `role="radiogroup"`, worded not drawn (§2.11 forbids
icons on `/`, and "Auto" is not a polarity a sun/moon pair could express).

- **Selected cell is styled in CSS**, keyed off `html[data-theme-choice]`. React
  owns only `aria-checked` and the roving `tabIndex` — the two things CSS cannot
  express — and those are the bounded, deliberate mismatch that the per-button
  `suppressHydrationWarning` acknowledges. Nothing visual moves after hydration.
- The selected tick is a `::after`, **not** a `box-shadow`. `:focus-visible` in
  this system *is* a box-shadow, and a selected-state box-shadow here would
  outrank it and silently delete the focus ring on the most-focused cell.
- `t-label` (11px) not `t-micro` (10px) — 10px is the tier reserved for timestamps
  and legal. Unselected `ink-500` is 4.82:1 on stock and 7.02:1 on void: AA on both.
- 28px tall in dense chrome, 44px on `pointer: coarse`.
- Arrows move *and* select, Home/End jump — the ARIA radiogroup contract.
- Follows the OS live while on Auto, via a `matchMedia` listener.
- Rewrites both `theme-color` metas so browser chrome tracks an explicit override.
- `<html class="no-js">` ships in the HTML and the script removes it; globals.css
  hides the toggle when it is still there. A switch that does nothing is worse
  than no switch.

### 5. Routes unpinned

Removed the hardcoded `className="paper"` and the per-route
`viewport = { colorScheme: "light" }` from `src/app/page.tsx`,
`src/app/scan/page.tsx` and `src/app/(auth)/layout.tsx`. No component below them
needed changing — they all still use `ink-700` / `ink-250` / `proof-300` and mean
the same thing by them; the ramp moves underneath.

### 6. The 90ms flip

`html[data-theme-shift]` licenses a colour-only transition at `--dur-instant`,
stamped by the toggle and removed on a timer. Not always-on, because a permanent
`transition: background-color` on every element would also smear ordinary hover
and scroll work. Gated behind `prefers-reduced-motion: no-preference`.

---

## What QA actually found

Two real bugs, both in code written this session, both caught by tooling rather
than by looking:

1. **`overflow-hidden` on the toggle group clipped its own focus ring.** The
   global `:focus-visible` is `inset 0 0 0 1px sodium-300, 0 0 0 3px sodium-glow`
   — the second half is *outside* the box. Found by the parallel audit, fixed by
   dropping the clip and rounding the end cells instead. Verified in the browser:
   the focused cell now computes the full two-part ring.
2. **The nav toggle rendered at 390px when it was told to hide.** `ThemeToggle`
   sets `inline-flex` in its own base classes, and Tailwind resolves competing
   display utilities by its **canonical sort order, not attribute order** — so
   `<ThemeToggle className="hidden lg:inline-flex" />` lost and a ~155px control
   landed in a phone nav. Now hidden by a wrapper (`<span className="hidden
   lg:contents">`), which a child cannot outrank. Guarded by a test.

One false positive worth recording so nobody re-chases it: a contrast sweep
flagged five "Not queried" chips on `/scan` as near-invisible in dark mode. The
sweep was comparing text against the *unblended* `rgba(101,189,232,0.1)` tint.
Composited over `ink-000` the real ratio is **7.99:1**. Not a bug.

---

## Next up

Ordered by what I would do first on returning.

1. **Decide `main`.** The branch is pushed; `origin/build/production-foundation`
   exists, so a PR can be opened now. `main` is a bare scaffold, so this is
   really "does the product become `main`, and squash or merge?" That is a call
   for a human, which is why I left it.
2. **Re-measure dark `/`.** The one known regression. Capture it the same way
   Parts −1 and −2 captured theirs — first viewport at 1440×900, luminance-band
   share, chromatic-pixel share — so the tradeoff is a number rather than an
   impression. See the open question below.
3. **768px QA.** 390 and 1440 are covered on all four routes in both polarities.
   768 is not, and the `lg:` breakpoint that hides the nav toggle sits between
   them — so 768 is exactly where it is least tested.
4. **`prefers-contrast` and `forced-colors`.** Never considered, on either
   ground. Windows high-contrast mode will currently do whatever it does.
5. **Delete `local.md` when this branch merges,** or fold it into `PROGRESS.md`.
   It is a working document for an unfinished branch, and stale plans are worse
   than none.

### Not started, deliberately

- **No visual-regression snapshots.** The polarity work is held by unit tests over
  `globals.css` plus one manual browser pass. That catches token and structural
  drift and would not catch a layout regression in either ground.
- **The toggle has no "why" affordance.** No tooltip, no help text. Judged
  unnecessary for a three-word labelled control; revisit if anyone asks what
  "Auto" means.

### Known open questions

- **Dark-mode figure–ground. Confirmed by eye, not just predicted.** In dark mode
  the landing page loses Part −2's central device: the instrument was dominant
  *because* it was dark on stock. In dark mode it is `ink-050` (`#141920`) on
  `ink-000` (`#0a0d13`) — two surface steps, plus `.raised`, and the browser
  confirms exactly that. Side by side, the light hero reads as one commanding
  object on paper; the dark hero reads as a slightly different rectangle. That is
  precisely the Part −1 composition, which measured 89.1% of pixels inside one
  luminance band and was the whole reason Part −2 happened.

  This is a **design tradeoff the toggle creates**, not a defect, and light is
  still the default for anyone whose OS has not said otherwise. But it means dark
  mode on `/` is the weaker of the two grounds, and it should be measured the
  same way Parts −1 and −2 were before anyone calls it shipped. If it needs
  fixing, the lever is giving `.instrument` a dark-ground separation device that
  is not a surface step — the ramp has no room above `ink-050` for one, so it
  would have to be the accent hairline or a heavier `.raised`.
- **`--shadow-overlay` is not restored by `.instrument`.** An overlay inside an
  instrument on a light page gets the light shadow. Pre-existing; no live case
  (overlays are children of `<body>`); left alone deliberately.

---

## Things a future session should not re-litigate

- **`ui-ux-pro-max` is an audit tool here, not a generator.** Its
  `--design-system` output for this project recommends Bento grids, a blue
  primary, Fira Code/Sans, Lucide icons, hover-scale + soft shadows, and a
  testimonials section — every one of which is an explicit ship-blocker in
  `DESIGN.md` §2.11. Its `ux` domain and `pro-rules.md` checklist *are* useful and
  were applied to the toggle. Installed at `.agents/skills/ui-ux-pro-max`
  (symlinked into `.claude/skills/`), project-local, **not** global.
- **Framer Motion and 21st.dev were evaluated and rejected** for this project. See
  the reasoning in the session summary: the workflow they belong to is a
  greenfield "build a site from nothing" stack (Magic UI: glassmorphism, bento,
  shiny buttons, beam/retro-grid backgrounds), and this project prohibits all of
  it. The motion system here is deliberately CSS transitions +
  `animation-timeline: view()` on the compositor; `DESIGN.md` §1.4 already records
  that Framer Motion's `x`/`y`/`scale` shorthands are not hardware-accelerated.
- **`.instrument` must stay after `.paper` in source order.** Both are one class;
  source order is what lets a nested panel win the dark values back.
- **`tests/tokens.test.ts` parses the real stylesheet.** It matches `.paper {` and
  `.instrument {` at line start, and `html:has(.paper)` followed directly by its
  block. Selector lists are fine, but those three must keep their position.

---

## File map for this change

| File | What it holds |
|---|---|
| `src/lib/theme.ts` | Choice/polarity types, `CANVAS`, `THEME_INIT_SCRIPT`, `NO_JS_CLASS` |
| `src/components/ui/ThemeToggle.tsx` | The control |
| `src/app/layout.tsx` | Script injection, `viewport`, `no-js`, `suppressHydrationWarning` |
| `src/app/globals.css` | 10 depth tokens in 3 scopes; `:root[data-theme]` selector lists; `.theme-cell`; the flip transition |
| `tests/theme.test.ts` | 23 tests: orphan-rule guard, canvas parity, route pinning, init-script behaviour, toggle a11y, flip discipline |
| `tests/tokens.test.ts` | `.well` assertion updated to go through `--color-well-shade` |
| `src/app/page.tsx` · `scan/page.tsx` · `(auth)/layout.tsx` | `paper` + per-route `viewport` removed; toggle mounted |
| `src/app/app/layout.tsx` · `dashboard/page.tsx` | Toggle mounted in the topbar |
| `src/components/landing/LandingStyles.tsx` | Palette `::backdrop` now reads `--color-scrim` |
| `DESIGN.md` | Part −3 added; the Part −2 "inverts to a shaded one" claim corrected |
| `local.md` | This file |

---

## How to pick this up

```bash
git switch build/production-foundation   # FIRST. main is a bare scaffold.
git log --oneline -9                     # expect c0eff2c..b861d0f

npx vitest run          # 372 across 13 files
npx tsc --noEmit        # clean
npx next build          # 23 routes
npx next dev            # then toggle Auto/Light/Dark in any page's chrome
```

If `vitest` says "No test files found", you are on `main`. Switch branches.

To force a polarity without the UI: `localStorage.setItem('cited-theme','dark')`
then reload. `localStorage.removeItem('cited-theme')` returns you to Auto.

The five guards in `tests/theme.test.ts` were mutation-checked — each was made to
fail deliberately and then restored — so they are known to bite rather than merely
to pass.
