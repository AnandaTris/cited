# Progress log

What has actually been built, what was verified and how, and why the load-bearing
decisions went the way they did.

Written to be resumable: if you or a fresh agent session picks this up cold, this
file plus `ROADMAP.md` should be enough to continue without re-deriving anything.

**Last verified state:** `tsc --noEmit` clean · 197 tests passing across 6 files ·
`next build` succeeds · 19 routes. See *In flight* at the bottom for work that was
mid-build when this was written.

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
6 files, 197 assertions: scoring, engine determinism, plans, auth, extraction (via
an injected fake transport), and limits. No test requires a database, network, or
API key.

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

Verified after completion, independently of the agents' own claims:

```
tsc --noEmit   clean
vitest         316 passing / 10 files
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
- **39 deprecated token aliases remain**, all in `src/components/CoverageNote.tsx`.

---

## Verifying from cold

```bash
npm install
npx tsc --noEmit          # expect: clean
npx vitest run            # expect: 197+ passing
npm run build             # expect: success
npm run dev               # then curl the routes below
```

Routes that must work with **no keys and no database**:
`/` · `/dashboard` · `/login` · `/signup` · `/api/health` ·
`/app` (must redirect to `/login`)

The honesty invariant, which matters more than any of the above: with no
`ANTHROPIC_API_KEY` and no `DATABASE_URL`, nothing anywhere may claim data is
`live` or `measured`, and the modelled disclosure must appear **above** any score,
not beside or below it.
