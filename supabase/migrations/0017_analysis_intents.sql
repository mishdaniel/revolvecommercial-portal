-- ===========================================================================
-- 0017 — Analysis intents
--
-- Kartra checkout URLs are static: they carry no property id and no portal
-- user id. So when a payment lands we know an email paid, but not WHICH
-- property they chose — the gap Mish named on the call ("that link is
-- missing").
--
-- Fix: record the selection here the moment they click through to Kartra, then
-- match it when the Kartra webhook arrives. Stripe doesn't need this (its
-- session metadata carries both ids), so intents are only consumed by the
-- Kartra path.
-- ===========================================================================

create table if not exists analysis_intents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references user_profiles on delete cascade,
  property_id  uuid not null references properties on delete cascade,
  -- What they set out to buy. The upsell can still change this after the fact:
  -- they may click through for a single and then take the "2 more" offer.
  kind         text not null default 'single' check (kind in ('single', 'pack')),
  email        text,
  created_at   timestamptz not null default now(),
  -- Set when a payment has been matched to this selection.
  consumed_at  timestamptz
);

create index if not exists analysis_intents_email_idx
  on analysis_intents (lower(email), created_at desc)
  where consumed_at is null;

create index if not exists analysis_intents_user_idx
  on analysis_intents (user_id, created_at desc);

alter table analysis_intents enable row level security;

-- Members may read their own; writes are service-role only (the intent route
-- and the webhook), so nobody can fabricate a selection they didn't pay for.
drop policy if exists ai_own_read on analysis_intents;
create policy ai_own_read on analysis_intents
  for select using (user_id = auth.uid() or is_manager());
