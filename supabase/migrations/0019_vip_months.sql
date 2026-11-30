-- ============================================================================
-- 0019_vip_months.sql — month-tagged listings/properties + a month registry.
--
-- Each month is its own curated sheet (and its own "Pick of the Month" PDF).
-- To filter the Approve queue and VIP Picks by month, every imported listing
-- and promoted property carries the month it came from, and `vip_months` maps
-- each month to its full sheet URL and its public PDF (what Free VIP shows).
--
-- Run in the Supabase SQL editor — DDL can't go through the REST API.
-- ============================================================================

alter table incoming_listings add column if not exists listing_month text; -- 'YYYY-MM'
alter table properties        add column if not exists source_month text;  -- 'YYYY-MM'

create index if not exists incoming_listings_month_idx on incoming_listings (listing_month);
create index if not exists properties_source_month_idx on properties (source_month);

create table if not exists vip_months (
  month      text primary key,                 -- 'YYYY-MM'
  label      text,                              -- 'September 2026'
  sheet_url  text,                              -- full property sheet (Google Drive)
  pdf_url    text,                              -- Pick-of-the-Month PDF (Free VIP)
  created_at timestamptz not null default now()
);

alter table vip_months enable row level security;
-- Any signed-in user may read (members need the month label + PDF url);
-- only managers write.
drop policy if exists vm_read on vip_months;
create policy vm_read on vip_months for select using (auth.uid() is not null);
drop policy if exists vm_manage on vip_months;
create policy vm_manage on vip_months for all using (is_manager()) with check (is_manager());

-- ---------------------------------------------------------------------------
-- Backfill the one month currently loaded (September 2026) and register it.
-- ---------------------------------------------------------------------------
update incoming_listings set listing_month = '2026-09' where listing_month is null;
update properties        set source_month  = '2026-09' where source_month  is null;

insert into vip_months (month, label, sheet_url, pdf_url) values (
  '2026-09',
  'September 2026',
  'https://docs.google.com/spreadsheets/d/1DnRGvLffQzR2CoPPUKAo8gycWHCRGCBB/edit',
  'https://d11n7da8rpqbjy.cloudfront.net/revolvecommercia/30754804_1791955733463September_2026.pdf'
)
on conflict (month) do update
  set label = excluded.label,
      sheet_url = excluded.sheet_url,
      pdf_url = excluded.pdf_url;
