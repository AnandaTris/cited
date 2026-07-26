# Progress log

What has actually been built, what was verified and how, and why the load-bearing
decisions went the way they did.

Written to be resumable: if you or a fresh agent session picks this up cold, this
file plus `ROADMAP.md` should be enough to continue without re-deriving anything.

**Last verified state:** `tsc --noEmit` clean · 372 tests passing across 13 files ·
`next build` succeeds · 23 routes. The most recent work is the **polarity toggle**:
light/dark is now a reader preference rather than a property of the route, and the
dark `.instrument` scope survives on both grounds. See *Polarity is the reader's*
below, and `DESIGN.md` Part −3.

Day-to-day working notes and the current plan live in `local.md`.

---

## What Cited is

AI search visibility monitoring. It tracks how a brand appears when buyers ask an
AI assistant about its category, scores it, and returns a per-prompt fix list.

The wedge is **editorial honesty about measurement**: the score formula is
published and reproducible, modelled data is labelled as modelled everywhere it
appears, and partial coverage is stated rather than hidden. That is a positioning
choice, and most of the engineering decisions below follow from it.

---

## Built and verified

### Domain core
| File | What it does |
| --- | --- |
| `src/lib/types.ts` | Domain types, the six assistants with weights, prompt intents |
| `src/lib/scoring.ts` | Every derived number, computed in one place |
| `src/lib/coverage.ts` | Which assistants were actually measured, and what share of weight that is |
| `src/lib/engine.ts` | Deterministic modelled scan + honest live/modelled mode detection |
| `src/lib/plans.ts` | The pricing ladder — single source of truth, never hardcoded in UI |
| `src/lib/workspace.ts` | The demo workspace bundle (Northwind Analytics, fictional) |
| `src/lib/data.ts` | The two-mode dispatcher: demo bundle or Postgres |
| `src/lib/format.ts` | Presentation helpers |

The scoring maths:

```
score = 100 × Σ(assistantWeight × positionWeight × sentimentMultiplier)
              ────────────────────────────────────────────────────────
                             Σ(assistantWeight)

positionWeight = 1 / (1 + 0.45 × (rank − 1))      absent ⇒ 0
sentimentMultiplier = positive 1.00 | neutral 0.85 | negative 0.40
```

Absence contributes 0 to the numerator but still counts in the denominator. That
is what makes the score fall when you lose a placement.

### Persistence
`src/lib/db/` — `schema.sql` (idempotent, applied by `npm run migrate`), a lazily
constructed `postgres` client, and typed repositories for organizations,
workspaces, prompts, competitors, scans, and API keys.

Tables: `users`, `sessions`, `organizations`, `memberships`,
`processed_stripe_events`, `workspaces`, `competitors`, `prompts`, `scans`,
`answers`, `api_keys`, `rate_limits`.

`scans.source` is `'live' | 'modelled'`, NOT NULL. That column is the schema-level
guarantee behind the honesty rule.

### Auth
`src/lib/auth/` — scrypt password hashing with per-password salt and
`timingSafeEqual` comparison; session tokens where only the **sha256** is stored
in the database, never the token itself; a signup flow that creates user +
organization + owner membership in one transaction; a constant-ish-time
authentication path so timing does not leak whether an email exists.

Route protection lives in `src/proxy.ts` — Next.js 16 renamed middleware to proxy,
so this is not the `middleware.ts` you may expect.

### Billing
`src/lib/billing/` + `src/app/api/stripe/` — Checkout, Billing Portal, and a
webhook that verifies the Stripe signature against the **raw** body and inserts
into `processed_stripe_events` first, so redelivery is a no-op.

`limits.ts` enforces plan limits **server-side** against live counts. Plan is
always derived from the Stripe price id, never trusted from the payload.

### Scanning
`src/lib/scan/` — provider, extraction, runner. Triggered only by
`GET /api/cron/scan` behind `CRON_SECRET`. There is no scan-now button yet.

### API
`src/app/api/v1/` — bearer-token auth scoped to an organization, fixed-window rate
limiting backed by Postgres, and a `data_source` object on every response carrying
`measured: true | false`.

### Tests
12 files, 333 assertions: scoring, engine determinism, plans, auth, extraction (via
an injected fake transport), limits, billing, coverage, the Stripe checkout route,
the public grader, plus two that assert design properties rather than logic:

- `tests/tokens.test.ts` — parses `src/app/globals.css` and asserts perceptual
  properties of the palette: surface steps stay >4.5 CIE L\* apart, the up/down
  semantic pair stays isoluminant, every text step clears its APCA floor, and the
  two accent hues stay >90° apart. These exist because each one is invisible to
  `tsc`, invisible to a screenshot review, and breaks silently under a
  well-meaning eyedropper edit while every individual value still looks fine.
- `tests/demo-answers.test.ts` — the hero replays a modelled answer as prose with
  the brand names marked in place, so the excerpt and the rank list are two
  representations of the same fact. This asserts they cannot drift: every ranked
  brand appears in the excerpt, in rank order, and no unranked tracked brand does.
  A drift would put an ordinal on screen that the sentence beside it does not
  support, which is the exact failure this product exists to avoid.

No test requires a database, network, or API key.

---

## Decisions, and why

**Beachhead: SEO agencies with 10–50 clients** — not in-house marketers. One sale
is 10–50 seats, one signer, no procurement, and the trigger (a client asking "do we
show up in ChatGPT?") is observable. Full reasoning in `BUSINESS.md` §2.

**Pricing came from research, not taste** — Track $49 / Signal $129 / Agency $299.
$129 undercuts Otterly Standard ~32% per prompt; $299 undercuts Scrunch Growth
($500) while leaving agency resale margin. Base case to $2k MRR: 17 customers at a
50/30/20 mix, ARPU $123. `BUSINESS.md` §3–4.

**Score reweighted to measured coverage, not backfilled** — the scanner can only
query Claude (weight 0.08). The maths already self-normalises: `visibilityScore`
sums only over the answers it is given, so a Claude-only scan yields a Claude-only
score. The failure was presentation, so the fix is `coverage.ts` labelling rather
than faking the other five surfaces.

**Accent changed from lime to amber (`#FFAF3E`)** — functional, not aesthetic.
Lime is a green, and this product's entire chart vocabulary is up/down. A green
brand colour is indistinguishable from a positive value. Amber sits outside the
semantic vocabulary, so it can carry brand, interactivity and drift annotation
without ever meaning "good." Full argument in `DESIGN.md` Part 0.

**`/scan` became the front door** — a prospect could previously only see a
dashboard for a company that does not exist. The free public grader lets someone
type their own domain and get their own score with no signup. This was in
`BUSINESS.md` as a week-one side tactic; it should have been the product.

**Two-mode architecture** — `DATABASE_URL` set or unset. Demo mode exists so the
product is explorable with zero setup, and it is why nothing may ever present
modelled numbers as measurements.

---

## Bugs found and fixed

**`scanMode()` claimed "live" with no live scanner.** It reported `live` whenever
`ANTHROPIC_API_KEY` was set, but no live scan path existed, so setting a key made
the app claim to be measuring while serving simulated data. It now asks the
scanner, not the environment. This was the exact dishonesty the product is
positioned against.

**Single shared API key.** `/api/v1` originally authenticated against one
`CITED_API_KEY` env var and was fully open when unset. Replaced with per-organization
hashed keys plus rate limiting.

---

## Known gaps

**Coverage is 1 of 6 assistants.** Only Claude has a usable public API. ChatGPT,
Gemini, Perplexity, AI Overviews and Copilot return `unsupported` and no row is
written. A live score today means *your visibility on Claude*, at 8% of the
weighted market. This is stated in the UI, not hidden — but it is the single
biggest gap between what the product measures and what the category implies.

**No payment has ever completed.** Stripe logic is written and typechecked; the
signature check, idempotency and plan gating are correct by inspection. Nothing
has been run against a real Stripe account.

**No scan has ever run live.** `ANTHROPIC_API_KEY` is unset by choice. Extraction
is unit-tested against a fake transport only.

**Unit economics unproven.** Two `claude-opus-5` calls per prompt per scan is not
obviously cheaper than the $129 plan it serves at a daily cadence. `BUSINESS.md`
flags the $0.005/prompt-run COGS assumption as an estimate, not research. Measure
before promising a cadence.

**The free grader has real COGS and no login.** IP rate limiting is in. If it gets
traction, gate the PDF on an email rather than the score.

---

## Build status — complete

The second workflow hit a session limit and killed 7 of 8 agents mid-flight. It
was resumed by run id (completed agents replay from cache) and finished 8/8.

Verified after completion, independently of the agents' own claims. **These are the
figures as recorded at that time** — the current state is at the top of this file:

```
tsc --noEmit   clean
vitest         316 passing / 10 files      (now 333 / 12)
next build     success, 23 routes
```

Routes checked by starting the production server with **no `DATABASE_URL` and no
`ANTHROPIC_API_KEY`** and reading what came back:

| Route | Result |
| --- | --- |
| `/`, `/dashboard`, `/scan`, `/login`, `/signup` | 200 |
| `/api/health` | `{"database":false,"billing":false,"scanner":false,"mode":"demo"}` |
| `/api/v1/visibility` | `data_source.measured === false` |
| `POST /api/scan` | `measured: false`, `coverage.complete: false` |
| `/app` | 307 → `/login?next=%2Fapp` |

### Landed
- **Coverage labelling** — `src/lib/coverage.ts`, `Assistant.queryable` in
  `types.ts`, honest wiring through `scoring.ts`, `/api/v1/visibility`, the
  dashboard and the landing page. The marketing page now states plainly that only
  Claude is queried. This was the highest-value item of the three and it is done.
- **Stripe checkout fix** — the HTML-form-vs-JSON mismatch is gone. Both buttons
  on `/app/billing` are Server Actions (`src/app/app/billing/actions.ts`) that
  create the session server-side and `redirect()` to Stripe, so no browser ever
  renders a JSON URL, and Next's Origin check gives them CSRF protection a route
  handler would not have. `POST /api/stripe/checkout` stays as the programmatic
  path and now parses a form body as well as JSON. Both call the same
  `src/lib/billing/checkout.ts`, which is the only place that decides who may buy
  what. Refusals are `ActionState` in the UI and `{error, detail}` + status in the
  API — same sentences, one source. The page also refuses to draw a button for a
  plan or interval with no `STRIPE_PRICE_*` id. Verified by `npx tsc --noEmit`,
  `tests/stripe-checkout-route.test.ts` (the request/response contract, both
  encodings, every refusal code) and `sellableIntervals` cases in
  `tests/billing-limits.test.ts`. **Not** verified against a live Stripe account;
  no payment has been taken.

- **`/scan`, the free public grader** — five templated prompts, no account, IP
  rate limited. The prompts are shown to the user, because "which prompts did you
  run?" is the first question a sceptic asks.
- **Design system rebuilt to DESIGN.md** — Newsreader + Geist Mono, the 14-step
  ink ramp, sodium amber accent, cool semantics. The old token names survive as
  deprecated aliases so nothing renders as an unset custom property.
- **Art direction** — landing (`src/components/landing/`), dashboard, app, auth
  and scan all restyled onto the new system.

### Bugs the verification caught

**`/login` and `/signup` claimed a live scanner.** Both derived their counters
from the static `Assistant.queryable` flag, so they rendered `Queried live 1` on a
deployment where nothing is queried — three lines above the same page's own
"Everything it can show is modelled." Now reads the runtime via `connection()` +
`liveScanAvailable()`; verified in both branches by curl.

**`/api/stripe/portal` returned a 500 HTML page** to a caller expecting JSON when
Stripe threw. Now wrapped: 502 with a reason.

**`src/components/AnswerTicker.tsx` was dead code** on the old tokens — a trap for
whoever copied a pattern out of it next. Deleted.

### The honesty audit

Run against rendered HTML, not source, with a headless browser for the
client-rendered `/scan` report. Verbatim, in DOM order:

> `MODELLED — NOT A MEASUREMENT` — "No assistant API key is configured on this
> deployment, so nothing was asked. These numbers come from a deterministic model
> seeded from the domain."

measured at 163px **above** the score in the same column. Per-prompt rows are
tagged `SIMULATED`; the rivals and sources panels render deliberately empty, on
the grounds that printing plausible-looking competitor names would be fabrication.

### Still not true

- **`/` is statically prerendered**, so it cannot read the environment. Its
  coverage table says Claude is queried live even when no key is set. Scoped by
  its own heading ("which surfaces *a live scan* reaches") so it describes the
  build rather than the data, but it is the one surface that cannot tell you the
  scanner is off.
- **The entire `measured: true` path is unobserved.** With no `DATABASE_URL`, no
  repository, plan limit, Stripe call or bearer-token auth has ever executed.
  `/app` was verified only as a 307.
- **The public rate limiter falls back to an in-process `Map`** without a
  database — it does not survive a restart or span instances.
- **The deprecated token aliases are now unreferenced and can be deleted.** They
  were last held alive by `src/components/CoverageNote.tsx`, which the design
  rebuild rewrote onto `ink-*` / `proof-*`. Verified zero remaining uses: no bare
  `bg-|text-|border-` alias classes and no `var(--color-<alias>)` references
  anywhere in `src/`. `sentimentColor()` in `src/lib/format.ts` is not affected — it
  reads `--sentiment-*`, which live in `:root` and map onto `--color-sig-*`.
  Left in place rather than deleted because a class pointing at a removed token
  renders as **nothing**, silently, and `tsc` cannot see it — so confirm against the
  emitted CSS in `.next/static/chunks/`, not the source, before removing the block.

---

## The design rebuild

The design system was rebuilt after the first execution drew a specific complaint:
*"it's very hard to see what info we are trying to display… I'm seeing a lot of the
same colours and it's really bland. Nothing attracts my eye."*

`DESIGN.md` Part −1 is the full record. The short version, because the diagnosis is
the reusable part:

**It was not a failure of taste. It was a failure of dominance.** Every token in
`DESIGN.md` Part 2 was individually defensible, and the composition had no loudest
object, no perceptible surface ladder and no mid-scale type tier — so a reader had
no choice but to read linearly. Measured from the rendered page at 1440×900:

| | Before | After |
| --- | --- | --- |
| Chromatic pixels on `/` | 0.16% | **2.76%** |
| Pixels in the darkest luminance band | 87.9% | **37.4%** |
| Pixels above L=112 | 0.57% | **2.62%** |
| Luminance bands holding >1% share | 4 | **7** |
| Distinct colours | 3,898 | **6,782** |
| Words at ≤13px | 57.2% | **51.7%** |
| Words at 20–34px (the skimmable tier) | 0.2% | **15.2%** |
| Words in 11px UPPERCASE tracked mono | 458 | **~180** |
| Words / headings | 2,525 / 8 | **2,499 / 14** |
| Surface step size | 2.5 CIE L\* | **~5 L\*** |
| Hairline vs canvas | 1.33:1 · APCA Lc 0 | **2.07:1**, with a graded rule ramp to 4.60:1 |
| Body ink | 10.2:1 · APCA **Lc 65** | 12.62:1 · **Lc 78** |

Five things worth carrying forward:

1. **The 0.16% figure is the whole story.** §2.3 targeted "≤2% of lit pixels" for
   the accent and the build delivered one-twelfth of its own floor. "Nothing
   attracts my eye" was literally true and it was measurable.

2. **WCAG 2 hid a real contrast failure.** Body ink read as a comfortable 10.2:1
   and was APCA Lc 65 against a body floor of 75. WCAG's ratio is symmetric, so it
   scores dark-on-light and light-on-dark identically when perceptually they are not
   close. Every text step is now solved against APCA; WCAG AA falls out as a side
   effect. `tests/tokens.test.ts` asserts the floors.

3. **A texture was the worst possible mark for modelled data.** §2.3 made a
   diagonal hatch the universal mark for modelled / unqueried / degraded, reasoning
   that a hue would read as an alarm. Prestby & Greatrex, *Information
   Visualization* (2026), doi:10.1177/14738716251398423, N=285: a stippled overlay
   signalling unreliable data produced **51% lower odds of higher trust, 60% lower
   odds of a correct reading, 57% lower confidence**. The same paper found
   uncertainty shown as *legible, separable* information raised trust. On a product
   whose wedge is being believed about its own limits, the hatch halved trust in the
   qualified number. It now survives only for genuine runtime failure, where no
   value is being read.

4. **The honesty layer got its own hue.** "Proof" (H≈232, `#65bde8`) means *not
   measured*: intervals, unqueried surfaces, modelled labels, `UNVERIFIED` flags,
   roadmap items. Roughly a fifth of this product's content is caveat and all of it
   was previously rendered in the same grey as everything else, which buried the
   differentiator `BUSINESS.md` §1 identifies as the moat. Cyan is outside the
   up/down vocabulary, so a Proof-marked column still says "we could not ask" and
   never "you lost". Measured amber:cyan on `/` is about 5:1, i.e. the brand still
   dominates and the caveat layer reads as a quiet second voice.

5. **The austerity was not buying slop-immunity.** Two of the three looks AI design
   currently defaults to are *near-black with one bright accent* and *broadsheet
   hairlines with zero radius*. Part 2 specified the intersection of both.

### Bugs the rebuild caught

- **The semantic pair was not isoluminant.** `sig-up` was L\* 78.3 and `sig-down`
  L\* 58.3 — a 20-point asymmetry, so a rise popped harder than a fall
  preattentively. On a product that publishes its own formula, a palette biased
  toward good news is the contradiction a sceptical buyer would enjoy finding. Now
  within 1.0 L\* and asserted by test.
- **The drift annotation lane rendered as a 240px empty box.** It carried the same
  scroll-driven `clip-path` reveal as the marks on the plot, so on any browser with
  scroll timelines the lane was empty until the reader reached 60% of the section.
  It also violated the system's own rule against scroll-triggered reveals on text —
  a paragraph that is not there yet is indistinguishable from one that is missing.
  Only the marks on the plot animate now.
- **The drift chart reserved a fifth of its plot for nothing.** Domain was 20–80
  against data running 38–78. Tightened to 28–82.
- **`opsz` is live, and had been flagged UNVERIFIED.** Newsreader's optical-size
  axis measures a 14.6% width delta between `opsz 6` and `opsz 72`. That resolves
  the flag in `DESIGN.md` §2.2 to VERIFIED.

### What is deliberately unchanged

- Word count moved 2,525 → 2,499, not the ~1,150 originally planned. The skim layer
  added about as much as the prose cuts removed. That is a stopping point, not a
  miss: everything remaining is either the argument or a disclosure that *is* the
  moat, and cutting to a word target would have meant deleting the second kind.
  What changed is the shape — headings 8 → 14 (one per 178 words, inside the
  120–300 band layer-cake scanning needs) and the skimmable tier from 0.2% to 15.2%
  of words.
- ~~**The marketing page is still dark.**~~ Taken on 2026-07-27. See *The ground
  flip* below.

---

## The ground flip

`/`, `/scan` and the auth pages print on stock; `/app` and `/dashboard` stay dark.
`DESIGN.md` Part −2 is the full record. What is worth carrying forward:

**Dark-ramp properties are not portable, and four of them bit.** Mirroring the
hexes into normal polarity would have been wrong every time:

1. **Surface steps.** The 4.5 CIE L\* floor was solved for a *dark screen*, where
   black-level crush and glare eat small steps. On stock, 2.9 L\* is comfortably
   supra-threshold, and a 4.5 ladder would have put the zebra row at L\* 79 — heavy
   enough to read as a selection.
2. **The ink ramp's index order encodes a polarity.** In normal polarity an Lc-30
   axis mark lands at L\* 75 while a 2.07:1 divider lands at L\* 72. Mirroring
   inverts the ladder, so marks read fainter than the rules they sit on.
3. **`rule-section` stops coinciding with `ink-400`.** They were the same value on
   dark by coincidence; WCAG 1.4.11's 3:1 is materially darker than an axis mark
   needs.
4. **The accent ramps reverse.** `sodium-300` is Lc 30 on stock — it cannot carry a
   line — and `proof-300` lands at Lc 37, *below the Lc 45 floor `tokens.test.ts`
   already asserted for the credibility layer*. Each index keeps its role and the
   ramp runs the other way.

**APCA alone was not sufficient, and that is the mirror of the last rebuild's
lesson.** Solved purely on APCA floors, `ink-500` sits at Lc 64 against a floor of
45 and **3.80:1, failing WCAG AA**. Part −1's finding was that WCAG hid a real APCA
failure on dark; the reverse holds on paper. Both metrics are load-bearing, in
opposite directions, and the lower ramp is now spaced on contrast.

**The wiring is a scope, not a migration.** `ink-250` is 131 uses across `src/` and
`ink-900` is 102. `.paper` redefines the custom properties; `.instrument` restores
the dark ones and must appear after it in source order. A component written against
the dark ramp renders correctly on stock without being touched.

**One rule decided what became an instrument: a readout the machine produced.** A
live record, a chart of measurements, an answer an assistant returned. A table *we*
authored describing what we measure is paper. The four-consecutive-dark-tables
problem dissolved as a side effect rather than being arranged around.

**One prohibition relaxed, with a reason rather than a preference.** Elevation on
paper cannot be expressed by stepping the surface — there is nowhere lighter than
the stock to go — so the dark ramp's depth device is unavailable *by construction*.
One shadow token, cool-tinted, scoped to `.instrument`.

Measured on the first viewport at 1440×900, the same method as the last rebuild:

| | Dark | Paper + instrument |
| --- | --- | --- |
| Pixels in the darkest luminance band | 89.1% | **15.0%** (the instrument, one object) |
| Pixels above L\* 44 | 3.3% | **80.2%** |
| Luminance bands holding >1% share | 3 | **6** |
| Chromatic pixels | 1.93% | **3.02%** |
| Amber : cyan | 4.38 : 1 | **4.43 : 1** |

Verified independently of the edit: `tsc --noEmit` clean, 349 tests across 12 files,
`next build` succeeds at 23 routes, no horizontal overflow at 390px, no hydration
mismatch or console error on `/`, `/scan`, `/login` or `/dashboard`, and the keyboard
focus ring resolves to `#996821` on stock.

On `/dashboard` specifically, what was checked is that it carries **zero `.paper` and
zero `.instrument` elements** and that every colour token resolves to its original
`@theme` value (`ink-000` `#0a0d13`, `ink-700` `#cad1d9`, `sodium-300` `#ffaf3d`,
`proof-300` `#65bde8`, document background `rgb(10, 13, 19)`). That is a stronger
claim than a screenshot and a weaker one than byte-identical output — the rendered
markup was not diffed against the previous build.

### Caveats, stated

- **The pixel measurements are still hand-gathered**, exactly as `ROADMAP.md` flags.
  Repeatable by hand via the method above; not in CI.
- **Only the first viewport was measured.** The full-page distribution was reviewed
  by eye, not counted.
- **16 new assertions cover the palette, not the composition.** They can prove the
  paper ramp is monotonic and clears its floors; they cannot prove the page has a
  focal point.

---

## Polarity is the reader's

*2026-07-27. Full art-direction rationale in `DESIGN.md` Part −3; working notes in
`local.md`.*

The ground flip above left polarity decided by the URL: `/`, `/scan` and the auth
pages hardcoded `className="paper"` and each exported
`viewport = { colorScheme: "light" }`, while `/app` and `/dashboard` stayed dark. A
reader who disagreed had no way to say so.

`<html>` now carries `data-theme` (the resolved polarity, what the ink ramp keys
off) and `data-theme-choice` (`system` | `light` | `dark`, what was asked for),
both stamped by an inline `<head>` script before first paint. The light ramp is
declared once under a selector list — `:root[data-theme="light"], .paper` — so
`.paper` survives as a local scope and `.instrument` still wins the seam, because
a custom property set on an element always beats one inherited from an ancestor.

Three things are worth knowing before touching this:

**The depth layer had to be tokenised first, and it was not a rendering fix.**
`.raised`, `.well`, `.dotfield`, `.gridfield` and both `.spot` lamps were each
defined twice, the second time under a `.paper X` selector. Ten tokens replace the
duplicate. I initially recorded this as fixing a live bug — a 70%-white lip on the
dark hero panels — and **that was wrong**: those elements carry `instrument` and
`raised` on the same node, and the drop-shadow rule replaced the whole `box-shadow`
anyway. Measured in the browser, the rendering is unchanged. What it buys is six
fewer rules and a seam that self-corrects the first time anyone nests a `.raised`
inside an `.instrument`.

**Dark mode is the weaker ground on `/`, and that is inherent.** Part −2's central
device was the instrument dominating by being dark on stock. In dark mode it is
`#141920` on `#0a0d13` — two surface steps — which is the Part −1 composition that
measured 89.1% of pixels in one luminance band. Light stays the default for anyone
whose OS has not said otherwise. This should be re-measured before dark mode is
called finished.

**Two bugs were introduced and caught in the same session.** `overflow-hidden` on
the toggle group clipped its own focus ring (the ring's outer 3px glow sits outside
the box). And `<ThemeToggle className="hidden lg:inline-flex" />` did not hide
anything, because the component sets `inline-flex` itself and Tailwind resolves
competing display utilities by its canonical sort order rather than attribute
order — a 155px control rendered inside a 390px nav. Both are fixed and both are
now covered by `tests/theme.test.ts`.

`tests/theme.test.ts` (23 tests) holds what prose cannot: no `.paper X` rule
without a root-attribute counterpart, the `CANVAS` literals matching
`--color-ink-000` in each scope, no route re-exporting `colorScheme`, the init
script's whole resolution table including its throw path, no `box-shadow` on the
toggle's selected cell, and the flip transitioning colour only. Five of its guards
were mutation-checked — deliberately broken, observed to fail, restored.

---

## Verifying from cold

```bash
npm install
npx tsc --noEmit          # expect: clean
npx vitest run            # expect: 372 passing across 13 files
npm run build             # expect: success, 23 routes
npm run dev               # then curl the routes below
```

To exercise both grounds: toggle Auto/Light/Dark in any page's chrome, or set
`localStorage.setItem('cited-theme','dark')` and reload. `removeItem` returns to
Auto.

Routes that must work with **no keys and no database**:
`/` · `/dashboard` · `/login` · `/signup` · `/api/health` ·
`/app` (must redirect to `/login`)

The honesty invariant, which matters more than any of the above: with no
`ANTHROPIC_API_KEY` and no `DATABASE_URL`, nothing anywhere may claim data is
`live` or `measured`, and the modelled disclosure must appear **above** any score,
not beside or below it.
