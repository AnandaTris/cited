<!--
  Produced by a four-lens research sweep (competitors, pricing, ICP, channels)
  plus a synthesis pass. Claims are tagged with a source, an explicit
  "assumption:", or UNVERIFIED. Read the UNVERIFIED tags before acting on a
  number — several load-bearing figures are single-source or vendor-published.

  src/lib/plans.ts is the code-side source of truth for the ladder in §3 and
  matches it.
-->

# Cited — Go-To-Market

*Business plan section. Every figure carries a source, an "assumption:" label, or an UNVERIFIED flag.*

---

## 1. Positioning

**Cited is the only AI-visibility tool that measures what actually happened — real AI crawler hits and real no-referrer sessions on your server — instead of simulating it, and annotates every score movement with the model release that caused it.**

The wedge is two structural gaps the funded incumbents cannot close without contradicting their own pitch:

- **Deterministic attribution.** The entire category measures the supply side by simulation ("we asked ChatGPT 500 times, here's your share of voice"). Nobody affordable measures the demand side deterministically. One analysis of 446,000+ visits found 70.6% of AI-driven traffic arrives with no referrer and gets bucketed as Direct ([TapClicks](https://www.tapclicks.com/blog/how-to-track-ai-referral-traffic-and-fix-your-marketing-attribution-in-2026)) — **UNVERIFIED, single source**, but directionally corroborated by GA4's own channel gaps. Profound has Agent Analytics, but it's bundled at $399/mo behind sampling features. Marginal cost of log-based attribution is near zero: no LLM API spend.
- **The drift referee.** Citation rates reportedly swing 40–60% month-to-month for identical prompts (**UNVERIFIED**, aggregator-sourced), and SparkToro's study (n=2,961 prompts, 600 volunteers, published methodology — the strongest evidence in the research pack) found a **<1 in 100 chance** two identical prompts return the same brand list. Every vendor's dashboard shows a line going down and implies it's your fault. Publishing "your score moved for reasons unrelated to our product" is commercially impossible for them and free credibility for us.

**Where the researchers disagree, and my call.** The competitor researcher says "a cheaper prompt tracker is not a gap — 40+ products, $19–99/mo, HubSpot/Ahrefs/Semrush give it away." The pricing researcher then built a ladder that is exactly a cheaper prompt tracker, priced per prompt. **The competitor researcher is right and I'm siding with them — but only halfway.** Prompt tracking is table stakes: an agency cannot put a report in front of a client without it, and refusing to ship it means losing every deal on the feature grid. So Cited ships prompt tracking as a *commodity input priced near cost*, and gates the two things nobody else has — attribution and drift — as the reason to pay. We compete on prompt count only defensively; we never lead with it.

**What we never ship: a rank.** Fishkin: *"Any tool that gives a 'ranking position in AI' is full of baloney."* We ship visibility rate with a published run count and confidence interval, and we disclose the prompt set. That is the answer to the single most damaging objection in the category, and it's a positioning choice, not a feature.

---

## 2. ICP — one beachhead

**SEO/digital agencies with 10–50 clients, sold to the founder or Head of SEO.**

Not in-house Heads of SEO (segment #2 in the research), and explicitly not local SMBs.

Why this one:

- **One sale is 10–50 seats.** ACV is 6× the in-house buyer at the same sales effort. This changes the unit economics more than any channel decision.
- **One signer, no procurement.** Agency founder with a company card. No security review, no legal, no DPA. Enterprise (segment #3) pays $2,000–5,000/mo but takes 60–120 days and a security questionnaire — that does not fit a 90-day window.
- **The trigger is frequent and observable.** A client asks *"Do we show up in ChatGPT?"* on a monthly call and the agency has no answer beyond opening ChatGPT and eyeballing it ([martech.org](https://martech.org/your-client-just-asked-if-they-show-up-in-chatgpt-now-what/)). A vendor-run AgencyAnalytics survey puts this at **66% of agencies naming AI search visibility as the top new client request, 48% unable to track it** — **vendor survey, directional only**. Purchase happens within days of that call, not at budget season.
- **They are findable.** Agencies self-identify publicly: services pages, client logo walls, Slack/Discord communities, LinkedIn. In-house SEOs are not listable at scale; agencies are.
- **Attribution is easier here.** Agencies already have GA4 and often CDN/server access for their clients — the exact access Cited's deterministic layer needs. An in-house buyer would have to file a ticket with engineering.

Local SMBs are reached *through* agencies, never directly: WTP caps near $29–99/mo, and only 35% of domains repeat between runs in local AI answers (Search Engine Land) — you cannot sell a stable dashboard on a two-thirds-noise signal.

---

## 3. Pricing

| Tier | Price | Annual | Gates |
|---|---|---|---|
| **Track** | **$49/mo** | $470/yr | 25 prompts · 1 workspace · 3 competitors · 4 models (ChatGPT, AI Overviews, AI Mode, Perplexity) · 3 seats · **weekly** refresh · drift annotations · email digest |
| **Signal** | **$129/mo** | $1,240/yr | 100 prompts · 3 workspaces · 10 competitors · 6 models (+Claude, Copilot) · unlimited seats · daily on 4 core models · **AI crawler + no-referrer attribution (1 domain)** · citations/sources report · API + CSV · 1 white-label PDF/mo |
| **Agency** | **$299/mo** | $2,870/yr | 350 pooled prompts · 10 client workspaces + 3 pitch workspaces · unlimited competitors · 6 models · unlimited seats + client read-only logins · weekly default, daily on 100 flagged prompts · **attribution on all 10 domains** · full white-label (logo + custom domain on report links) · scheduled client digests · API |

**Why these numbers.**

- **$49** sits at the bottom of the verified $49–99 practical entry band, above the Otterly $29 floor. At $1.96/prompt it *matches* Otterly Lite ($1.93) and Peec Starter ($1.90 — **UNVERIFIED**, peec.ai/pricing renders client-side and returned no figures on fetch). Deliberately not a discount play. Differentiation at this tier is including Google AI Mode, which Otterly charges $9–149 extra for (verified on otterly.ai/pricing).
- **$129** at $1.29/prompt undercuts Otterly Standard ($1.89, verified) by 32%. It attacks Semrush's AI Visibility Toolkit head-on: same price band, 100 prompts vs Semrush's 25, and Semrush charges another $99 per additional domain (**Semrush specifics are Trakkr-sourced, not semrush.com — UNVERIFIED**).
- **$299** undercuts Scrunch Growth ($500, verified on scrunch.com/pricing) and Peec Growth (~$495, UNVERIFIED) at $0.85/prompt. A 5-client agency recovers it at $60/client; the agency resells at a reported $300–800/client (**UNVERIFIED**, agency-blog sourced). That margin gap is the entire sales pitch.
- **Weekly is the default refresh, not daily.** This is the margin lever *and* the upgrade trigger. Assumption: blended COGS ~$0.005/prompt-run (LLM API + SERP scraping for AI Overviews/AI Mode, which have no API). Under that: Track ~$2/mo, Signal ~$65/mo (50% GM), Agency ~$135/mo (55% GM). **This number is an estimate, not researched — validate before launch.** At $0.015/run, Signal is a 25% GM product and Agency is near breakeven; the fix is cadence, not price. Attribution adds near-zero marginal cost, which is precisely why it is the differentiator we can afford to give away deep.
- **Expansion:** +25 prompts $25/mo · +workspace on Signal $29/mo · daily-refresh on Track $20/mo.

**Trial: 14 days of Signal, credit card required, 20% off first 3 months if converted before expiry.**

The two researchers conflict here. Pricing says no-card ("a brand-new entrant has no trust to spend"); GTM says card-required ("the difference is 10 customers versus 30"). **GTM wins, with one carve-out.** The no-trust argument applies to anonymous self-serve traffic. Our trials arrive from a cold conversation and a free audit already delivered — trust is spent before the trial starts, and at 60–100 total trials in 90 days the conversion delta is decisive: card-required 31.4–48.8% vs opt-in 8.9–18.2% ([adv.me](https://adv.me/articles/conversion-optimization/saas-free-trial-conversion-rate-benchmarks-2025/), ChartMogul/First Page Sage-derived — **generic B2B SaaS, no AI-visibility-specific data exists**).

The carve-out: a **permanent free Pulse grader** — 5 prompts, 1 brand, monthly, no card, ever. Lead magnet, not a tier. This is the payload of every cold email and DM.

**Annual discount: 20%.** Field is 15% (Otterly, Peec) to 17% (Scrunch, Semrush). The 3–5 point premium is deliberate: month-3 churn is the biggest risk for an unproven entrant, and annual prepay converts churn risk into cash. Count annual as MRR/12.

---

## 4. The $2,000 MRR math

| Scenario | Mix (Track/Signal/Agency) | ARPU | Customers | MRR | Trial→paid | Trials needed | Top-of-funnel needed |
|---|---|---|---|---|---|---|---|
| **Pessimistic** — agencies don't bite, individual SEOs do | 70 / 25 / 5 | $81 | **25** | $2,038 | 25% | 100 | ~11,000 contacts + 1,300 LI invites |
| **Base** | 50 / 30 / 20 | $123 | **17** | $2,091 | 25% | 68 | ~7,000 contacts + 1,300 LI invites |
| **Optimistic** — agency-led | 40 / 35 / 25 | $140 | **15** | $2,100 | 30% | 50 | ~5,000 contacts + 1,300 LI invites |

**Basis for each number:**

- **25% trial→paid.** Card-required benchmark is 31.4–48.8%; I'm using the bottom of the range minus ~6 points for zero brand trust and a category with a live credibility problem. Assumption, deliberately conservative. Recurly 2025 data shows trial conversion falling 46%→33% YoY (**UNVERIFIED**) — another reason not to use the middle of any range.
- **Top-of-funnel: 6–8 trials per 1,000 well-targeted cold contacts.** Derived from Apollo's 3.43% SaaS average reply rate, ~half positive (vendor claims of 3–9% positive are not credible and are inconsistent with the same sources' total-reply figures), and an assumed 40% positive-reply→trial rate because the offer is a free deliverable, not a demo request.
- **LinkedIn contributes ~15 trials over 90 days**, hard-capped: 100 invites/week × 13 weeks = 1,300 → 30% acceptance → ~390 connections → 12–20% conversation rate → ~55 conversations. Belkins puts SaaS/tech at the **lowest reply rate of any vertical, 4.77%** — this channel cannot carry the number alone.
- **Communities contribute ~10 trials.** 20–60 warm conversations over 90 days at high conversion, low volume.

**Base case: 17 customers, 68 trials, ~7,000 cold contacts.** That is the plan of record. The pessimistic case (25 customers) is still achievable but consumes the entire outbound capacity of one person with no slack.

---

## 5. 90-day GTM plan

Zero ad spend. Channels excluded on arithmetic: **SEO** (4–9 months to first revenue on a new domain — misses the deadline entirely), **partner programs** (6–12 months to meaningful revenue), **AppSumo** (converts a $129/mo product into a one-time $59 payment, anchors price permanently, and the application queue alone exceeds 90 days).

**Weeks 1–2 — Infrastructure and the free audit**
| Action | Channel | Target metric |
|---|---|---|
| Buy 4 sending domains, create 12 mailboxes, **warm in two staggered cohorts two weeks apart**; keep the primary domain out of the pool | Email infra | 12 mailboxes warming, SPF+DKIM+DMARC+PTR verified |
| Build the free Pulse grader — 5 prompts, 1 brand, one-page white-label PDF. Hard cap: no history, no scheduling | Product | Shipped by day 12 |
| Build the agency target list: 3,000 agencies with a published AI-visibility/GEO service page (that page is the trigger signal) | Data | 3,000 rows, <2% bounce on verification |
| Join 4 agency communities (Online Geniuses, Bureau of Digital, Grow Your Agency, Creative Agency Collective). **Answer questions only. Do not mention the product.** | Community | 20 substantive replies, zero pitches |
| Publish 6 comparison pages (`Otterly alternative`, `Peec AI vs`, `Semrush AI Visibility alternative`) — 8 hours total, no more | SEO | 6 pages live. Expected 90-day revenue: zero. They exist to give outbound something to link to. |

**Weeks 3–4 — LinkedIn opens; it is the only revenue source in month one**
| Action | Channel | Target metric |
|---|---|---|
| 100 connection requests/week to agency founders, each preceded by a profile view and a manual audit of one of their listed clients | LinkedIn | 100/wk sent, ≥30% acceptance |
| Ship the drift index publicly: fixed prompt set, all engines, daily, free — "ChatGPT's citation set shifted 31% on July 14" | Owned/credibility | Published, posted weekly into communities |
| Deliver free audits by hand to anyone who says yes | Manual | 15 audits delivered, 5 trials started |
| **First revenue lands here.** | — | 2–3 paying customers by day 30 |

**Weeks 5–8 — Cold email at volume**
| Action | Channel | Target metric |
|---|---|---|
| Cold email live at 200/day, ramping to 360/day; 3-touch sequence, free-audit offer as the payload | Email | 3,500 contacts touched, ≥3% reply, **spam rate <0.1%** |
| Continue LinkedIn at cap; layer email onto accepted connections | LinkedIn | Cumulative 45 conversations |
| Weekly drift-index post + one teardown of a real brand's AI visibility in each community | Community | 4–8 inbound conversations |
| Sales calls: 20-minute audit walkthrough, card-gated trial at the end | Direct | 30 trials started, 8 conversions |
| **Cumulative target** | — | **9–11 customers, ~$1,000 MRR by day 60** |

**Weeks 9–12 — Volume, follow-up, and one spike**
| Action | Channel | Target metric |
|---|---|---|
| Email at full 360/day; second cohort of domains carries load | Email | 3,500 more contacts, cumulative 7,000 |
| Product Hunt launch, week 10 | PH | Realistic: ~800 visitors, 10–20 signups, **1–3 customers**. Do it for the backlink and the badge, not the customers. Budget 4 days, not 4 weeks. |
| Push annual prepay hard on every trial-to-paid conversion (20% off) | Direct | ≥30% of new customers on annual |
| Win-back sequence to every non-converting trial | Email | 5 re-trials |
| **Cumulative target** | — | **17–21 customers, $2,000+ MRR by day 90** |

---

## 6. Cold outreach assets

### Cold email (108 words)

**Subject:** your AI visibility page — I ran 4 of your clients

> You added AI Search Visibility to your services page last month. I ran the four clients listed on it through ChatGPT, Google AI Mode and Perplexity — two are cited, two aren't, and one is cited alongside a competitor's comparison page.
>
> Full 4-client PDF, white-labelled with your logo, no charge: [link]. Took me 20 minutes; you can send it to a client today.
>
> If it's useful, Cited does the same weekly for 10 clients at $299/mo, and reads your clients' server logs so you can show GPTBot and ClaudeBot hits plus AI-sourced conversions — most AI traffic GA4 files as Direct.
>
> — Ado

*Trigger: a newly published GEO/AEO service page. Observable, dated, and it proves they have client demand and no tooling. The gift is the deliverable, not a demo request.*

### LinkedIn DM (46 words)

> Saw you added AI visibility to your services page. I ran three of your listed clients through ChatGPT and AI Mode this morning — one is invisible for its main category prompt, and a competitor owns it.
>
> Happy to send the white-label PDF. Free, no pitch. Want it?

---

## 7. Churn risks and the feature that prevents each

**1. Bundling — the suite they already pay for ships "good enough" AI tracking.**
The highest-probability churn cause in this segment. AgencyAnalytics, Semrush, Ahrefs and SE Ranking have all attached AI tracking to products agencies already buy. At ~70% as good, the standalone line item dies at renewal.
*The feature that prevents it:* **server-side attribution.** The suites sample APIs from the outside; they have no access to the client's logs or edge. Crawler-hit data and no-referrer session reconstruction cannot be replicated by a tool that never touches the origin. This is also why the feature must be on Signal ($129), not gated to Agency — it has to be in the hands of every customer at renewal.

**2. "The number moved and I can't explain it to my client."**
One unexplained trendline swing in a client QBR and the tool becomes "the thing that lies." Canonry documents provider updates producing unexplained trend movements; SparkToro's <1-in-100 consistency finding means this *will* happen, repeatedly.
*The feature that prevents it:* **drift annotation as a default, not a setting.** Every chart is annotated with model release events from the free public index, every metric ships with a run count and confidence interval, all reporting defaults to rolling windows, and the client PDF includes a plain-English "what changed and why" line. We are the only vendor whose incentives permit this.

**3. Flat dashboard, no action — churn at day 90.**
The most-repeated complaint in the entire category: it tells you you're invisible, not what to change. Agencies churn faster here because their margin collapses if delivery isn't automated.
*The feature that prevents it:* **the cited-source gap worklist.** For every prompt where a competitor is cited, we identify the third-party page the model actually cited, diff it against the client's equivalent page (heading coverage, entity coverage, schema, freshness, direct-answer formatting), and export a ranked page-level task list as CSV or straight into the agency's ticketing. Output is a worklist an agency can bill against, not a dashboard.

**Secondary, and specific to agencies: inherited churn.** When their end client leaves, the seat dies. Mitigation is pooled prompts and pooled workspaces rather than per-client SKUs, so an agency losing one client of ten reallocates capacity instead of downgrading.

---

## 8. Honest risks

**Onboarding friction could kill the entire differentiator.** Server-log attribution requires either a JS tag, a CDN worker, or log access. Agencies frequently do not control their clients' infrastructure — the client's dev team does, and that's a 3-week ticket. If the median agency can't get the tag installed on more than half their clients, our differentiator degrades to a feature most customers never turn on, and we're the 41st prompt tracker. **Mitigation and honest ceiling:** ship a JS tag first (covers no-referrer sessions but *not* crawler hits, which never execute JS), Cloudflare/Vercel worker second, raw log upload third. Crawler-hit data — the strongest half — will only ever reach the subset with edge or log access. Assumption: 40–60% of agency clients get full instrumentation. Unvalidated, and it is the single biggest execution risk in this plan.

**Platform risk is real and asymmetric.** Prompt tracking depends on scraping Google AI Overviews and AI Mode, which have no API and whose terms prohibit it. A single anti-bot change from Google breaks the table-stakes half of the product overnight, and the fix is a scraping arms race that a solo operator loses to a $155M war chest. Conversely, if OpenAI or Google ships a Search Console equivalent, the sampling half of the category is instantly obsolete — that *helps* our attribution positioning and destroys the incumbents', but the research also gives structural reasons it won't happen soon (no fixed index, privacy exposure, OpenAI's own ad incentive).

**Consolidation is already underway and we're late.** Adobe closed $1.9B for Semrush in April 2026; Sitecore bought Scrunch for ~$225M in June. Peec crossed $10M ARR 16 months after launch. The window where an independent tool is a sensible purchase is narrowing toward "bundled into the DXP or the SEO suite you already own."

**The vanity-metric thesis may win, and it would take the category with it.** Seer Interactive and Omniscient Digital both argue visibility scores are directional, not KPIs. If budget holders conclude the whole measurement layer is proxy noise, the category contracts to enterprise brand-safety and nothing else survives at $129/mo. Our attribution positioning is partial insurance — pipeline is not a vanity metric — but only partial, since attribution alone is a smaller product than it sounds.

**COGS is unvalidated and could invert the model.** The $0.005/prompt-run assumption is an estimate, not research. At $0.015, Signal is 25% gross margin and Agency is near breakeven. Validate in week 1 with real API and scraping spend before publishing prices.

**The 90-day plan has no slack.** Expected range is 17–25 customers against a target of 17–25. Two specific failure modes: deliverability collapse in week 5–6 (all domains warmed together fail together — hence the staggered cohorts), and getting pattern-matched as a vendor in an agency community in week one, which is unrecoverable because these are small rooms with long memories.

**Retention, not acquisition, decides month 6.** Sub-$100 ARPA products show top-quartile retention around 64.7% and SMB churn runs ~8.2× enterprise (**both UNVERIFIED**, ChartMogul-derived via secondary sources). At 20 customers and 4%/month logo churn, hitting the number on day 90 and stalling on acquisition puts you at 17 by day 180. Agency customers materially improve this — which is the last and best argument for the beachhead choice.

**One thing the research could not tell us at all: what actual users say.** Reddit and LinkedIn were inaccessible to every researcher; there are zero verified first-hand negative reviews of any competitor in this pack. Every stated weakness of Profound, Peec, Otterly and Scrunch is inference from structure and repeated secondhand mention. Before committing to the drift-referee positioning, spend one week on authenticated Reddit and 10 recorded agency calls. If agencies don't actually feel the drift pain — if they just want a PDF with their logo on it — the positioning is wrong and the cheaper-white-label play is the real business.