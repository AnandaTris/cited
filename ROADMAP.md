# Roadmap

Ordered by what blocks revenue, not by what is interesting to build.

Read `PROGRESS.md` first for what exists. Read `BUSINESS.md` for why the beachhead
is agencies and where the $2k MRR number comes from.

The organising question for every item: **does this stop someone paying?**

---

## 0 — Before you charge anyone

Small, and genuinely blocking. None of this is optional.

- [ ] **Prove checkout end to end** with your own Stripe test keys. The logic is
      written and typechecked; no payment has ever completed. Follow `SETUP.md` §5,
      pay with `4242 4242 4242 4242`, and confirm the webhook flips
      `organizations.plan` in Postgres.
- [ ] **Run one real scan.** Set `ANTHROPIC_API_KEY`, hit `/api/cron/scan`, and
      read the rows in `answers`. Until this happens, extraction is only tested
      against a fake transport.
- [ ] **Measure COGS on that scan.** Count the tokens. `BUSINESS.md` assumes
      $0.005/prompt-run and flags it as an estimate. At $0.015, Signal ($129) is a
      25% gross-margin product and Agency is near breakeven. This single number
      decides whether the cadence in the pricing table is solvent.
- [ ] **Rotate `CRON_SECRET`** and confirm `.env.local` is not committed.
- [ ] **Set up error tracking** (Sentry or equivalent). Right now a production
      exception is invisible.
- [ ] **Back up Postgres.** Neon has branching; turn on retention before real data
      exists.

---

## 1 — Blocks the first customer

### Assistant coverage beyond Claude
The biggest gap between what Cited measures and what the category implies. Today:
1 of 6 surfaces, 8% of weighted volume.

Three routes, in descending order of how much I would recommend them:

1. **Perplexity API** — has a real public API. Cheapest honest win. Takes coverage
   from 8% → 19%.
2. **Gemini API** — also public. 19% → 33%.
3. **ChatGPT + AI Overviews via headless scraping** — would take coverage past 60%,
   but it is fragile, violates Google's terms, and `BUSINESS.md` §8 argues a solo
   operator loses that arms race against a funded competitor. Do this last, or not
   at all, and understand the exposure before you do.

Every provider added must set `queryable: true` in `src/lib/types.ts` and be
reflected by `coverage.ts` automatically — do not special-case the labelling.

### Scan-now button
Scans currently only fire from `GET /api/cron/scan` behind a secret. A customer who
has just added five prompts cannot see anything until the next cron tick. This is a
bad first-run experience and it is a small job: a server action, a queued scan, and
an optimistic UI state.

### Alerts
The Track plan promises "email alerts on rank drops" and the code does not send
email. Either build it (Resend is the obvious choice) or remove the claim from
`src/lib/plans.ts`. Shipping a feature list you do not fulfil is the one thing this
product cannot afford.

### Onboarding that produces a populated dashboard
A new workspace shows an empty state until a scan runs. Consider a modelled
backfill on creation — clearly labelled as modelled — so the first login shows the
shape of the product rather than a blank page. The honesty rule applies: it must be
unmissably marked.

---

## 2 — Blocks the first ten customers

### Server-log attribution — the real differentiator
`BUSINESS.md` §1 argues this, not prompt tracking, is the defensible wedge: AI
crawler hits and no-referrer session reconstruction from the customer's own server
logs. Nobody affordable measures the demand side deterministically, and no API
change can block it.

Three ingest paths, in the order the research recommends shipping them:
1. **JS tag** — catches no-referrer sessions, but *not* crawler hits (crawlers do
   not execute JS)
2. **Cloudflare / Vercel edge worker** — catches both
3. **Raw log upload** — the fallback for customers who control neither

`BUSINESS.md` §8 names the honest ceiling: agencies frequently do not control their
clients' infrastructure, so assume 40–60% of clients ever get fully instrumented.
That assumption is unvalidated and is the single biggest execution risk in the plan.

### White-label PDF export
Gated to Agency in the pricing table and not built. This is the artifact an agency
puts in front of a client, which makes it the reason they keep paying. Probably the
highest-leverage item in this whole section.

### Client read-only links
Also promised on Agency. A shareable, tokenised, read-only workspace view.

### Drift annotation
`BUSINESS.md` §1 calls this the "drift referee" and treats it as core positioning:
annotate every chart with model-release events so a customer can tell "your
visibility changed" from "their model changed." SparkToro's finding — under a 1 in
100 chance that two identical prompts return the same brand list — means unexplained
swings *will* happen. Being the vendor who explains them is free credibility.

### Multi-seat
`memberships` exists in the schema with roles. There is no invite flow. Agency
promises 15 seats and client logins.

---

## 3 — Blocks scale

- **Redis rate limiting.** Postgres fixed-window is fine now and becomes a
  round-trip tax later.
- **Background job queue.** Scans run inline in a request. A 300-prompt Agency
  workspace will not survive a serverless timeout.
- **Per-workspace scan scheduling** honouring each plan's `cadence`.
- **Answer archival.** `answers` grows at prompts × assistants × days per
  workspace. Partition or roll up beyond 90 days.
- **Caching.** The dashboard recomputes every derived number on each render.
  Fine at 17 customers, wasteful at 500.
- **Audit log** for anything that touches billing or API keys.

---

## 4 — Go-to-market

`BUSINESS.md` §5's 90-day plan leans on ~7,000 cold contacts. That is the weak
point: cold email as the sole load-bearing channel is a 2020 playbook, and the
research's own §8 flags deliverability collapse in weeks 5–6 as a top failure mode.

Now that `/scan` exists, rewrite §5 around it:

- [ ] **Outreach becomes a deliverable, not a demo request.** "I ran four of your
      clients, here's the PDF" instead of "can I show you something." Same email,
      far better reply rate, and it is the asset §6 already drafts.
- [ ] **Gate the PDF on an email, not the score.** Keeps the 60-second self-serve
      promise intact while capturing the lead — and protects the free grader's COGS.
- [ ] **Publish the drift index** — fixed prompt set, run daily, free, public. It is
      credibility, a content engine, and a link magnet in one, and it is the only
      marketing artifact that is also a product proof.
- [ ] **Comparison pages** (`Otterly alternative`, `Peec AI vs`, …). Expect zero
      90-day revenue; they exist so outreach has something to link to.
- [ ] **Agency communities** — answer questions, do not pitch. Slow, and the
      research rates it the highest-conversion channel available without ad spend.

One caution from the research worth repeating: every stated weakness of Profound,
Peec, Otterly and Scrunch in `BUSINESS.md` is **inference, not testimony** — Reddit
and LinkedIn were inaccessible to every researcher. Before committing hard to the
drift-referee positioning, do 10 recorded agency calls. If agencies do not actually
feel the drift pain and just want a PDF with their logo on it, the positioning is
wrong and the cheaper white-label play is the real business.

---

## 5 — Deliberately not doing

Recorded so they do not get relitigated:

- **A "rank in AI" number.** Fishkin is right that it is baloney, and shipping one
  would contradict the entire positioning. Visibility rate with a run count and
  confidence interval, always.
- **Enterprise.** 60–120 day cycles with security questionnaires do not fit a
  90-day window or a solo operator.
- **Selling direct to local SMBs.** Willingness to pay caps around $29–99 and the
  underlying signal is roughly two-thirds noise. Reach them through agencies.
- **AppSumo.** Converts a $129/mo product into a one-time $59 payment and anchors
  the price permanently.
- **Paid ads.** CAC math does not work at this ACV without a warm funnel.

---

## Debt

- Design tokens were renamed mid-build (lime → amber). Any Tailwind class pointing
  at a token the theme no longer defines renders as **nothing**, and `tsc` cannot
  see it. Grep before trusting the UI.
- `src/lib/workspace.ts` demo bundle uses a hardcoded `todayIso` of `2026-07-26`.
  It will read as stale eventually.
- `migrate.ts` applies one idempotent schema file with no migration history. That
  is deliberate and correct today; it stops being correct at the first destructive
  change (a dropped column or renamed table). Swap it for a real runner then.
- No E2E tests. The 197 unit tests do not cover a single full request path.
