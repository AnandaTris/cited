# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: SEO and digital agency founders / Heads of SEO, running 10–50 client
accounts.** Confirmed as the beachhead in `BUSINESS.md` §2 and confirmed again by the
user on 2026-07-29 as the audience the marketing site addresses.

The buying situation is specific and observable: a client asks *"do we show up in
ChatGPT?"* on a monthly call, and the agency has no answer beyond opening ChatGPT and
eyeballing it. Purchase happens within days of that call, not at budget season. One
signer, a company card, no procurement, no security review.

Deprioritised, and not the addressee of the marketing site: in-house Heads of SEO
(same sales effort, one-sixth the contract value) and local SMBs (willingness to pay
caps at $29–99/mo, and only ~35% of domains repeat between runs in local AI answers,
so there is no stable signal to sell).

## Product Purpose

Cited measures whether an AI assistant names a brand when a buyer asks it for a
recommendation, and reports that measurement with its error bars attached.

It runs a disclosed set of prompts against assistant surfaces, records which brands are
named and in what order, reads sentiment from the answer text, and computes a published
visibility score. It is built to give an agency something to say on the call where the
client asks the question — and, at the paid tiers, something to bill against.

Success is an agency that can answer the client's question with a number, defend the
number when it moves, and hand its team a page-level worklist derived from it.

## Positioning

**Cited measures what actually happened rather than simulating it, and it names the
cause when a score moves.**

Two claims a neighbouring product cannot truthfully copy:

1. **Deterministic attribution.** The category measures the supply side by simulation
   ("we asked ChatGPT 500 times, here is your share of voice"). Cited reads real AI
   crawler hits and real no-referrer sessions on the client's own server. A tool that
   never touches the origin cannot replicate this, which is also why it survives the
   bundling threat from Semrush/Ahrefs/AgencyAnalytics.
2. **The drift referee.** Citation sets move for reasons unrelated to the customer.
   Every vendor shows a line going down and lets the client assume it is the agency's
   fault. Publishing "this movement was not you" is commercially impossible for a vendor
   whose product *is* the line, and it is free credibility for Cited.

**What Cited will never ship: a rank.** There is no ranking position inside an AI
answer. The product prints a visibility rate, the run count behind it, and the interval
around it, and it discloses the prompt set. This is a positioning choice, not a feature.

## Operating Context

Agencies evaluate on a laptop, in daylight, usually between client calls and often with
the client's own dashboard open in another tab. Output has to survive being pasted into
a client-facing PDF or read aloud on a call, so a figure that cannot be explained in one
sentence is a liability rather than a feature.

The relevant existing rituals: the monthly client call, the QBR deck, the white-label
PDF report, GA4's Acquisition → channel-group screen, and the ticket queue an agency
hands its content team.

## Capabilities and Constraints

**Ships today (5 of 8 defined measures):** answer presence, answer position, sentiment,
cited sources, and the visibility score. Weekly cadence by cron. Free public grader —
5 prompts, no account, nothing stored, 3 runs an hour. Stripe billing across three
plans, a bearer-token JSON API, CSV export, workspaces, competitors, and API keys.

**Defined and explicitly not shipped:** crawler hit stream, no-referrer session
reconstruction, and the public drift index. All three are marked as unshipped on the
marketing page itself.

**The load-bearing constraint:** a live scan currently queries **Claude only — 8% of
weighted answer volume.** The other five weighted surfaces (ChatGPT 42%, Google AI
Overviews 21%, Gemini 14%, Perplexity 11%, Copilot 4%) are reported as *not queried*,
never inferred. Without an assistant API key the product runs on a modelled dataset and
labels itself `modelled` on every screen and in every API response. Any design that
hides or softens this breaks the product's central claim.

**Pricing (fixed, matches `src/lib/plans.ts`):** Track $49/mo, Signal $129/mo, Agency
$299/mo, each with a 20% annual discount. 14-day Signal trial, card required. The free
grader is permanent and is not a tier.

**Terminology that must stay exact:** *visibility rate* (never "rank"), *run count*,
*interval*, *not queried*, *modelled* vs *live*, *drift*, *worklist*.

## Brand Commitments

Confirmed by the user on 2026-07-29 as surviving the rebrand:

- **The name "Cited."** How the wordmark is set is open; the name is not.
- **The honesty layer** — run counts, confidence intervals, "not queried" rows, the
  published formula, `UNVERIFIED` tags. To be designed as a visible feature, not as fine
  print.
- **A reader-controlled light/dark toggle**, resolved before first paint, with the
  reader's choice persisted. Polarity belongs to the reader, not to the route.
- **The eight-section structure of the landing page and its content**, including every
  factual claim and its attached caveat.

Voice, as evidenced throughout the existing copy and docs: plain, declarative, and
willing to state what the product cannot do in the same size type as what it can.

## Evidence on Hand

Real, and usable on the page:

- **SparkToro** — n=2,961 prompts, 600 volunteers, published methodology: two identical
  prompts return the same brand list under 1 time in 100. The strongest evidence in the
  pack.
- **TapClicks** — n=446,000 visits: 70.6% of AI-driven traffic arrives with no referrer
  and is filed as Direct. **Single source, no published methodology, UNVERIFIED**, and
  labelled as such wherever it appears.
- **The published score formula**, reproducible in a spreadsheet from the raw answers,
  with zero proprietary constants.
- **The five free-grader prompt templates**, printed verbatim before a visitor runs them.
- **The surface coverage table** — six weighted surfaces, one queried, with the reason
  each of the other five is not.

Absent, and not to be fabricated: **no customers, no testimonials, no logos, no case
studies, no revenue figures, no benchmarks of Cited's own accuracy.** The demo workspace
(Ledgerline, Kestrel, Verso, Fathom, Parity, Basalt) is synthetic and is labelled
`modelled` wherever it is shown.

## Product Principles

1. **The caveat is the product.** Every number travels with its run count, its interval,
   and its source. Where the evidence is one unreplicated study, the page says so in the
   same size type as the finding.
2. **Never print a rank.** Visibility rate, runs, interval. A measurement the product
   could not make is reported as not made, never estimated.
3. **Measured beats simulated.** Where a claim can be grounded in something that
   actually happened on the client's own origin, that is the claim to lead with.
4. **Output an agency can bill against.** The deliverable is a worklist and an export,
   not a dashboard to admire.
5. **Checkable over impressive.** Given a choice between a figure that persuades and a
   figure that can be reproduced, ship the reproducible one.

## Accessibility & Inclusion

WCAG 2.2 AA is a hard floor and is currently enforced by tests rather than by prose:
text contrast holds in both polarities, focus is always visible, the theme control is
operable by keyboard and announced correctly, and no route pins a colour scheme. Numeric
type is tabular and slashed-zero so figures can be compared down a column. Motion is
gated behind `prefers-reduced-motion`.
