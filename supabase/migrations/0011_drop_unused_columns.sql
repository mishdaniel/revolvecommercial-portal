-- 0011: drop unused columns for a clean schema.
--
-- Removes (a) the exact duplicates of property_type/opportunities, (b) leftovers
-- from the removed scraper, and (c) leftovers from the retired AI scoring. Every
-- column here is unused by the app (verified against the codebase); nothing that
-- is rendered or needed for logic is touched. The matching code changes (types,
-- importer, promotion, seed, dead scoring files) already landed, so the app runs
-- fine both before and after this migration.
--
-- Run in the Supabase SQL editor (no DDL access from tooling). Safe in any order
-- relative to the app/Trigger redeploy. Dropping ai_scored_at also removes its
-- index (incoming_listings_scored_idx) automatically.

alter table incoming_listings
  drop column if exists asset_class,     -- duplicate of property_type
  drop column if exists description,     -- duplicate of opportunities
  drop column if exists source,          -- removed scraper
  drop column if exists title,           -- removed scraper
  drop column if exists postcode,        -- removed scraper
  drop column if exists asset_subtypes,  -- removed scraper
  drop column if exists land_area,       -- removed scraper
  drop column if exists photos,          -- removed scraper
  drop column if exists agent_name,      -- removed scraper
  drop column if exists agent_email,     -- removed scraper
  drop column if exists agent_phone,     -- removed scraper
  drop column if exists date_listed,     -- removed scraper
  drop column if exists scraped_at,      -- not read/rendered
  drop column if exists raw_payload,     -- not read/rendered
  drop column if exists ai_score,        -- retired AI scoring
  drop column if exists ai_verdict,      -- retired AI scoring
  drop column if exists ai_reasoning,    -- retired AI scoring
  drop column if exists ai_scored_at;    -- retired AI scoring

alter table properties
  drop column if exists ai_score,        -- retired AI scoring
  drop column if exists ai_verdict,      -- retired AI scoring
  drop column if exists ai_factors,      -- retired AI scoring
  drop column if exists ai_strengths,    -- retired AI scoring
  drop column if exists ai_risks,        -- retired AI scoring
  drop column if exists ai_negotiation,  -- retired AI scoring
  drop column if exists ai_questions;    -- retired AI scoring
