-- Raw status as imported from the master spreadsheet (VIP / ASKING / AUCTION /
-- SOLD / UNDER OFFER / …). Kept separate from the constrained `status` column
-- (pending/approved/rejected) which still drives the Approve workflow. The full
-- status workflow will be designed separately (ReadmeV2).
alter table incoming_listings
  add column if not exists source_status text;

create index if not exists incoming_listings_source_status_idx
  on incoming_listings (source_status);
