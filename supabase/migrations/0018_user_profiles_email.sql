-- ============================================================================
-- 0018_user_profiles_email.sql
--
-- Mirror the account email onto public.user_profiles.
--
-- Supabase stores the email in auth.users (a protected schema the Table Editor
-- doesn't show). This copies it onto user_profiles so it's visible and
-- queryable alongside the rest of the profile, kept in sync by triggers.
--
-- Run in the Supabase SQL editor — DDL can't be applied through the REST API.
-- ============================================================================

-- 1. The column.
alter table user_profiles add column if not exists email text;

-- 2. Backfill every existing row from auth.users (matched by id).
update user_profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and p.email is distinct from u.email;

-- 3. Populate email on new signups. Extends the existing profile-creation
--    trigger, which also falls back to the email for display_name when the
--    signup carried no name (that fallback is unchanged).
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into user_profiles (id, display_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.email),
    new.email,
    'staff'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 4. Keep it in sync if an account's email is ever changed in auth.
create or replace function sync_user_profile_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update user_profiles set email = new.email where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_change on auth.users;
create trigger on_auth_user_email_change
  after update of email on auth.users
  for each row execute function sync_user_profile_email();
