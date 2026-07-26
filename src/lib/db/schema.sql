-- Cited — Postgres schema.
--
-- Applied by `npm run migrate` (src/lib/db/migrate.ts). Every statement is
-- idempotent so re-running against an existing database is safe.
--
-- Money and identity live in `organizations`; everything a customer measures
-- hangs off `workspaces`. An agency on the Agency plan has one organization
-- and up to ten workspaces, which is why plan limits are enforced at the org
-- level and never at the workspace level.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  password_hash text NOT NULL,
  name          text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Case-insensitive uniqueness: nobody should be able to register Ado@x.com
-- when ado@x.com already exists.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id         text PRIMARY KEY,             -- sha256 of the cookie value
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);

-- ---------------------------------------------------------------------------
-- Billing
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS organizations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                   text NOT NULL,
  owner_user_id          uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  plan                   text NOT NULL DEFAULT 'trial',
  -- Mirrors Stripe. Stripe stays the source of truth; this is a local cache so
  -- a page render never has to make a network call to know what to gate.
  stripe_customer_id     text,
  stripe_subscription_id text,
  subscription_status    text NOT NULL DEFAULT 'trialing',
  trial_ends_at          timestamptz,
  current_period_end     timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organizations_plan_check
    CHECK (plan IN ('trial', 'starter', 'growth', 'agency'))
);

CREATE UNIQUE INDEX IF NOT EXISTS organizations_stripe_customer_key
  ON organizations (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS organizations_stripe_subscription_key
  ON organizations (stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS memberships (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            text NOT NULL DEFAULT 'member',
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id),
  CONSTRAINT memberships_role_check CHECK (role IN ('owner', 'admin', 'member', 'client'))
);

CREATE INDEX IF NOT EXISTS memberships_user_id_idx ON memberships (user_id);

-- Every Stripe webhook we have already applied. The webhook handler inserts
-- here first and bails on conflict, which makes redelivery a no-op.
CREATE TABLE IF NOT EXISTS processed_stripe_events (
  id           text PRIMARY KEY,
  type         text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- What customers measure
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS workspaces (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            text NOT NULL,
  brand           text NOT NULL,
  domain          text NOT NULL,
  category        text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspaces_organization_id_idx ON workspaces (organization_id);

CREATE TABLE IF NOT EXISTS competitors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name         text NOT NULL,
  domain       text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS competitors_workspace_id_idx ON competitors (workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS competitors_workspace_name_key
  ON competitors (workspace_id, lower(name));

CREATE TABLE IF NOT EXISTS prompts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  text         text NOT NULL,
  intent       text NOT NULL DEFAULT 'discovery',
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prompts_intent_check
    CHECK (intent IN ('discovery', 'comparison', 'evaluation', 'brand'))
);

CREATE INDEX IF NOT EXISTS prompts_workspace_id_idx ON prompts (workspace_id);

-- ---------------------------------------------------------------------------
-- Measurements
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS scans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  scan_date    date NOT NULL,
  -- 'live' means an assistant was actually queried. 'modelled' means it was
  -- simulated. This column is why the UI can never blur the two, and it is
  -- never allowed to be null.
  source       text NOT NULL,
  status       text NOT NULL DEFAULT 'running',
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  error        text,
  CONSTRAINT scans_source_check CHECK (source IN ('live', 'modelled')),
  CONSTRAINT scans_status_check CHECK (status IN ('running', 'complete', 'failed'))
);

-- One scan per workspace per day per source.
CREATE UNIQUE INDEX IF NOT EXISTS scans_workspace_date_source_key
  ON scans (workspace_id, scan_date, source);
CREATE INDEX IF NOT EXISTS scans_workspace_date_idx ON scans (workspace_id, scan_date DESC);

CREATE TABLE IF NOT EXISTS answers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id      uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  prompt_id    uuid NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
  assistant    text NOT NULL,
  -- null = the brand did not appear at all. Distinct from rank 0, which would
  -- be meaningless; the scoring code depends on this being nullable.
  rank         integer,
  sentiment    text NOT NULL DEFAULT 'neutral',
  cited        boolean NOT NULL DEFAULT false,
  named_brands jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources      jsonb NOT NULL DEFAULT '[]'::jsonb,
  excerpt      text NOT NULL DEFAULT '',
  latency_ms   integer,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT answers_sentiment_check
    CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  CONSTRAINT answers_rank_check CHECK (rank IS NULL OR rank >= 1)
);

CREATE INDEX IF NOT EXISTS answers_scan_id_idx ON answers (scan_id);
CREATE UNIQUE INDEX IF NOT EXISTS answers_scan_prompt_assistant_key
  ON answers (scan_id, prompt_id, assistant);

-- ---------------------------------------------------------------------------
-- Programmatic access
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS api_keys (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            text NOT NULL DEFAULT 'default',
  -- Only ever the hash. The plaintext is shown once, at creation, and is not
  -- recoverable afterwards.
  key_hash        text NOT NULL,
  prefix          text NOT NULL,
  last_used_at    timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS api_keys_key_hash_key ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS api_keys_organization_id_idx ON api_keys (organization_id);

-- Fixed-window rate limiting. Cheap, and correct enough at our volumes; swap
-- for Redis when a single Postgres round trip per request stops being free.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       text NOT NULL,
  window_start timestamptz NOT NULL,
  count        integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

CREATE INDEX IF NOT EXISTS rate_limits_window_start_idx ON rate_limits (window_start);
