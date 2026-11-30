-- ============================================================================
-- 0013 — Member contact fields (Free VIP opt-in form, call 2026-09-09).
--
-- The Kartra "Free VIP Opt-in" page (Page 1 of Funnel 1) captures First name /
-- Last name / Phone / Email. That form now lives in the portal (/join) so the
-- opt-in creates a real free_vip account and drops the member straight into the
-- VIP list. These columns hold what the form captures.
-- ============================================================================

alter table user_profiles add column if not exists first_name  text;
alter table user_profiles add column if not exists last_name   text;
alter table user_profiles add column if not exists phone       text;
-- "I agree to receive the VIP list and accept the Terms and Privacy Policy."
alter table user_profiles add column if not exists consent_at  timestamptz;
