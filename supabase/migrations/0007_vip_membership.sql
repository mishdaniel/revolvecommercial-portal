-- ============================================================================
-- VIP membership, monthly publishing & AI property reports (call 2026-06-29).
--
-- Adds the member-facing tier on top of the internal admin tool:
--   • Two new roles — free_vip / elite_vip — alongside admin/management/staff.
--   • `vip_publications` — which approved properties are published for which
--     month (the "only 10–20 are visible each month" list). This decouples the
--     curated `properties` pool (Admin → Approved) from what members see (VIP),
--     and keeps full month-by-month history.
--   • `property_reports` — the Claude-generated Due Diligence report + Executive
--     Summary for a property (the "numbers" third part comes from the existing
--     financial engine at render time, so it isn't stored here).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Roles: add the two member tiers to the user_profiles check constraint.
-- ----------------------------------------------------------------------------
alter table user_profiles drop constraint if exists user_profiles_role_check;
alter table user_profiles add constraint user_profiles_role_check
  check (role in ('admin', 'management', 'staff', 'free_vip', 'elite_vip'));

-- Helper predicates for RLS (mirror is_manager()).
create or replace function is_vip()
returns boolean language sql stable as $$
  select current_app_role() in ('free_vip', 'elite_vip')
$$;

create or replace function is_elite()
returns boolean language sql stable as $$
  select current_app_role() = 'elite_vip'
$$;

-- ----------------------------------------------------------------------------
-- Monthly VIP publications — the per-month curated list shown to members.
-- A property can be published in several months (re-featured); unique per month.
-- ----------------------------------------------------------------------------
create table if not exists vip_publications (
  id           uuid primary key default gen_random_uuid(),
  month        text not null,                       -- 'YYYY-MM'
  property_id  uuid not null references properties on delete cascade,
  position     int,                                 -- display order within the month
  published_by uuid references user_profiles,
  published_at timestamptz not null default now(),
  unique (month, property_id)
);

create index if not exists vip_pub_month_idx on vip_publications (month);

-- ----------------------------------------------------------------------------
-- AI property reports — Due Diligence + Executive Summary (Claude-generated).
-- The "numbers" report is derived live from financial_inputs at render time.
-- One report per property (regenerate overwrites via upsert on property_id).
-- ----------------------------------------------------------------------------
create table if not exists property_reports (
  id                uuid primary key default gen_random_uuid(),
  property_id       uuid not null references properties on delete cascade unique,
  status            text not null default 'pending'
                      check (status in ('pending', 'generating', 'complete', 'failed')),
  composite_score   numeric,                         -- the DD report's headline score (e.g. 82)
  due_diligence     text,                            -- markdown
  executive_summary text,                            -- markdown
  numbers           jsonb,                           -- snapshot of calc + paydown at generation time
  model             text,
  error             text,
  requested_by      uuid references user_profiles,
  requested_at      timestamptz not null default now(),
  generated_at      timestamptz
);

create index if not exists property_reports_status_idx on property_reports (status);

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table vip_publications enable row level security;
alter table property_reports enable row level security;

-- Publications: managers manage; any authenticated user (incl. members & staff)
-- may read which properties are published. The month filtering and the
-- free-vs-elite field visibility are enforced in the repository layer.
create policy vip_pub_manage on vip_publications
  for all using (is_manager()) with check (is_manager());
create policy vip_pub_read on vip_publications
  for select using (auth.uid() is not null);

-- Properties: VIP members may read rows that have been published at least once
-- (defense in depth — the unpublished approval pool stays admin-only).
create policy prop_vip_read on properties
  for select using (
    is_vip() and exists (
      select 1 from vip_publications vp where vp.property_id = properties.id
    )
  );

-- Financial inputs: Elite members may read inputs for published properties
-- (needed for the live Numbers report).
create policy fin_vip_read on financial_inputs
  for select using (
    is_elite() and exists (
      select 1 from vip_publications vp where vp.property_id = financial_inputs.property_id
    )
  );

-- Reports: managers manage; Elite members read reports for published properties.
create policy report_manage on property_reports
  for all using (is_manager()) with check (is_manager());
create policy report_elite_read on property_reports
  for select using (
    is_elite() and exists (
      select 1 from vip_publications vp where vp.property_id = property_reports.property_id
    )
  );
