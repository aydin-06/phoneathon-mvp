-- ============================================================================
-- Row-Level Security
-- Run this AFTER schema.sql (and seed.sql if you're seeding local data).
-- If you're upgrading an existing database, run
-- supabase/migrations/0001_roles_and_templates.sql first, then this file
-- in full (policies use drop-if-exists + create so reruns are safe).
--
-- Design: RLS is the database-level backstop, not the only line of
-- defense. API routes should still do their own authorization checks
-- (see src/app/api/contacts/[id]/status/route.ts for an example) — RLS
-- protects you if a bug in application code forgets to check, and
-- protects any future code path that queries Supabase directly.
--
-- Three-tier role model:
--   - Platform admin (users.is_platform_admin) — you. Sees everything,
--     across every organization. Not tied to any membership row.
--   - Manager (memberships.role = 'manager') — coach/team parent. Creates
--     and runs campaigns for their org, manages message templates, sees
--     their org's contacts and donations.
--   - Student (memberships.role = 'student') — uploads their own
--     contacts, gets their own donation link, cannot change campaign
--     details.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper functions
-- ----------------------------------------------------------------------------

create or replace function current_app_user_id()
returns uuid
language sql
security definer
stable
as $$
  select id from users where auth_user_id = auth.uid();
$$;

create or replace function is_platform_admin()
returns boolean
language sql
security definer
stable
as $$
  select coalesce(
    (select is_platform_admin from users where id = current_app_user_id()),
    false
  );
$$;

create or replace function is_org_member(org_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select is_platform_admin() or exists (
    select 1 from memberships
    where organization_id = org_id
    and user_id = current_app_user_id()
  );
$$;

create or replace function is_manager(org_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select is_platform_admin() or exists (
    select 1 from memberships
    where organization_id = org_id
    and user_id = current_app_user_id()
    and role = 'manager'
  );
$$;

-- ----------------------------------------------------------------------------
-- Enable RLS on every table
-- ----------------------------------------------------------------------------

alter table organizations enable row level security;
alter table teams enable row level security;
alter table users enable row level security;
alter table memberships enable row level security;
alter table campaigns enable row level security;
alter table campaign_participants enable row level security;
alter table contacts enable row level security;
alter table donations enable row level security;
alter table message_templates enable row level security;

-- ----------------------------------------------------------------------------
-- organizations
-- ----------------------------------------------------------------------------

drop policy if exists "org members can view their organization" on organizations;
create policy "org members can view their organization"
  on organizations for select
  using (is_org_member(id));

-- ----------------------------------------------------------------------------
-- teams
-- ----------------------------------------------------------------------------

drop policy if exists "org members can view teams" on teams;
create policy "org members can view teams"
  on teams for select
  using (is_org_member(organization_id));

drop policy if exists "org admins/coaches can manage teams" on teams;
drop policy if exists "managers can manage teams" on teams;
create policy "managers can manage teams"
  on teams for all
  using (is_manager(organization_id))
  with check (is_manager(organization_id));

-- ----------------------------------------------------------------------------
-- users — you can see your own row, or anyone who shares an organization
-- with you. No client-facing insert/update — profile edits go through an
-- API route, not a direct table write.
-- ----------------------------------------------------------------------------

drop policy if exists "users can view own profile or org-mates" on users;
create policy "users can view own profile or org-mates"
  on users for select
  using (
    id = current_app_user_id()
    or is_platform_admin()
    or exists (
      select 1 from memberships m1
      join memberships m2 on m1.organization_id = m2.organization_id
      where m1.user_id = current_app_user_id()
      and m2.user_id = users.id
    )
  );

-- ----------------------------------------------------------------------------
-- memberships — visible to the member themselves and to managers of that
-- org. Managers can add/remove members (inviting students).
-- ----------------------------------------------------------------------------

drop policy if exists "view own memberships or org roster if admin/coach" on memberships;
drop policy if exists "view own memberships or org roster if manager" on memberships;
create policy "view own memberships or org roster if manager"
  on memberships for select
  using (
    user_id = current_app_user_id()
    or is_manager(organization_id)
  );

drop policy if exists "managers can manage memberships" on memberships;
create policy "managers can manage memberships"
  on memberships for all
  using (is_manager(organization_id))
  with check (is_manager(organization_id));

-- ----------------------------------------------------------------------------
-- campaigns — publicly readable when active (public donation pages),
-- fully readable to org members regardless of status. Only managers can
-- create/edit — students never modify campaign details.
-- ----------------------------------------------------------------------------

drop policy if exists "anyone can view active campaigns" on campaigns;
create policy "anyone can view active campaigns"
  on campaigns for select
  using (status = 'active');

drop policy if exists "org members can view all their campaigns" on campaigns;
create policy "org members can view all their campaigns"
  on campaigns for select
  using (is_org_member(organization_id));

drop policy if exists "org admins/coaches can manage campaigns" on campaigns;
drop policy if exists "managers can manage campaigns" on campaigns;
create policy "managers can manage campaigns"
  on campaigns for all
  using (is_manager(organization_id))
  with check (is_manager(organization_id));

-- ----------------------------------------------------------------------------
-- campaign_participants — publicly readable when the campaign is active,
-- fully readable to org members. Managers add/remove participants; a
-- student cannot add themselves to a campaign.
-- ----------------------------------------------------------------------------

drop policy if exists "anyone can view participants of active campaigns" on campaign_participants;
create policy "anyone can view participants of active campaigns"
  on campaign_participants for select
  using (
    exists (
      select 1 from campaigns c
      where c.id = campaign_participants.campaign_id
      and c.status = 'active'
    )
  );

drop policy if exists "org members can view their campaign participants" on campaign_participants;
create policy "org members can view their campaign participants"
  on campaign_participants for select
  using (
    exists (
      select 1 from campaigns c
      where c.id = campaign_participants.campaign_id
      and is_org_member(c.organization_id)
    )
  );

drop policy if exists "managers can manage campaign participants" on campaign_participants;
create policy "managers can manage campaign participants"
  on campaign_participants for all
  using (
    exists (
      select 1 from campaigns c
      where c.id = campaign_participants.campaign_id
      and is_manager(c.organization_id)
    )
  )
  with check (
    exists (
      select 1 from campaigns c
      where c.id = campaign_participants.campaign_id
      and is_manager(c.organization_id)
    )
  );

-- ----------------------------------------------------------------------------
-- contacts — PRIVATE. Only the owning student, or a manager for that org,
-- can see or edit a contact list. Students can insert their own contacts
-- (uploading their list) and update call status.
-- ----------------------------------------------------------------------------

drop policy if exists "participant can view own contacts" on contacts;
drop policy if exists "student can view own contacts" on contacts;
create policy "student can view own contacts"
  on contacts for select
  using (
    exists (
      select 1 from campaign_participants cp
      where cp.id = contacts.campaign_participant_id
      and cp.user_id = current_app_user_id()
    )
  );

drop policy if exists "org admin/coach can view contacts in their org" on contacts;
drop policy if exists "managers can view contacts in their org" on contacts;
create policy "managers can view contacts in their org"
  on contacts for select
  using (
    exists (
      select 1 from campaign_participants cp
      join campaigns c on c.id = cp.campaign_id
      where cp.id = contacts.campaign_participant_id
      and is_manager(c.organization_id)
    )
  );

drop policy if exists "participant can update own contacts" on contacts;
drop policy if exists "student can insert own contacts" on contacts;
create policy "student can insert own contacts"
  on contacts for insert
  with check (
    exists (
      select 1 from campaign_participants cp
      where cp.id = contacts.campaign_participant_id
      and cp.user_id = current_app_user_id()
    )
  );

drop policy if exists "student can update own contacts" on contacts;
create policy "student can update own contacts"
  on contacts for update
  using (
    exists (
      select 1 from campaign_participants cp
      where cp.id = contacts.campaign_participant_id
      and cp.user_id = current_app_user_id()
    )
  );

drop policy if exists "managers can update contacts in their org" on contacts;
create policy "managers can update contacts in their org"
  on contacts for update
  using (
    exists (
      select 1 from campaign_participants cp
      join campaigns c on c.id = cp.campaign_id
      where cp.id = contacts.campaign_participant_id
      and is_manager(c.organization_id)
    )
  );

-- ----------------------------------------------------------------------------
-- donations — public messages readable by anyone; full records only
-- visible to managers. No client-facing insert — only the Stripe webhook
-- (service role) writes donations.
-- ----------------------------------------------------------------------------

drop policy if exists "anyone can view public succeeded donation messages" on donations;
create policy "anyone can view public succeeded donation messages"
  on donations for select
  using (
    status = 'succeeded'
    and message_is_public = true
    and message_hidden_by_manager = false
  );

drop policy if exists "org admin/coach can view all donations in their org" on donations;
drop policy if exists "managers can view all donations in their org" on donations;
create policy "managers can view all donations in their org"
  on donations for select
  using (
    exists (
      select 1 from campaigns c
      where c.id = donations.campaign_id
      and is_manager(c.organization_id)
    )
  );

-- ----------------------------------------------------------------------------
-- message_templates — managers configure these per campaign. Students
-- need read access since the call/text buttons on their dashboard resolve
-- a script from these rows.
-- ----------------------------------------------------------------------------

drop policy if exists "org members can view message templates" on message_templates;
create policy "org members can view message templates"
  on message_templates for select
  using (
    exists (
      select 1 from campaigns c
      where c.id = message_templates.campaign_id
      and is_org_member(c.organization_id)
    )
  );

drop policy if exists "managers can manage message templates" on message_templates;
create policy "managers can manage message templates"
  on message_templates for all
  using (
    exists (
      select 1 from campaigns c
      where c.id = message_templates.campaign_id
      and is_manager(c.organization_id)
    )
  )
  with check (
    exists (
      select 1 from campaigns c
      where c.id = message_templates.campaign_id
      and is_manager(c.organization_id)
    )
  );

-- ----------------------------------------------------------------------------
-- Views need security_invoker explicitly (Postgres 15+, which Supabase
-- runs) or they bypass RLS for every caller — see MOBILE.md for why this
-- matters once a client queries them directly with the anon key.
-- ----------------------------------------------------------------------------

alter view campaign_leaderboard set (security_invoker = on);
alter view campaign_totals set (security_invoker = on);
