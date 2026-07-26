# Setting up Cited

Written for someone who can run commands but has never set up Neon, Anthropic
or Stripe. Do the sections in order. Each one ends with a check that tells you
whether it worked.

You do not need all of it. Section 1 is free and takes one command. Sections 3
and 4 give you a real product with real measurements. Section 5 is only needed
when you want to charge someone.

| Section | What it gets you | Time |
| --- | --- | --- |
| [1. No keys](#1-what-runs-with-no-keys-at-all) | The product, on modelled data | 2 min |
| [2. Variables](#2-every-environment-variable) | The reference table | — |
| [3. Postgres](#3-postgres-neon) | Accounts, workspaces, persistence | 10 min |
| [4. Anthropic](#4-anthropic-key) | Real scans | 5 min |
| [5. Stripe](#5-stripe-in-test-mode) | Taking money | 30 min |
| [6. Vercel](#6-deploying-to-vercel) | It runs without your laptop | 20 min |
| [7. First run](#7-first-run-checklist) | Proof the whole loop works | 10 min |
| [8. Troubleshooting](#8-troubleshooting) | When it doesn't | — |
| [9. Security](#9-security-before-you-charge-anyone) | Before real money touches it | 10 min |

---

## 1. What runs with no keys at all

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. That is the whole setup for demo mode.

**Works with zero configuration:**

- `/` — the landing page, including the published score formula.
- `/dashboard` — the full product, rendered on a demo workspace.
- `/api/v1/workspaces` and `/api/v1/visibility` — the JSON API, open, returning
  the demo workspace only.
- `/api/health` — returns `{"ok":true,"database":false,"billing":false,"scanner":false,"mode":"demo"}`.
- `npm test` — the test suite never needs a key, a database, or a network.

**Does not work, by design:**

- `/signup` and `/login` say *"Accounts are unavailable — this deployment is
  running in demo mode."* There is nowhere to store a user.
- `/app` — the signed-in product. Unreachable without an account; you get
  bounced to `/login`.
- Scanning. `/api/cron/scan` returns `401` (no `CRON_SECRET`) and would return
  `503` even with one, because there is no database to scan into.
- Billing. Every Stripe route returns `503 billing_not_configured`.

### The honesty rule

Demo-mode numbers are **modelled** — a deterministic simulation seeded from the
workspace id, so the history is stable between reloads. It is not a
measurement, and nothing in this codebase is allowed to imply that it is:

- Every page that renders modelled numbers shows a **Modelled data** banner
  with the reason.
- Every `/api/v1/visibility` response carries a `data_source` object with
  `measured: true | false` and a plain-English `reason`.
- The database column `scans.source` is `'live' | 'modelled'` and `NOT NULL`,
  so a row can never be ambiguous about which it is.
- A workspace with no scans yet stays labelled `modelled`, because the one
  thing we know for certain is that nothing has been measured.

If you change this codebase, keep that property. It is the product's entire
differentiation against the incumbents.

---

## 2. Every environment variable

Copy the template and edit it:

```bash
cp .env.example .env.local
```

`.env.local` is git-ignored. `npm run dev` and `npm run migrate` both read it.
**Restart the dev server after editing it** — Next.js reads env files at boot.

Every variable is optional. The table says what breaks if you leave it out.

| Variable | Required for | What breaks without it | Where to get it |
| --- | --- | --- | --- |
| `DATABASE_URL` | Everything except the demo | No accounts, no workspaces, no scans, no billing, no API keys. `/app` is unreachable. | [Section 3](#3-postgres-neon) — Neon free tier |
| `ANTHROPIC_API_KEY` | Live scans | `/api/cron/scan` returns `503 no_live_provider`. Nothing is ever measured; the UI stays on "Modelled data". | [Section 4](#4-anthropic-key) — console.anthropic.com |
| `CRON_SECRET` | Scheduled scans | `/api/cron/scan` returns `401` on every request, including Vercel's own cron. No scan ever runs. | [Section 4](#4-anthropic-key) — `openssl rand -base64 32` |
| `STRIPE_SECRET_KEY` | Billing | Checkout, portal and webhook all return `503 billing_not_configured`. The billing page shows "Checkout is off on this deployment". | [Section 5](#5-stripe-in-test-mode) — Stripe → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | Billing | Webhook returns `503 webhook_secret_missing`. **Checkout appears to succeed and no one is ever upgraded**, because the webhook is the only writer of subscription state. | [Section 5](#5-stripe-in-test-mode) — `stripe listen`, or the endpoint's page in the dashboard |
| `STRIPE_PRICE_STARTER` | Selling Track monthly | That button returns `503 billing_not_configured`. | Stripe → Product catalogue → the price's id (`price_…`) |
| `STRIPE_PRICE_STARTER_ANNUAL` | Selling Track annually | Same, for the annual interval. | Same |
| `STRIPE_PRICE_GROWTH` | Selling Signal monthly | Same. | Same |
| `STRIPE_PRICE_GROWTH_ANNUAL` | Selling Signal annually | Same. | Same |
| `STRIPE_PRICE_AGENCY` | Selling Agency monthly | Same. | Same |
| `STRIPE_PRICE_AGENCY_ANNUAL` | Selling Agency annually | Same. | Same |
| `NEXT_PUBLIC_APP_URL` | Production only | Stripe's success/cancel/return URLs are built from the incoming request's `Host` header instead of a pinned origin. Fine locally; you want it pinned in production. | You choose it — your deployed origin, no trailing slash |
| `APP_URL` | — | Fallback for the above. Set one or the other, not both. | Same |

Two more are read but you never set them: `NODE_ENV` (Next.js sets it; it
controls the `Secure` flag on session cookies) and `VERCEL` (Vercel sets it; it
shrinks the Postgres pool to one connection per function).

Nothing else in `src/` reads `process.env`. If a guide anywhere tells you to
set something not in this table, it is out of date.

---

## 3. Postgres (Neon)

Any Postgres 13+ works — Supabase, Railway, RDS, a local `postgres` — but Neon
has a free tier that needs no card, so that is what these steps use.

### 3.1 Create the database

1. Go to <https://neon.com> and click **Sign up**. Sign in with GitHub or
   Google; no card is asked for on the free plan.
2. On first login Neon offers to create a project. Name it `cited`. Leave
   Postgres version and region at their defaults (pick a region near you or
   near where you will deploy — latency to the database is on every page load).
3. Click **Create project**. It takes a few seconds.

**Done looks like:** you land on the project dashboard and there is a database
called `neondb`.

### 3.2 Copy the connection string

1. On the project dashboard click **Connect** (top right of the Connection
   Details panel).
2. Leave the branch as `main` and the database as `neondb`.
3. Make sure **Connection pooling** is switched **on**. The pooled host has
   `-pooler` in it. Serverless functions open and drop connections constantly,
   and the pooler is what stops that exhausting the database.
4. Click the copy icon. You get something shaped like:

   ```
   postgresql://neondb_owner:npg_XXXXXXXX@ep-cool-name-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

   That string contains the password. Treat it like one.

### 3.3 Paste it into `.env.local`

```bash
# .env.local
DATABASE_URL=postgresql://neondb_owner:npg_XXXXXXXX@ep-cool-name-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
```

No quotes needed. No trailing spaces. One line.

### 3.4 Create the tables

```bash
npm run migrate
```

This applies `src/lib/db/schema.sql`. Every statement is `IF NOT EXISTS`, so
running it twice is safe and running it on every deploy is safe.

**Done looks like:**

```
Applying /Users/you/dev/cited/src/lib/db/schema.sql …
Done. 12 tables in the public schema.
```

(12 is today's count — the number is only a sanity check that DDL actually
ran. If it says `0`, nothing was created.)

If you have not created `.env` you will also see `.env not found. Continuing
without it.` — that is expected and harmless.

### 3.5 Confirm it worked

Restart the dev server, then:

```bash
curl -s localhost:3000/api/health
```

```json
{"ok":true,"database":true,"billing":false,"scanner":false,"mode":"live"}
```

`"mode":"live"` means the app has a database. It does **not** mean anything has
been measured — `scanner` is still `false` until section 4.

You can also look at the tables directly from Neon's **SQL Editor**:

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1;
```

You should see `answers`, `api_keys`, `competitors`, `memberships`,
`organizations`, `processed_stripe_events`, `prompts`, `rate_limits`, `scans`,
`sessions`, `users`, `workspaces`.

---

## 4. Anthropic key

This is what turns modelled numbers into measurements.

### 4.1 Create the key

1. Go to <https://console.anthropic.com> and sign up.
2. **Billing → Add credits.** The API is prepaid and separate from any Claude
   subscription you may have; with a zero balance every scan fails with a
   credit error. $20 is plenty to get started.
3. **API keys → Create Key.** Name it `cited-dev`. Copy it — it is shown once.
4. Put it in `.env.local`:

   ```bash
   ANTHROPIC_API_KEY=sk-ant-api03-...
   ```

5. While you are in a terminal, generate the cron secret too:

   ```bash
   openssl rand -base64 32
   ```

   ```bash
   CRON_SECRET=<the output>
   ```

Restart the dev server.

**Done looks like:** `curl -s localhost:3000/api/health` now returns
`"scanner":true`.

### 4.2 What a scan actually costs

Be clear-eyed about this before you turn on daily scanning.

A scan makes **two Claude calls per prompt per assistant**: one to get the
answer (with web search enabled, up to 4 searches), one to extract the
structured row from it. Both use `claude-opus-5`. Current list price is $5 per
million input tokens and $25 per million output tokens, and Anthropic bills the
web-search tool separately per search — check the pricing page in the console
for that rate.

Rough arithmetic: the answer call carries search results, so it is the
expensive one — call it 10–20k input tokens and a few hundred output. That puts
one prompt somewhere in the region of **$0.05–$0.15**, plus search charges.

Which means:

| Workload | Prompts × cadence | Ballpark |
| --- | --- | --- |
| One Track customer | 25 prompts, weekly | a few dollars a month |
| One Signal customer | 100 prompts, daily | **more than the $129 they pay you** |

Do not take those numbers as gospel — **measure your own**. Run one scan
(section 7.4), then look at the usage graph in the Anthropic console. But treat
"daily scanning at Opus prices" as an open unit-economics question, not a
solved one. Options when you get there: a cheaper model for the extraction
call, a lower real cadence than the plan advertises, or a higher price.

### 4.3 What "live" does and does not mean

Only **Claude** is queried. Every other assistant in `ASSISTANTS` — ChatGPT,
Perplexity, Gemini, AI Overviews, Copilot — is reported as unsupported, with
the reason, and **no row is written for it**. A scan summary lists them under
`unsupported`.

Nothing claims to be live until a real scan has run and written rows with
`scans.source = 'live'`. Setting `ANTHROPIC_API_KEY` alone does not flip any
label on any existing data — a workspace whose only scans are modelled keeps
saying "Modelled data" until it is actually scanned.

---

## 5. Stripe, in test mode

Do all of this in **test mode** first. Nothing here touches real money.

### 5.1 Create the account and find the test keys

1. Go to <https://dashboard.stripe.com/register> and sign up. You can skip the
   business-details activation for now — test mode works without it.
2. In the dashboard, find the **Test mode** toggle (top right) and make sure it
   is **on**. Everything below assumes it is. Test and live mode have
   completely separate products, prices, keys and webhooks.
3. Go to **Developers → API keys**.
4. Copy the **Secret key** (starts `sk_test_`). Click *Reveal* first.

```bash
# .env.local
STRIPE_SECRET_KEY=sk_test_...
```

You do not need the publishable key. Cited never touches a card number; Stripe
Checkout does.

### 5.2 Create the three products and six prices

Cited sells three plans, each monthly or annually. The annual price is billed
**once a year**, but the UI advertises it as a lower monthly-equivalent — so
the annual amount is 12 × the advertised monthly-equivalent.

| Plan | Product name | Monthly price | Annual price | Advertised as |
| --- | --- | --- | --- | --- |
| `starter` | Track | $49.00 / month | $468.00 / year | $39/mo billed annually |
| `growth` | Signal | $129.00 / month | $1,236.00 / year | $103/mo billed annually |
| `agency` | Agency | $299.00 / month | $2,868.00 / year | $239/mo billed annually |

For each of the three:

1. **Product catalogue → Add product** (some accounts label it *Products → Add
   product*).
2. **Name**: `Track` (then `Signal`, then `Agency`).
3. Under **Pricing**: choose **Recurring**, set the amount to the monthly figure
   above, currency USD, billing period **Monthly**.
4. Click **Add another price**. Set the annual amount, billing period
   **Yearly**.
5. **Save product**.

Now collect the ids. Open the product, and under **Pricing** each row has an
API id.

> **The id you want starts with `price_`.** A `prod_…` id is the *product*, not
> the price, and Cited will never match it — the webhook derives a customer's
> plan from the price id Stripe reports on the subscription, so a wrong id here
> means a paying customer never gets upgraded.

Click the **⋯** next to a price → **Copy price ID**, or open the price and copy
the `price_…` at the top.

```bash
# .env.local
STRIPE_PRICE_STARTER=price_...          # Track, monthly
STRIPE_PRICE_STARTER_ANNUAL=price_...   # Track, yearly
STRIPE_PRICE_GROWTH=price_...           # Signal, monthly
STRIPE_PRICE_GROWTH_ANNUAL=price_...    # Signal, yearly
STRIPE_PRICE_AGENCY=price_...           # Agency, monthly
STRIPE_PRICE_AGENCY_ANNUAL=price_...    # Agency, yearly
```

Double-check each line against the table. A swapped pair here charges the wrong
amount and grants the wrong limits, and nothing in the code can detect it.

### 5.3 Forward webhooks to localhost

Stripe cannot reach `localhost`, so the CLI tunnels events to you.

Install it:

```bash
brew install stripe/stripe-cli/stripe     # macOS
# other platforms: https://docs.stripe.com/stripe-cli#install
stripe login
```

`stripe login` opens a browser; approve the pairing.

Then, in a terminal you leave running:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

It prints:

```
> Ready! Your webhook signing secret is whsec_abc123... (^C to quit)
```

Copy that `whsec_…` into `.env.local` and **restart the dev server**:

```bash
STRIPE_WEBHOOK_SECRET=whsec_abc123...
```

This secret belongs to `stripe listen` only. The endpoint you create in the
dashboard for production has a different one. Mixing them up gives you
`400 invalid_signature`.

**Done looks like:** with the dev server restarted, `curl -s
localhost:3000/api/health` returns `"billing":true`, and in a third terminal:

```bash
stripe trigger customer.subscription.updated
```

The `stripe listen` terminal shows the event, and forwards it with a `200`
response. (`handled: false` in the body is correct here — that fake customer
does not match any organization in your database.)

### 5.4 Test a payment

1. Make sure `DATABASE_URL` is set and you have signed up in the app
   (section 7.1). Billing is per organization; there is nothing to bill without
   one.
2. Go to <http://localhost:3000/app/billing>.
3. In the **Signal** card, click **Monthly · $129** (or **Annual · $103**).
4. Stripe Checkout opens. Fill in:
   - Card number `4242 4242 4242 4242`
   - Expiry: any future date, e.g. `12/34`
   - CVC: any 3 digits, e.g. `123`
   - Name / postcode: anything
5. Submit. You are returned to `/app/billing?checkout=success`.

**Done looks like:**

- The `stripe listen` terminal shows `checkout.session.completed` and
  `customer.subscription.created`, both forwarded with `200`.
- `/app/billing` shows **Signal** as the current plan, and the prompt counter in
  the header now reads `… / 100 prompts`.
- In Neon's SQL editor:

  ```sql
  SELECT name, plan, subscription_status, stripe_customer_id FROM organizations;
  ```

  `plan` is `growth`, `subscription_status` is `active`.

If a plan card shows *“No Stripe price is configured…”* instead of buttons, see
[Troubleshooting](#a-plan-card-says-no-stripe-price-is-configured).

Other useful test cards: `4000 0000 0000 0002` is declined,
`4000 0000 0000 3220` requires 3D Secure. Full list:
<https://docs.stripe.com/testing>.

### 5.5 Going live

Do this only when you are ready to take real money. **Everything in test mode
stays in test mode** — none of the objects you just made exist on the live side.

What changes:

1. **Activate the account.** Stripe → **Activate payments**: business details,
   bank account, tax information. Until this is done, live mode rejects
   payments.
2. **Turn off the Test mode toggle.**
3. **Recreate all three products and all six prices in live mode.** They are
   different objects with different `price_…` ids. There is no copy button
   between modes; do it by hand against the table in [5.2](#52-create-the-three-products-and-six-prices)
   and check every amount twice.
4. **Get the live secret key.** Developers → API keys → Secret key, now
   `sk_live_…`.
5. **Create a real webhook endpoint** — this replaces `stripe listen`, which is
   a local development tool only:
   - Developers → **Webhooks → Add endpoint**.
   - **Endpoint URL**: `https://your-domain.com/api/stripe/webhook`
     — your deployed URL, not localhost.
   - **Select events** — exactly these five, which are the ones the handler
     acts on; anything else is acknowledged and ignored:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_failed`
   - Add endpoint, then **Reveal** its signing secret (`whsec_…`).
6. **Put the live values in your hosting provider's environment, not in
   `.env.local`.** `sk_live_`, the six live `price_…` ids, and the endpoint's
   `whsec_…`. See [section 6](#6-deploying-to-vercel).

> **The reminder that catches everyone:** the webhook endpoint URL must point
> at the deployed site. If you deploy and forget this step, checkout works,
> money moves, and nobody is ever upgraded — because the webhook is the only
> code path that writes subscription state. Stripe's endpoint page shows
> delivery attempts and their responses; check it after your first real sale.

Keep your test-mode keys in `.env.local` for local work. Live keys belong only
in production.

---

## 6. Deploying to Vercel

### 6.1 Import the repository

1. Push the repo to GitHub.
2. <https://vercel.com/new> → **Import** the repository.
3. Framework preset is detected as Next.js. Leave build and output settings
   alone.
4. **Do not deploy yet** — expand **Environment Variables** first (next step).
   If you already deployed, that is fine; add the variables and redeploy.

### 6.2 Set the environment variables

Project → **Settings → Environment Variables**. Add each one for the
**Production** environment (and Preview, if you want previews to work against a
separate database):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The pooled Neon string. Consider a separate Neon project for production. |
| `ANTHROPIC_API_KEY` | A key made specifically for production, so you can revoke it alone. |
| `CRON_SECRET` | A **fresh** `openssl rand -base64 32` — not the one from your laptop. |
| `STRIPE_SECRET_KEY` | `sk_live_…` in Production. `sk_test_…` in Preview, if you use Preview. |
| `STRIPE_WEBHOOK_SECRET` | The `whsec_…` from the dashboard endpoint you created in [5.5](#55-going-live). |
| `STRIPE_PRICE_*` (six of them) | The **live-mode** price ids. |
| `NEXT_PUBLIC_APP_URL` | `https://your-domain.com`, no trailing slash. |

Then **Deploy**.

### 6.3 Run the migration against the production database

Vercel does not run it for you. Run it from your machine, pointing at the
production database:

```bash
DATABASE_URL='postgresql://…production…' npm run migrate
```

A `DATABASE_URL` set in the shell wins over `.env.local`, so this does not
touch your dev database. Quote the string — connection strings contain `?` and
`&`.

**Done looks like:** `Done. 12 tables in the public schema.`, and
`curl -s https://your-domain.com/api/health` returns `"database":true`.

Re-run this after any change to `schema.sql`. It is idempotent.

### 6.4 Configure the cron

`vercel.json` is already in the repo:

```json
{
  "crons": [{ "path": "/api/cron/scan", "schedule": "0 6 * * *" }]
}
```

That is 06:00 UTC daily. Daily is the right cadence at the platform level even
though Track is a weekly plan — the scheduler in `listDueWorkspaces()` decides
per workspace whether today is its day, spreading weekly workspaces across the
week by hashing the workspace id. A daily trigger where nothing is due is a
cheap no-op.

Vercel picks the file up on the next deploy. Confirm under **Project →
Settings → Cron Jobs**; the job should be listed with its schedule and next
run.

Authentication is automatic: **because you set `CRON_SECRET` as an environment
variable, Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` with the
request**, which is exactly what the route checks. There is nothing else to
configure — but if `CRON_SECRET` is missing, the route refuses every request,
including Vercel's, and no scan will ever run.

Two limits worth knowing:

- Cron frequency and count are limited by plan. Hobby allows a small number of
  jobs, fires them roughly once a day, and the trigger time is approximate.
  Check <https://vercel.com/docs/cron-jobs> for the current numbers.
- The route asks for a 300-second `maxDuration`. If your project's plan or
  compute settings cap it lower, the run is cut short — which the route is
  built for: it stops starting new workspaces when the budget runs low, reports
  `truncated: true` and a `deferred` count, and the next trigger picks up the
  rest. A truncated run is not a lost run.

Test it by hand once:

```bash
curl -s -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/scan
```

### 6.5 Point Stripe at production

Back in Stripe (live mode) → Developers → Webhooks → your endpoint. Confirm the
URL is `https://your-domain.com/api/stripe/webhook` and that
`STRIPE_WEBHOOK_SECRET` in Vercel matches that endpoint's signing secret.

Use **Send test webhook** from the endpoint page. The delivery log should show
`200`.

---

## 7. First-run checklist

Do this end to end at least once, locally, with `DATABASE_URL` and
`ANTHROPIC_API_KEY` set.

### 7.1 Sign up

<http://localhost:3000/signup>. Give an email, a password, and an organization
name.

One transaction creates the user, the organization and your owner membership.
The organization starts on `trial` with `subscription_status = 'trialing'` and a
14-day `trial_ends_at`.

**Done looks like:** you land on `/app`. `SELECT email FROM users;` returns your
address, and `password_hash` starts with `scrypt$` — the plaintext is never
stored.

### 7.2 Create a workspace

You are sent to `/app/onboarding`. Fill in the brand name, its domain and the
category ("AI search visibility monitoring", say).

**Done looks like:** the workspace switcher appears in the header and `/app`
renders — labelled **Modelled data**, because nothing has been scanned yet.
That label is correct and it will stay until 7.4.

### 7.3 Add competitors and prompts

- `/app/competitors` — add two or three real competitors with their domains.
  These are hints for the extraction step and the share-of-voice chart.
- `/app/prompts` — add the questions a buyer would actually ask an assistant.
  Onboarding suggests starters based on your brand and category; take them and
  edit. Aim for 5–10 to start; you pay per prompt per scan.

**Done looks like:** the prompt counter in the header moves, e.g. `7/100
prompts`. Trying to exceed your plan's limit returns a `402` with the plan name
and the ceiling.

### 7.4 Trigger a scan

There is **no button for this**. The only trigger is the cron endpoint:

```bash
curl -s -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/scan
```

It will take a minute or two — every prompt is a live web-searching Claude call
plus an extraction call, five at a time.

**Done looks like** a JSON summary:

```json
{
  "ok": true,
  "date": "2026-07-26",
  "due": 1,
  "scanned": 1,
  "completed": 1,
  "answers": 7,
  "results": [{ "status": "complete", "assistants": ["claude"], "written": 7, "unsupported": [ … ] }]
}
```

`assistants: ["claude"]` and a populated `unsupported` array are correct, not a
bug — see [4.3](#43-what-live-does-and-does-not-mean).

Reload `/app`. The banner should now read **Live scans**, and the numbers are
measurements. `SELECT scan_date, source, status FROM scans;` shows one row with
`source = 'live'`.

Running it again the same day is a no-op: a completed live scan for today
already exists, so the workspace is not due.

### 7.5 Hit the API with a key

1. `/app/api-keys` → **Create key**.
2. The plaintext `ck_…` is shown **once**. Copy it now; only its SHA-256 is
   stored and there is no way to recover it.

```bash
export CITED_KEY=ck_...

curl -s -H "Authorization: Bearer $CITED_KEY" localhost:3000/api/v1/workspaces
curl -s -H "Authorization: Bearer $CITED_KEY" \
  "localhost:3000/api/v1/visibility?window=30" | jq '.data_source, .summary'
```

**Done looks like:**

```json
{ "kind": "live", "source": "live", "measured": true, "reason": "Querying assistants directly." }
{ "visibility_score": 41.2, "presence_rate": 0.57, … }
```

`"measured": true` only appears once real scans exist. Before that you get
`"kind": "modelled"` with a reason, and that is the whole point.

---

## 8. Troubleshooting

### `DATABASE_URL is not set.` from `npm run migrate`

The script loads `.env` then `.env.local` from the repository root. Check that
the file is named exactly `.env.local`, is in the repo root (not `src/`), and
the line has no quotes, no `export`, and no space around the `=`. To bypass the
file entirely:

```bash
DATABASE_URL='postgresql://…' npm run migrate
```

A `DATABASE_URL` already set in your shell always wins over the file.

### `npm run migrate` prints "Migration failed"

Read the message after it — it comes from Postgres.

- *timeout / ENOTFOUND / ECONNREFUSED* — wrong host, or the Neon project is
  suspended. Open the Neon dashboard once to wake it and retry.
- *password authentication failed* — the string was truncated or re-typed. Copy
  it again from Neon's **Connect** dialog.
- *no pg_hba.conf entry … SSL off* — your string has `sslmode=disable`. Remove
  it; the client only disables TLS when you explicitly ask.
- *permission denied to create extension "pgcrypto"* — the role is not an owner.
  On Neon the default `neondb_owner` role can do this; if you made a restricted
  role, use the owner for migrations.

### The app says "running in demo mode" but I set `DATABASE_URL`

Restart the dev server. Next.js reads env files at boot, not per request.
Confirm with `curl -s localhost:3000/api/health` — `"mode"` should be `"live"`.

### Webhook returns `400 {"error":"invalid_signature"}`

The signature is verified against the raw request body and the secret.

- Are you using the right secret? `stripe listen` prints its own; each
  dashboard endpoint has a different one. They are not interchangeable.
- Did you restart the dev server after setting `STRIPE_WEBHOOK_SECRET`?
- Is anything between Stripe and the route re-serialising the body — a tunnel,
  a proxy, a rewrite? Re-encoded JSON never matches the signature.

### Webhook returns `503 {"error":"webhook_secret_missing"}`

`STRIPE_WEBHOOK_SECRET` is not set in the environment the route is running in.
On Vercel, check the variable is attached to the right environment and redeploy
— env changes need a new deployment.

### Webhook returns `503 {"error":"billing_not_configured"}`

Either `STRIPE_SECRET_KEY` or `DATABASE_URL` is missing. Both are required: an
event with nowhere to write is worse than a rejected one.

### A plan card says “No Stripe price is configured”

`STRIPE_SECRET_KEY` is set but the `STRIPE_PRICE_*` variable for that plan is
missing or blank, so there is nothing to check out with. The page shows the
sentence instead of a button on purpose — a button whose only possible outcome
is an error is worse than an explanation. Fill in the six price ids from
[5.2](#52-create-the-three-products-and-six-prices) and restart.

A single interval can be missing on its own: with only `STRIPE_PRICE_GROWTH`
set, the Signal card offers **Monthly** and notes that annual billing has no
price on this deployment.

If the whole page says *“Billing not configured”*, `STRIPE_SECRET_KEY` itself is
missing — the buttons and the portal are switched off entirely.

### Driving checkout without the UI

The buttons on `/app/billing` are Server Actions: they create the Checkout
Session on the server and redirect straight to Stripe, so a browser never sees
a JSON URL. `POST /api/stripe/checkout` is the programmatic path and answers
with JSON. It accepts either encoding — both go through the same
`src/lib/billing/checkout.ts`:

```bash
curl -s -X POST localhost:3000/api/stripe/checkout \
  -H 'content-type: application/json' \
  -b 'cited_session=<your session cookie>' \
  -d '{"planId":"growth","interval":"month"}'

# identical result from a form encoding
curl -s -X POST localhost:3000/api/stripe/checkout \
  -b 'cited_session=<your session cookie>' \
  -d 'planId=growth&interval=month'
```

Open the returned `url`. A refusal comes back as
`{"error": "<code>", "detail": "<sentence>"}` with a matching status: `503`
billing or price not configured, `401` signed out, `403` wrong role, `400`
unknown plan or interval, `409` already subscribed, `502` Stripe itself failed.

### Checkout succeeded but the plan did not change

The webhook is the only writer of subscription state.

- Is `stripe listen` (local) or the dashboard endpoint (deployed) actually
  running and pointed at `/api/stripe/webhook`?
- Check the delivery log: `stripe listen`'s terminal locally, or Developers →
  Webhooks → your endpoint → recent deliveries. A non-`200` tells you which of
  the errors above you have.
- If the response was `200` with `{"handled": false}`, the event arrived but
  matched nothing: usually a price id in `STRIPE_PRICE_*` that does not match
  the price actually purchased. The plan comes from the price id and nothing
  else. Re-check them against the table in [5.2](#52-create-the-three-products-and-six-prices).

### `401` from `/api/v1/*`

Read the `code` field:

- `missing_token` — no `Authorization` header. It must be
  `Authorization: Bearer ck_…`.
- `invalid_token` — the key is wrong, or it was revoked. Revoked keys are
  indistinguishable from never having existed, on purpose. Keys are shown once
  at creation; if you lost it, issue a new one.

Related non-401s: `403 demo_scope` means this deployment has no
`DATABASE_URL`, so the API can only read the demo workspace. `403
workspace_not_yours` and `404 workspace_not_found` mean the `?workspace=` id is
not one of yours. `429 rate_limited` is 120 requests per 60 seconds per
organization — read `Retry-After`.

### `/api/cron/scan` returns `401`

`CRON_SECRET` is unset, or the bearer token does not match byte for byte. An
unset secret means *nothing* can authorise, deliberately — an open scan
endpoint spends money. On Vercel, set the env var and redeploy; Vercel Cron
then sends it for you.

### `/api/cron/scan` returns `503 {"error":"no_live_provider"}`

`ANTHROPIC_API_KEY` is not set. The response's `unsupported` array lists every
assistant and why it cannot be queried. The endpoint refuses rather than
falling back to a modelled scan, because a modelled scan filed as a measurement
is the one thing this product cannot do.

### A scan comes back `"status": "failed"`

Look at `reason` and `errors` in that workspace's summary.

- `"No answers recorded (N attempted, N failed)."` — every call failed. A
  complete scan with zero answers would render as a visibility score of zero, a
  measured collapse, so it is recorded as failed instead. The `errors` array has
  the real cause.
- `claude: 401 …` or a credit message — the API key is wrong, or the Anthropic
  account is out of credit. Top up in the console.
- `claude: 429 …` — rate limited by Anthropic. Your account tier caps requests
  per minute; fewer prompts or a higher tier.
- `claude: refused the prompt (…)` — Claude's safety classifiers declined this
  prompt. Rephrase it as the buyer question it is meant to be. A prompt that
  reads like an attempt to elicit something else will keep getting refused.
- `Extraction was refused.` — the same thing on the second call, reading the
  answer. Usually the answer's content, not your prompt.
- `Extraction did not match the schema.` / `returned invalid JSON.` — rare;
  retry. The scan is idempotent per (workspace, date, source), so re-running the
  endpoint fills in the prompts that failed rather than starting over.

### `402` when adding a prompt, competitor or workspace

Plan limits, enforced server-side against the database on every write. The
message names the plan, the ceiling and your current usage. Upgrade, or delete
something. Limits are counted per organization (competitors per workspace).

---

## 9. Security before you charge anyone

Work through this list before real money or real customer data touches the
deployment.

1. **Rotate `CRON_SECRET` for production.** Use a value that has never been on
   your laptop, in a chat, or in a screenshot:

   ```bash
   openssl rand -base64 32
   ```

   Set it in Vercel and redeploy. It is the only thing standing between the
   internet and an endpoint that spends your Anthropic credit. Rotate it again
   any time it might have leaked — nothing but the cron depends on it, so a
   rotation costs one redeploy.

2. **Never commit `.env.local`.** `.gitignore` covers `.env*` (with an explicit
   exception for the placeholders-only `.env.example`). Verify before your first
   push:

   ```bash
   git check-ignore -v .env.local     # should print the matching rule
   git ls-files | grep -c '^\.env\.local$'   # must be 0
   ```

   If a key ever lands in a commit, rotate it — do not just delete the file.
   Git history keeps it, and so does anyone who cloned.

3. **Live Stripe keys only in production.** `sk_live_` belongs in the hosting
   provider's environment and nowhere else — not in `.env.local`, not in
   Preview deployments, not in a `.env` you share. Preview should use
   `sk_test_`. Every branch deploy on Vercel is a public URL; a live key there
   is a live key on the internet.

4. **API keys are shown once.** `/app/api-keys` returns the plaintext `ck_…` in
   the response to the call that created it, and never again — only the SHA-256
   and an 8-character prefix are stored. Do not add logging that prints one, do
   not put one in a support ticket, and revoke rather than reissue when someone
   leaves. Revoked keys read as invalid, not as "revoked", so a probe learns
   nothing.

5. **Use separate credentials per environment.** A production Anthropic key, a
   production Neon project, a production Stripe key. When one leaks you revoke
   one thing, and you can tell which environment produced which usage.

6. **Know what is stored and what is not.** Passwords are scrypt hashes with
   their parameters recorded inline. Session cookies are stored as SHA-256, so
   the table cannot be used to impersonate anyone. Cited never sees a card
   number — Stripe Checkout and the billing portal are hosted by Stripe. Do not
   add anything that breaks those properties.

7. **Set `NEXT_PUBLIC_APP_URL` in production.** Without it, Stripe's return URLs
   are derived from the request's `Host` header, which the caller controls.

8. **Check `/api/health` after every deploy.** It returns booleans only — never
   a connection string or an error detail — and it is rate limited. It is the
   fastest way to catch "the deploy went out with an env var missing":

   ```bash
   curl -s https://your-domain.com/api/health
   ```

   Production should read
   `{"ok":true,"database":true,"billing":true,"scanner":true,"mode":"live"}`.
   Anything `false` there is a section of this document you skipped.
