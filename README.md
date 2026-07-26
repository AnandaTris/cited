# Cited

AI search visibility monitoring. Tracks how a brand appears when buyers ask an AI assistant about its category — and tells you which prompts you're losing.

> **What it measures today: Claude only.** The score weights six assistants, but
> only Claude exposes an API this can query. ChatGPT, Google AI Overviews, Gemini,
> Perplexity and Copilot are weighted, tracked, and **not measured** — no answer is
> recorded for them and they are left out of the score rather than estimated. That
> is 8% of the weighted market. Every score in the UI says so next to it.

## Why this exists

Buyers increasingly ask an assistant instead of running a search. If the assistant names three tools in your category and you aren't one of them, you never entered the funnel and your analytics will never show it. Cited measures that gap per prompt, per assistant, over time.

The wedge against incumbents is honesty: **the score formula is published**, modelled data is labelled as modelled everywhere it appears, and partial coverage is stated rather than hidden. The paragraph above is the product working as designed — a competitor with the same limitation would show you a number and let you assume it meant six. See `/#score` in the app.

## Running it

```bash
npm install
npm run dev
```

That is the whole setup for demo mode — no keys, no database, no account.

```bash
npx vitest run      # 333 tests, no database or network required
npm run build       # 23 routes
npm run migrate     # applies src/lib/db/schema.sql — needs DATABASE_URL
```

- `/` — landing page
- `/dashboard` — the product, on a modelled demo workspace
- `/scan` — the free public grader: five templated prompts, no account, nothing stored.
  Accepts `?domain=` so the landing page's hero field carries through; the value is
  sanitised server-side in `src/app/scan/page.tsx` and nothing is stored.
- `/api/v1/workspaces`, `/api/v1/visibility` — JSON API
- `POST /api/scan` — the same grader `/scan` calls, so the button and the curl cannot disagree
- `/api/health` — booleans describing which of the modes below are on

### The two modes

Cited runs with `DATABASE_URL` set or unset, and the difference is the product's
whole positioning.

| | `DATABASE_URL` unset | `DATABASE_URL` set |
| --- | --- | --- |
| Data | Modelled, deterministic, labelled | Whatever has actually been scanned |
| Accounts | None — `/signup` says so | Email + password, sessions, organizations |
| `/app` | Unreachable | The product |
| Billing | Off | Stripe, gated on `STRIPE_SECRET_KEY` |
| API auth | Open, demo workspace only | `Authorization: Bearer ck_…`, scoped to your org |

Add `ANTHROPIC_API_KEY` and a scan can query Claude for real; without it,
`/api/cron/scan` refuses rather than filing a simulation as a measurement.

**[SETUP.md](SETUP.md) has the full walkthrough** — every environment variable
in one table, plus step-by-step Neon, Anthropic, Stripe and Vercel setup.

```bash
curl -s 'http://localhost:3000/api/v1/visibility?window=30' \
  -H "Authorization: Bearer $CITED_KEY" | jq '.data_source, .summary'
```

## How the score works

```
score = 100 × Σ(assistantWeight × positionWeight × sentimentMultiplier)
              ────────────────────────────────────────────────────────
                             Σ(assistantWeight)

positionWeight = 1 / (1 + 0.45 × (rank − 1))      absent ⇒ 0
sentimentMultiplier = positive 1.0 | neutral 0.85 | negative 0.4
```

Being absent from an answer contributes nothing to the numerator but still counts in the denominator — that is what makes the score fall when you lose a placement. Assistant weights are **assumptions** about share of answer volume, listed in `src/lib/types.ts` and shown in the UI.

Both sums run only over the answers actually collected, so the score is always scaled to the surfaces present. A Claude-only scan yields a Claude-only score — correct arithmetic, and a presentation hazard, which is why `src/lib/coverage.ts` pairs every rendered score with what was measured.

## The documents

Each is written to be read on its own; together they should let anyone — including a fresh agent session — pick this up cold.

| File | What it answers |
| --- | --- |
| [SETUP.md](SETUP.md) | Which keys you need and exactly how to get them. Neon, Anthropic, Stripe test mode, Vercel, troubleshooting. Start here if you are running it. |
| [PROGRESS.md](PROGRESS.md) | What has been built, what was verified and *how*, the reasoning behind the load-bearing decisions, and the bugs the verification caught. |
| [ROADMAP.md](ROADMAP.md) | What is next, ordered by what blocks revenue. Includes what is deliberately *not* being built, so it does not get relitigated. |
| [BUSINESS.md](BUSINESS.md) | Positioning, the agency beachhead, the pricing ladder, and the funnel arithmetic to $2,000 MRR. Claims are tagged with a source or marked UNVERIFIED. |
| [DESIGN.md](DESIGN.md) | The researched design system — type scale, colour ramp, motion tokens, and section-by-section art direction. **Read Part −1 first**: it records what the first execution got measurably wrong and supersedes §2.2–2.7. |

## Layout

```
src/lib/types.ts       domain types, assistant weights, prompt intents
src/lib/plans.ts       the pricing ladder (single source of truth)
src/lib/scoring.ts     every derived number, computed in one place
src/lib/engine.ts      deterministic modelled scan + live-scan mode detection
src/lib/data.ts        the two-mode dispatcher: demo bundle or Postgres
src/lib/workspace.ts   the demo workspace bundle
src/lib/db/            schema.sql, the migrate script, repositories
src/lib/auth/          scrypt passwords, sessions, signup
src/lib/billing/       Stripe client, price-id → plan, plan-limit enforcement
src/lib/scan/          provider (Claude), extraction, runner, scheduler
src/lib/scan/public-grader.ts  the free /scan run: templates, caps, grading
src/lib/coverage.ts    what a score was measured on — pairs with every score
src/lib/api-auth.ts    bearer-token auth for /api/v1
src/proxy.ts           route protection (Next.js 16 calls this proxy, not middleware)
src/app/globals.css    the design tokens (DESIGN.md Part -1)
src/components/ui/     the design-system primitives everything composes from
src/components/ui/Editorial.tsx  crosshead, standfirst, key number, sidenote, pull quote
src/components/landing/  the landing page's interactive artifacts
src/components/CoverageNote.tsx  the strip that sits under every score
src/app/dashboard      the public modelled demo
src/app/scan           the free public grader
src/app/app            the signed-in product
src/app/(auth)         login and signup
src/app/actions        server actions: auth, workspace mutations
src/app/api/v1         the JSON API
src/app/api/scan       the public grader's endpoint
src/app/api/cron/scan  the only scheduled scan trigger
src/app/api/stripe     checkout, portal, webhook
tests/                 333 assertions over 12 files, no database or network
tests/tokens.test.ts   perceptual properties of the palette, parsed from globals.css
tests/demo-answers.test.ts  the hero excerpt cannot contradict its own rank list
scripts/               one-off utilities, safe to delete
```

## Honest status

### What is verified, and how

`npx tsc --noEmit` is clean, `npx vitest run` is 333 tests over 12 files, and
`npm run build` succeeds on all 23 routes. Beyond that, the following was checked by starting the
production server with **no `DATABASE_URL` and no `ANTHROPIC_API_KEY`** and
reading what actually came back, not by reading the source:

| Route | Result |
| --- | --- |
| `/`, `/dashboard`, `/scan`, `/login`, `/signup` | 200 |
| `/api/health` | 200, `{"database":false,"billing":false,"scanner":false,"mode":"demo"}` |
| `/api/v1/visibility` | 200, `data_source.measured === false` |
| `/app` | 307 → `/login?next=%2Fapp` |
| `POST /api/scan` | 200, `data_source.measured === false`, `coverage.complete === false` |

In that state no rendered page claims its numbers are live or measured. The
dashboard leads with "Modelled data — not a measurement"; a `/scan` report leads
with a full-width "Modelled — not a measurement" band **above** the score, not
beside or below it; each headline score on `/dashboard`, `/app` and `/scan` is
followed by a coverage strip naming its denominator; and `/login` and `/signup`
report "Queried live 0 / Not measured 6" because that is what a deployment with
no assistant key does.

### What is still not true

- The **modelled** scan is a deterministic simulation, seeded from the workspace ID so history is stable. It exists so the product is explorable without keys. It is not a measurement, and the UI never claims otherwise. `scans.source` is `'live' | 'modelled'` and never null, and `/api/v1/visibility` carries a `data_source` object with `measured: true | false`.
- The **live** scan queries exactly one surface: **Claude**, via the Anthropic SDK. ChatGPT, Perplexity, Gemini, Google AI Overviews and Copilot are all reported as `unsupported` with a reason, and no row is written for them. The score's assistant weights therefore describe a market Cited cannot yet fully measure — a one-assistant scan is honest, a one-assistant scan presented as six would not be.
- **No live scan has ever been observed in this repository.** Every claim above about the `measured: true` path is a claim about code and unit tests, not about a run that happened. The whole verification table was produced with the scanner switched off, which is the honest half of the matrix and the easy half.
- The landing page is statically prerendered, so its "Which surfaces a live scan reaches" table describes **the build**, not the deployment serving it. On a deployment with no `ANTHROPIC_API_KEY` that table still marks Claude as `Live` while nothing can be queried at all. It is scoped in its caption and heading rather than fixed; `/scan`, `/login` and `/signup` read the environment at request time via `connection()` and do not have this problem.
- The free `/scan` grader is 5 templated prompts, 1 assistant pass, 3 runs an hour per IP, capped in `src/lib/scan/public-grader.ts` as constants. With no assistant key it returns a modelled result labelled modelled, and it deliberately renders **no** rival brands and **no** cited sources on a modelled run rather than inventing plausible ones. Without `DATABASE_URL` the rate limiter is a per-process map, so it does not survive a restart and is not shared between instances.
- Postgres, email/password auth, plan-limit enforcement, Stripe checkout/portal/webhook, and a bearer-token API exist and are wired to the schema in `src/lib/db/schema.sql`. **None of it has been run against a real customer, and none of it was exercised in the verification above** — every database path is unreached when `DATABASE_URL` is unset, so `/app` and the signed-in product have not been rendered against real data here.
- Scans are triggered only by `GET /api/cron/scan` behind `CRON_SECRET`. There is no "scan now" button in the UI.
- Checkout and the billing portal are Server Actions (`src/app/app/billing/actions.ts`) that redirect to Stripe; `POST /api/stripe/checkout` remains as the programmatic entry point and accepts a form body as well as JSON. Both call the same `src/lib/billing/checkout.ts`, so the UI and the API cannot disagree about who may buy what. Every refusal — no Stripe key, no price id for that plan, wrong role, already subscribed, Stripe itself failing — comes back as a sentence rendered next to the button rather than a dead button or a page of raw JSON. **No real payment has ever been taken**: the flow is verified by types, unit tests over the request/response contract, and Stripe test mode per SETUP.md §5, not by a live charge. `POST /api/stripe/portal` still repeats its own authorization rather than sharing that module, but its Stripe call is wrapped: a failure returns a 502 with a reason, not a 500 HTML page to a caller expecting JSON.
- Unit economics are unproven. Two `claude-opus-5` calls per prompt per scan, with web search on the first, is not obviously cheaper than the $129 plan it would serve at a daily cadence. Measure before promising a cadence — see SETUP.md §4.2.

### Known debt in the design system

- `src/app/globals.css` still carries a block of **deprecated colour aliases** (`--color-bg`, `--color-surface`, `--color-muted`, `--color-signal`, `--color-warn` and the rest) mapped onto the current ramp. New code uses `ink-*`, `sodium-*`, `proof-*`, `sig-*`.
- **They are now unreferenced and the block can go.** The design rebuild moved the last holdout, `src/components/CoverageNote.tsx`, onto `ink-*`/`proof-*`; there are zero bare alias classes and zero `var(--color-<alias>)` references left in `src/`. Deleting it is a one-line change plus a check — but check against the emitted CSS in `.next/static/chunks/`, not the source, because a class pointing at a removed token renders as **nothing**, silently, and `tsc` cannot see it.
- `--color-warn` now maps onto `proof-300` rather than `sig-down`. It always meant "not measured" at its call sites, not "this is bad". Replace at the call site rather than relying on the alias.
- One shared `Notice` component in `src/app/app/billing/page.tsx` renders five different messages through a single hatch treatment. Four are genuine failures and belong there; **"Subscription not active" is a disclosed plan gate and should carry Proof**. Splitting it needs a `tone` prop.
- `src/app/app/billing/page.tsx` also has one branch ("no Stripe price configured") now set in Proof while its two sibling branches are neutral grey. It sits on the seam between "a limit we chose" and "a thing that is unavailable"; if all three should read as neutral deployment facts, that is the one to revert.

### Next

The two things that actually block a first customer, both from [ROADMAP.md](ROADMAP.md) §0:

1. **Prove checkout** with your own Stripe test keys — the contract is unit-tested, no payment has ever been taken.
2. **Run one real scan and count the tokens.** `BUSINESS.md` assumes $0.005 per prompt-run. At $0.015, Signal at $129 is a 25% gross-margin product. That single number decides whether the pricing table is solvent.
