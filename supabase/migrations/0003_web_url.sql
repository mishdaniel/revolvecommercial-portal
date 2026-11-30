-- The property listing webpage from the master spreadsheet's "Link webpage"
-- column. Kept separate from source_url (which is the dedup key and may be a
-- synthetic spreadsheet://A00/<code> when no real URL exists). Surfaced in the
-- Approve queue as the "View listing" link.
alter table incoming_listings
  add column if not exists web_url text;
