-- Additional master-spreadsheet fields surfaced in the Approve Listings view
-- (meeting 2026-06-28). Previously the sheet's CODE was only kept as source_ref
-- and DATE / CLIENT / COMMENTS / OTHER were folded into description + raw_payload,
-- so the app couldn't display or edit them. Split them into first-class columns.
--
--   code         — the sheet CODE (e.g. A00-123), shown in the listing + drill-down
--   listing_date — the sheet DATE column, shown in the listing
--   client_name  — editable, defaults empty (placeholder "James C" in the UI)
--   comments     — editable in the drill-down
--   other_info   — editable in the drill-down
alter table incoming_listings
  add column if not exists code         text,
  add column if not exists listing_date date,
  add column if not exists client_name  text,
  add column if not exists comments     text,
  add column if not exists other_info   text;

create index if not exists incoming_listings_code_idx on incoming_listings (code);
