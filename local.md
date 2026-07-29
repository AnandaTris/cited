# local.md — working roadmap

**Purpose.** A handoff document. Anything a future session (or another device)
needs to pick this up without re-deriving it. Updated as work lands, not at the end.

**Branch:** `build/production-foundation`.
**Last updated:** 2026-07-29, session "Concourse Board rebrand".
**State on stopping:** working tree dirty — the rebrand is **not committed yet**.

### Read this before you panic

`main` is still `b39a5b3 Initial commit from Create Next App` — one commit, a bare
scaffold. If you land on `main` the project will look **deleted**. Nothing is wrong.
You are on the wrong branch.

```bash
git switch build/production-foundation
```

---

## The angle I am working to

> **A measurement you can act on names its own cause.**

The site is a departure board. A delayed train does not say *something went
wrong*, it says *delayed 14 min, awaiting inbound stock*. Cited's differentiator
is the same move: when the number changes, name the cause; when a surface cannot
be measured, strike the row and state why.

Full specification in `DESIGN.md`, which was rewritten from scratch this session
and replaces the previous 1,031-line document entirely.

### Why the rebrand happened

Ado's report: the site was "not really easy to read" and wanted "clean and
bright, bright colours, darker contrast for serious information."

The diagnosis was not taste. `src/app/globals.css` line 330 read
`--default-font-family: var(--font-mono)` — **monospace was the default family
for the whole document.** Every spec table, caption, button and paragraph that
was not explicitly the display serif rendered in Geist Mono, much of it uppercase
and tracked out. That is the whole readability failure; no colour or spacing work
could have fixed it while that line stood.

Ado chose **ground-up new visual world** and **new brighter primary** over a
surface refresh, so the old world is now anti-reference rather than authority.

---

## What is implemented

| # | Item | State |
|---|---|---|
| 1 | `PRODUCT.md` written from `BUSINESS.md` + confirmations | **done** |
| 2 | Direction rolled (`concept-seed`, key `501e81a2`, index 6) and chosen by Ado | **done** |
| 3 | Direction contract emitted as an HTML comment, survives the build | **done** |
| 4 | Typography rebuilt: Archivo replaces Newsreader; mono demoted to data | **done** |
| 5 | Palette rebuilt: three-lamp board vocabulary | **done** |
| 6 | Board grammar classes added to `globals.css` | **done** |
| 7 | Surfaces table rebuilt as struck rows with reason codes | **done** |
| 8 | Table cell roles split (`.t-cell` vs mono) | **done** |
| 9 | Pricing cells and marks moved to the new vocabulary | **done** |
| 10 | Hero re-pointed from brand to agency reader | **done** |
| 11 | `DESIGN.md` rewritten from the built world | **done** |
| 12 | Visual review of routes other than `/` | **not started** |
| 13 | Commit and push | **not started** |
| 14 | Text face swapped again: Radio Canada replaces Archivo | **done, unreviewed** |

### The palette, and the one test that shaped it

| Role | Means | Dark | Light |
|---|---|---|---|
| Departure green (`sodium`) | live, measured | `#3ddc8f` | `#11794d` |
| Advisory amber (`proof`) | modelled, unverified, not shipped | `#ffc247` | `#8a6510` |
| Stop red (`stop`) | not queried, cancelled | `#ff6b5e` | `#b3271b` |

The first attempt paired green with a steel blue for Proof.
`tests/tokens.test.ts` asserts the two accents sit **>90° apart in hue**, because
Sodium means *measured* and Proof means *not measured*. Green/blue is 57° and
failed. Green/amber is 111° and passes. The constraint and the world agreed:
amber is the board's own advisory lamp. **Do not re-litigate this by moving Proof
back to a cool hue without re-reading that test.**

Amber is no longer the brand. Green owns the CTA, the focus ring, the wordmark
dot and the live lamp.

---

## Verified

```
npx tsc --noEmit    clean
npx vitest run      372 passed, 13 files   (all pre-existing tests still pass)
npx next build      compiled, 23 routes
```

Zero console errors on `/` in both polarities. No horizontal overflow at 390px.
All tables fit their scroll containers at 1440px.

---

## Next up

Ordered by what I would do first on returning.

1. **Commit.** The whole rebrand is uncommitted. Conventional commits, split by
   concern: tokens/type, board grammar, page/component sweep, docs.
2. **Look at the new face on `/` before anything else.** Radio Canada landed
   after `DESIGN.md` was written and has not been seen on the page. It is
   narrower and lighter than Archivo at identical settings, and its weight axis
   stops at 700 where Archivo had 900 — so `.t-d1` and `.t-d2` now sit at the
   ceiling. If the display tiers read thin, the fix is condensation (the width
   floor is 75, and `--width-board` is only at 84) or size, not weight.
3. **Review the other routes.** `/scan`, `/login`, `/signup`, `/app/*`,
   `/dashboard` inherit the new tokens and therefore already changed, but none
   was visually inspected. This is the highest-risk unknown in the build.
4. **Re-solve the accent ramps against APCA.** Green and amber were solved for
   WCAG AA and the hue-separation test, not re-derived against the APCA floors
   the neutral ramp uses.
5. **The nav theme toggle is still visually heavy** — three cells competing with
   the nav links for attention. It survived the rebrand untouched.
6. **The wordmark was not redrawn.** It renders in Radio Canada now, so it has
   changed twice without ever being decided — "Cited." with an accent dot is
   inherited composition.
7. **`prefers-contrast` / `forced-colors`**, still never considered.
8. **Decide `main`.** Unchanged from before: the product branch is pushed, `main`
   is a bare scaffold, and whether the product becomes `main` is a human call.

---

## Things a future session should not re-litigate

- **Mono means fixed cell.** Figures, codes, identifiers, verbatim prompts. Not
  sentences, not labels, not buttons, not captions. This is the rebrand's central
  rule and reversing it reintroduces the exact defect it fixed.
- **An absence is never blank space.** A surface Cited cannot query gets a struck
  row and a stated reason at the same size as the claim it qualifies. This is
  `DESIGN.md` §0 rule 3 and it is the commercial point of the whole direction.
- **`ui-ux-pro-max` is an audit tool here, not a generator** — unchanged advice,
  though the specific §2.11 ship-blockers it violated have been renumbered into
  `DESIGN.md` §4.
- **`.instrument` must stay after `.paper` in source order**, and
  `tests/tokens.test.ts` still parses the real stylesheet by matching `.paper {`
  and `.instrument {` at line start.

---

## Known gaps, stated rather than implied

- Only `/` was visually reviewed. See *Next up* item 2.
- The finish review ran **in-thread**, not through impeccable's shipped
  `finish-reviewer` subagent, because this session is configured not to spawn
  subagents unless asked.
- **No comp round.** Image generation was unavailable (`OPENAI_API_KEY` unset),
  so the three rendered compositional options the flow calls for were skipped and
  the direction went from the roll straight to code.
- No visual-regression snapshots, as before.

---

## How to pick this up

```bash
git switch build/production-foundation
npx vitest run          # 372 across 13 files
npx next dev            # then toggle Auto/Light/Dark in any page's chrome
```

If `vitest` says "No test files found", you are on `main`. Switch branches.
