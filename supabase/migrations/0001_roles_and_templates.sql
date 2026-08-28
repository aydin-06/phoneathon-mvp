-- ============================================================================
-- Migration: three-tier roles + message templates
-- Only run this if you already ran an earlier version of schema.sql with
-- the old membership_role enum ('org_admin', 'coach', 'participant').
-- If you're setting up fresh, just use the current schema.sql — it
-- already has the new shape and you don't need this file.
-- ============================================================================

-- Postgres can't drop enum values in place, so recreate the type and
-- remap existing rows: org_admin/coach -> manager, participant -> student.
alter table memberships alter column role type text using role::text;
drop type membership_role;
create type membership_role as enum ('manager', 'student');

update memberships set role = 'manager' where role in ('org_admin', 'coach');
update memberships set role = 'student' where role = 'participant';

alter table memberships alter column role type membership_role using role::membership_role;

-- Platform admin flag
alter table users add column if not exists is_platform_admin boolean not null default false;

-- Message templates
-- (Postgres has no CREATE TYPE IF NOT EXISTS — swallow the duplicate.)
do $$ begin
  create type message_stage as enum ('initial', 'follow_up', 'thank_you');
exception
  when duplicate_object then null;
end $$;

create table if not exists message_templates (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references campaigns(id) on delete cascade,
  stage        message_stage not null,
  body         text not null,

  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  unique (campaign_id, stage)
);

-- campaign_totals view needs recreating to add campaign_name/organization_name
drop view if exists campaign_totals;

create view campaign_totals as
select
  c.id as campaign_id,
  c.name as campaign_name,
  c.status as campaign_status,
  c.organization_id,
  o.name as organization_name,
  c.team_id,
  c.goal_amount_cents,
  coalesce(sum(d.amount_cents), 0)     as total_raised_cents,
  coalesce(sum(d.platform_fee_cents), 0) as total_platform_fees_cents,
  coalesce(count(distinct d.id), 0)    as total_donations,
  coalesce(count(distinct cp.id), 0)   as total_participants
from campaigns c
join organizations o on o.id = c.organization_id
left join campaign_participants cp on cp.campaign_id = c.id
left join donations d on d.campaign_id = c.id and d.status = 'succeeded'
group by c.id, c.name, c.status, c.organization_id, o.name, c.team_id, c.goal_amount_cents;

alter view campaign_totals set (security_invoker = on);

-- After this, re-run rls.sql in full — the policies reference renamed
-- helper functions (is_manager instead of is_org_admin_or_coach) and add
-- new ones for platform admin + message_templates.
