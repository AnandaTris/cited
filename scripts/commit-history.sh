#!/usr/bin/env bash
#
# One-time script: replays the build as a granular conventional-commit history.
#
#   bash scripts/commit-history.sh
#
# Written because `git commit` is blocked for the agent by a permission rule.
# Each commit is one file (or one tightly-coupled set) with a single-line
# message. Paths that do not exist or have no changes are skipped, so this is
# safe to re-run and safe to run before every phase has landed.
#
# Delete this file once your history looks right.

set -u

commit() {
  local msg="$1"; shift
  local found=0
  for path in "$@"; do
    [ -e "$path" ] && { git add -- "$path" 2>/dev/null && found=1; }
  done
  [ "$found" -eq 0 ] && return 0
  git diff --cached --quiet && return 0
  git commit -q -m "$msg" && echo "  ✓ $msg"
}

echo "Building commit history on $(git branch --show-current)…"

# ── tooling ────────────────────────────────────────────────────────────────
commit "chore: add postgres, stripe, anthropic sdk and vitest dependencies" \
  package.json package-lock.json
commit "chore: configure vitest with the app's path aliases" vitest.config.ts

# ── domain core ────────────────────────────────────────────────────────────
commit "feat(types): define assistants, weights and prompt intents" src/lib/types.ts
commit "feat(pricing): add the researched three-tier plan ladder" src/lib/plans.ts
commit "feat(scoring): compute the visibility score from a published formula" src/lib/scoring.ts
commit "feat(coverage): report which assistants a score was actually measured on" src/lib/coverage.ts
commit "feat(engine): add a deterministic modelled scan and honest mode detection" src/lib/engine.ts
commit "feat(workspace): add the modelled demo workspace bundle" src/lib/workspace.ts
commit "feat(format): add presentation helpers for scores, deltas and dates" src/lib/format.ts

# ── persistence ────────────────────────────────────────────────────────────
commit "feat(db): add an idempotent postgres schema" src/lib/db/schema.sql
commit "feat(db): add a lazy postgres client that falls back to demo mode" src/lib/db/client.ts
commit "feat(db): add a migration runner" src/lib/db/migrate.ts
commit "feat(db): map database rows to domain types" src/lib/db/rows.ts
commit "feat(db): add typed repositories for every table" src/lib/db/repositories
commit "feat(data): dispatch between the demo bundle and postgres" src/lib/data.ts

# ── auth ───────────────────────────────────────────────────────────────────
commit "feat(auth): hash passwords with scrypt and a per-password salt" src/lib/auth/password.ts
commit "feat(auth): store only session token hashes, never the token" src/lib/auth/session.ts
commit "feat(auth): resolve the current user from the session cookie" src/lib/auth/current-user.ts
commit "feat(auth): create user, organization and membership in one transaction" src/lib/auth/signup.ts

# ── billing ────────────────────────────────────────────────────────────────
commit "feat(billing): add the stripe client and price-to-plan mapping" src/lib/billing/stripe.ts
commit "feat(billing): enforce plan limits server-side against live counts" src/lib/billing/limits.ts
commit "feat(billing): handle subscription lifecycle events" \
  src/lib/billing/events.ts src/lib/billing/index.ts

# ── scanning ───────────────────────────────────────────────────────────────
commit "feat(scan): add the claude provider and report unreachable surfaces" src/lib/scan/provider.ts
commit "feat(scan): extract rank, sentiment and citations from an answer" src/lib/scan/extract.ts
commit "feat(scan): run scans with bounded concurrency and per-call recovery" src/lib/scan/runner.ts
commit "feat(scan): grade a domain from five derived prompts" src/lib/scan/public-grader.ts

# ── api ────────────────────────────────────────────────────────────────────
commit "feat(api): authenticate requests with per-organization hashed keys" src/lib/api-auth.ts
commit "feat(api): add postgres-backed fixed-window rate limiting" src/lib/rate-limit.ts
commit "feat(api): expose visibility and workspaces over a bearer-token api" src/app/api/v1
commit "feat(api): report database, billing and scanner readiness" src/app/api/health
commit "feat(api): trigger scans from cron behind a shared secret" src/app/api/cron
commit "feat(api): add stripe checkout, portal and webhook routes" src/app/api/stripe
commit "feat(api): grade a domain publicly with no account" src/app/api/scan

# ── ui ─────────────────────────────────────────────────────────────────────
commit "feat(ui): add the design tokens and motion primitives" src/app/globals.css
commit "feat(ui): load the display and mono typefaces" src/app/layout.tsx
commit "feat(ui): add shared interface primitives" src/components/ui
commit "feat(ui): add the panel shell used by every dashboard section" src/components/Panel.tsx
commit "feat(ui): draw the trend chart as dependency-free interactive svg" src/components/TrendChart.tsx
commit "feat(ui): animate simulated assistant answers in the hero" src/components/AnswerTicker.tsx
commit "feat(ui): add landing page sections" src/components/landing

# ── pages ──────────────────────────────────────────────────────────────────
commit "feat(web): add the landing page" src/app/page.tsx
commit "feat(web): add the public modelled demo dashboard" src/app/dashboard
commit "feat(web): add the free public grader" src/app/scan
commit "feat(web): add login and signup" "src/app/(auth)"
commit "feat(web): add signup, login and workspace server actions" src/app/actions
commit "feat(web): protect app routes with the proxy" src/proxy.ts
commit "feat(web): add the signed-in application" src/app/app

# ── tests ──────────────────────────────────────────────────────────────────
commit "test: cover scoring, coverage, engine, plans, auth, extraction and limits" tests

# ── docs ───────────────────────────────────────────────────────────────────
commit "docs: add the operator setup walkthrough" SETUP.md
commit "docs: add environment variable template and cron schedule" .env.example vercel.json
commit "docs: add the go-to-market plan and pricing research" BUSINESS.md
commit "docs: add the researched design system" DESIGN.md
commit "docs: add the build log and decision record" PROGRESS.md
commit "docs: add the roadmap ordered by what blocks revenue" ROADMAP.md
commit "docs: document the two modes, the score formula and the file map" README.md

# ── anything left ──────────────────────────────────────────────────────────
if [ -n "$(git status --porcelain)" ]; then
  echo ""
  echo "Uncommitted leftovers:"
  git status --short
  echo ""
  echo "Commit these yourself — they were not in the planned sequence."
fi

echo ""
echo "Done. $(git rev-list --count HEAD) commits on $(git branch --show-current)."
