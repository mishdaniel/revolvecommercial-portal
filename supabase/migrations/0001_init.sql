-- ============================================================================
-- Revolve Commercial Platform — initial schema
-- Mirrors section 5.3 of the dev brief. All tables under Row Level Security.
-- Roles: admin / management (full access), staff (read-only on properties).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Users (extends Supabase auth.users)
-- ----------------------------------------------------------------------------
create table if not exists user_profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text,
  role         text not null default 'staff' check (role in ('admin', 'management', 'staff')),
  created_at   timestamptz not null default now()
);

-- Helper: current user's role (security definer so RLS policies can call it
-- without recursive policy evaluation on user_profiles).
create or replace function current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from user_profiles where id = auth.uid()
$$;

create or replace function is_manager()
returns boolean
language sql
stable
as $$
  select current_app_role() in ('admin', 'management')
$$;

-- ----------------------------------------------------------------------------
-- Saved search criteria for the scraper
-- ----------------------------------------------------------------------------
create table if not exists search_profiles (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid references user_profiles,
  name          text not null,
  states        text[] not null default '{QLD,NSW}',
  asset_classes text[] not null default '{office,retail,industrial,mixed-use,medical}',
  price_min     int not null default 1000000,
  price_max     int not null default 20000000,
  yield_floor   numeric not null default 0.055,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Raw listings scraped from sources
-- ----------------------------------------------------------------------------
create table if not exists incoming_listings (
  id            uuid primary key default gen_random_uuid(),
  source        text,                       -- 'realcommercial' | 'commercialrealestate'
  source_url    text unique,
  source_ref    text,
  address       text,
  suburb        text,
  state         text,
  postcode      text,
  title         text,
  description   text,
  price         int,                        -- nullable for POA
  is_poa        boolean not null default false,
  stated_yield  numeric,
  asset_class   text,
  asset_subtypes text[],
  nla           numeric,
  land_area     numeric,
  photos        jsonb not null default '[]'::jsonb,   -- [{url, storage_path}]
  im_url        text,
  agent_name    text,
  agent_email   text,
  agent_phone   text,
  date_listed   date,
  scraped_at    timestamptz not null default now(),
  status        text not null default 'pending' check (status in ('pending','approved','rejected')),
  ai_score      numeric,
  ai_verdict    text,
  ai_reasoning  text,
  ai_scored_at  timestamptz,
  raw_payload   jsonb
);

create index if not exists incoming_listings_status_idx on incoming_listings (status);
create index if not exists incoming_listings_scored_idx  on incoming_listings (ai_scored_at);
create index if not exists incoming_listings_asset_idx   on incoming_listings (asset_class, state);

-- ----------------------------------------------------------------------------
-- Decisions made by users (the learning signal)
-- ----------------------------------------------------------------------------
create table if not exists decisions (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid references incoming_listings on delete cascade,
  user_id     uuid references user_profiles,
  decision    text not null check (decision in ('approved','rejected')),
  reason      text not null,
  decided_at  timestamptz not null default now()
);

create index if not exists decisions_decided_idx on decisions (decided_at desc);

-- ----------------------------------------------------------------------------
-- Properties (approved listings, the VIP pool)
-- ----------------------------------------------------------------------------
create table if not exists properties (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid references incoming_listings,
  internal_code text unique,                 -- e.g. A3109
  address       text, suburb text, state text,
  price         int, yield numeric, income numeric, nla numeric,
  asset_class   text,
  summary       text,
  im_url        text,
  -- AI rating
  ai_score      numeric,
  ai_verdict    text,
  ai_factors    jsonb,                        -- {yield, tenant, location, lease, risk}
  ai_strengths  text[],
  ai_risks      text[],
  ai_negotiation text,
  ai_questions  text[],
  -- Management confirmation
  confirmed     boolean not null default false,
  confirmed_by  uuid references user_profiles,
  confirmed_at  timestamptz,
  -- Distribution
  in_vip_list   boolean not null default true,
  vip_list_month text,                        -- '2026-04'
  created_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Financial analysis inputs (per property, editable)
-- ----------------------------------------------------------------------------
create table if not exists financial_inputs (
  id             uuid primary key default gen_random_uuid(),
  property_id    uuid references properties on delete cascade unique,
  purchase_price int,
  lvr            numeric not null default 0.65,
  interest_rate  numeric not null default 0.06,
  management_fee numeric not null default 0.05,
  gross_income   numeric,
  outgoings      numeric,
  updated_at     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Uploaded documents
-- ----------------------------------------------------------------------------
create table if not exists documents (
  id               uuid primary key default gen_random_uuid(),
  property_id      uuid references properties on delete cascade,
  type             text,                      -- 'lease','contract','inspection'
  filename         text,
  storage_path     text,
  uploaded_by      uuid references user_profiles,
  uploaded_at      timestamptz not null default now(),
  extracted_data   jsonb,
  extraction_status text not null default 'pending' check (extraction_status in ('pending','complete','failed')),
  extracted_at     timestamptz
);

-- ----------------------------------------------------------------------------
-- Area news (cached per suburb)
-- ----------------------------------------------------------------------------
create table if not exists area_news (
  id              uuid primary key default gen_random_uuid(),
  suburb          text,
  state           text,
  title           text,
  source          text,
  url             text,
  published_date  date,
  relevance_score numeric,
  fetched_at      timestamptz not null default now(),
  unique (suburb, state, url)
);

-- ----------------------------------------------------------------------------
-- The learned preference profile (versioned)
-- ----------------------------------------------------------------------------
create table if not exists preference_profile (
  id              uuid primary key default gen_random_uuid(),
  version         int not null default 1,
  approve_signals text[],
  reject_signals  text[],
  total_decisions int,
  ai_confidence   numeric,
  generated_at    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- AI confidence tracking
-- ----------------------------------------------------------------------------
create table if not exists scoring_outcomes (
  id              uuid primary key default gen_random_uuid(),
  listing_id      uuid references incoming_listings on delete cascade,
  ai_verdict      text,                       -- AI prediction at scoring time
  actual_decision text,                       -- 'approved' | 'rejected'
  agreed          boolean,
  scored_at       timestamptz,
  decided_at      timestamptz
);

-- ----------------------------------------------------------------------------
-- Audit log — every state transition records who and when (section 8)
-- ----------------------------------------------------------------------------
create table if not exists audit_log (
  id          uuid primary key default gen_random_uuid(),
  entity      text not null,                  -- 'listing' | 'property'
  entity_id   uuid not null,
  action      text not null,                  -- 'approved','rejected','confirmed','unconfirmed',...
  actor_id    uuid references user_profiles,
  detail      jsonb,
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table user_profiles      enable row level security;
alter table search_profiles    enable row level security;
alter table incoming_listings  enable row level security;
alter table decisions          enable row level security;
alter table properties         enable row level security;
alter table financial_inputs   enable row level security;
alter table documents          enable row level security;
alter table area_news          enable row level security;
alter table preference_profile enable row level security;
alter table scoring_outcomes   enable row level security;
alter table audit_log          enable row level security;

-- user_profiles: a user reads their own row; managers read all.
create policy up_self_read on user_profiles for select using (id = auth.uid() or is_manager());
create policy up_self_update on user_profiles for update using (id = auth.uid());

-- Managers: full access. Staff: read-only on properties + financial + news + listings.
create policy sp_manage on search_profiles for all using (is_manager()) with check (is_manager());

create policy il_manage on incoming_listings for all using (is_manager()) with check (is_manager());
create policy il_staff_read on incoming_listings for select using (current_app_role() = 'staff');

create policy dec_manage on decisions for all using (is_manager()) with check (is_manager());

create policy prop_manage on properties for all using (is_manager()) with check (is_manager());
create policy prop_staff_read on properties for select using (current_app_role() = 'staff');

create policy fin_manage on financial_inputs for all using (is_manager()) with check (is_manager());
create policy fin_staff_read on financial_inputs for select using (current_app_role() = 'staff');

create policy doc_manage on documents for all using (is_manager()) with check (is_manager());
create policy doc_staff_read on documents for select using (current_app_role() = 'staff');

create policy news_read on area_news for select using (auth.uid() is not null);
create policy news_manage on area_news for all using (is_manager()) with check (is_manager());

create policy pref_read on preference_profile for select using (auth.uid() is not null);
create policy pref_manage on preference_profile for all using (is_manager()) with check (is_manager());

create policy so_manage on scoring_outcomes for all using (is_manager()) with check (is_manager());

create policy audit_read on audit_log for select using (is_manager());
create policy audit_insert on audit_log for insert with check (auth.uid() is not null);

-- New auth user → create a profile row automatically (default role 'staff').
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into user_profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.email), 'staff')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
