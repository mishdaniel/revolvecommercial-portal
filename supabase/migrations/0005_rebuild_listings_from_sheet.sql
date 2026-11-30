-- Rebuild the property data from the shared spreadsheet (ReadmeV2.md).
-- VIP Picks now reads directly from incoming_listings, so all property data is
-- re-imported fresh from properties.xlsx via scripts/import_properties.py.
--
-- We TRUNCATE rather than DROP: this clears every row but keeps the table
-- definitions, RLS policies, FKs and indexes intact (dropping/recreating would
-- silently lose all the row-level security from 0001_init.sql). CASCADE clears
-- the tables that reference incoming_listings (properties, financial_inputs,
-- decisions, documents, scoring_outcomes) in one shot.
truncate table
  incoming_listings,
  properties,
  financial_inputs,
  decisions,
  documents,
  scoring_outcomes
  restart identity cascade;

-- The sheet's "Net Income" column, imported as-is. (web_url was added in 0003;
-- source_status in 0002.) Together with address, web_url and source_status these
-- are the core sheet fields surfaced in the UI.
alter table incoming_listings
  add column if not exists net_income numeric;
