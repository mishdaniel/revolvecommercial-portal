-- ===========================================================================
-- 0016 — Stripe billing + paid property analysis
--
-- Two things arrive together here because they share a checkout:
--   1. Elite VIP subscriptions move from Kartra to Stripe.
--   2. Property Analysis becomes a paid product (single, or the 2-more pack).
--
-- Pricing comes from Mish's own sales pages:
--   /page/property-analysis        $295 + GST  = $324.50  → 1 analysis
--   /page/property-analysis-3pack  $400 + GST  = $440.00  → 2 MORE analyses
--   so three properties = $764.50 in total, not $440.
-- ===========================================================================

-- --- Billing identity on the member profile --------------------------------
alter table user_profiles add column if not exists stripe_customer_id     text;
alter table user_profiles add column if not exists stripe_subscription_id text;
-- 'kartra' | 'stripe'. Set while both billers run in parallel so the nightly
-- expire_memberships sweep never applies Stripe assumptions to a Kartra row.
alter table user_profiles add column if not exists billing_source         text;

create unique index if not exists user_profiles_stripe_customer_idx
  on user_profiles (stripe_customer_id)
  where stripe_customer_id is not null;

-- --- Webhook idempotency ----------------------------------------------------
-- Stripe retries and redelivers; every handled event id is recorded so a
-- repeat is a no-op rather than a second upgrade or a second free analysis.
create table if not exists stripe_events (
  id          text primary key,
  type        text not null,
  received_at timestamptz not null default now()
);

-- --- What a member has paid for --------------------------------------------
-- One row per purchase. `credits_total` is what they bought, `credits_used`
-- what they have spent. The pack grants 2; the single grants 1.
create table if not exists analysis_purchases (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references user_profiles on delete cascade,
  stripe_session_id   text unique,
  stripe_payment_ref  text,
  kind                text not null check (kind in ('single', 'pack')),
  amount_cents        integer,
  currency            text not null default 'aud',
  credits_total       integer not null check (credits_total > 0),
  credits_used        integer not null default 0 check (credits_used >= 0),
  -- Mish's 3-pack page: "within the next 30 days, you need to give us the two
  -- more properties". Null means the credits never lapse.
  credits_expire_at   timestamptz,
  created_at          timestamptz not null default now(),
  constraint analysis_credits_not_overspent check (credits_used <= credits_total)
);

create index if not exists analysis_purchases_user_idx on analysis_purchases (user_id);

-- --- Which properties they may read ----------------------------------------
-- Access is per member, per property. The report itself stays one-per-property
-- (property_reports), so a second buyer of the same property gets it instantly
-- — they still pay full price (Mish's call), we just don't research it twice.
create table if not exists analysis_entitlements (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references user_profiles on delete cascade,
  property_id  uuid not null references properties on delete cascade,
  purchase_id  uuid references analysis_purchases on delete set null,
  created_at   timestamptz not null default now(),
  unique (user_id, property_id)
);

create index if not exists analysis_entitlements_user_idx on analysis_entitlements (user_id);

-- --- RLS --------------------------------------------------------------------
alter table analysis_purchases     enable row level security;
alter table analysis_entitlements  enable row level security;
alter table stripe_events          enable row level security;

-- Members read their own purchases and entitlements. Nothing is writable from
-- a member session: every write goes through the service-role client in the
-- Stripe webhook, so a member can never grant themselves an analysis.
drop policy if exists ap_own_read on analysis_purchases;
create policy ap_own_read on analysis_purchases
  for select using (user_id = auth.uid() or is_manager());

drop policy if exists ae_own_read on analysis_entitlements;
create policy ae_own_read on analysis_entitlements
  for select using (user_id = auth.uid() or is_manager());

-- stripe_events is service-role only; no policy grants anyone else access.
drop policy if exists se_manage on stripe_events;
create policy se_manage on stripe_events
  for all using (is_manager()) with check (is_manager());
