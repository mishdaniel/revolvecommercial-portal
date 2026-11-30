-- ============================================================================
-- 0015 — Membership expiry (call 2026-09-14).
--
-- Elite is sold as a recurring subscription in Kartra. If someone stops paying,
-- nothing in the portal knew about it and they kept Elite access forever. Each
-- successful payment now stamps when the paid period ends; a nightly job
-- (src/trigger/expire_memberships.ts) downgrades anyone past it to free_vip.
--
-- Null means "no expiry known" — those are never auto-downgraded, so members
-- upgraded by hand (scripts/create_test_users.py) are not swept away.
-- ============================================================================

alter table user_profiles add column if not exists membership_expires_at timestamptz;

-- The nightly sweep filters on role + expiry.
create index if not exists user_profiles_membership_expiry_idx
  on user_profiles (role, membership_expires_at)
  where membership_expires_at is not null;
