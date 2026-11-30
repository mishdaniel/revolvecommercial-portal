-- ============================================================================
-- 0014 — Which Elite plan a member bought (call 2026-09-14).
--
-- Kartra sells three Elite plans (Basic $39/mo · Pro $395/yr · Premium $1,190
-- 3-year) but the portal has a single `elite_vip` role. The role still governs
-- access; these columns record WHICH plan was paid for, so Pro/Premium extras
-- (the 100+ point DD checklist, the community, the books) can be gated later
-- without another payment integration, and so support can see what someone is on.
-- ============================================================================

alter table user_profiles add column if not exists membership_plan       text;
alter table user_profiles add column if not exists membership_updated_at timestamptz;

-- Set when the payment webhook had to CREATE an account rather than find one,
-- i.e. the paying email did not match any registered member. Flags the row for
-- a human to merge or correct.
alter table user_profiles add column if not exists membership_unmatched  boolean not null default false;
