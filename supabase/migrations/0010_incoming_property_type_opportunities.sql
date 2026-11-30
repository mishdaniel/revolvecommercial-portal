-- 0010: dedicated Property Type + Opportunities columns on incoming_listings.
--
-- Previously these were stored in `asset_class` (Property Type) and `description`
-- (Opportunities). This adds explicitly-named columns and backfills them from
-- those fields so the sample-populated values carry over. The importer and app
-- now read/write `property_type` / `opportunities` directly.
--
-- Run this in the Supabase SQL editor (no DDL access from tooling), then redeploy
-- the app + Trigger sync.

alter table incoming_listings
  add column if not exists property_type text,
  add column if not exists opportunities text;

-- Backfill from the columns that currently hold this data (incl. the values
-- populated from the "Picks of the Month" sheet).
update incoming_listings
  set property_type = asset_class
  where property_type is null and asset_class is not null;

update incoming_listings
  set opportunities = description
  where opportunities is null and description is not null;
