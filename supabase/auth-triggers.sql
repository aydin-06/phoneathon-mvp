-- ============================================================================
-- Auth auto-provisioning
-- Run this after schema.sql. Works for every Supabase Auth provider
-- (magic link, Google, Apple) since they all funnel into auth.users the
-- same way — this trigger doesn't need to know which provider was used.
-- ============================================================================

create or replace function handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (auth_user_id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',   -- Google/Apple populate this key
      split_part(new.email, '@', 1)
    )
  )
  on conflict (email) do update
    set auth_user_id = excluded.auth_user_id
    where public.users.auth_user_id is null;
  -- The ON CONFLICT handles the case where a coach/admin was pre-created
  -- by hand (e.g. an org admin added a roster row before the student ever
  -- logged in) — signing in links to that existing row instead of erroring
  -- on the unique email constraint.
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();
