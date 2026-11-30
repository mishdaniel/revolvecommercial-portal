-- 0012: add a computed `cashflow` column to incoming_listings.
--
-- Cashflow is the indicative annual pre-tax figure shown on the member VIP list
-- and Mish's "Picks of the Month" sheet: net income minus interest-only debt
-- cost at 65% LVR / 6.6%. The importer recomputes + stores it on every sync;
-- this migration adds the column and backfills existing rows so they're populated
-- immediately (not just after the next sync).
--
-- Run in the Supabase SQL editor.

alter table incoming_listings
  add column if not exists cashflow numeric;

update incoming_listings
  set cashflow = round(coalesce(net_income, 0) - coalesce(price, 0) * 0.65 * 0.066)
  where price is not null;
