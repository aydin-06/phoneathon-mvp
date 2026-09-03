-- ============================================================================
-- Migration: refund & dispute tracking on donations
-- Only run this if you already ran an earlier schema.sql without the
-- amount_refunded_cents / dispute_status columns. Fresh installs already
-- have them.
--
-- The Stripe webhook now handles charge.refunded and charge.dispute.*.
-- A donation still counts toward campaign totals only when it succeeded and
-- either was never disputed or won its dispute; partial refunds net out of
-- the amount.
-- ============================================================================

alter table donations
  add column if not exists amount_refunded_cents integer not null default 0,
  add column if not exists refunded_at            timestamptz,
  add column if not exists dispute_status         text,        -- Stripe dispute.status; null = never disputed
  add column if not exists disputed_at            timestamptz;

-- ----------------------------------------------------------------------------
-- Views recreated to net out refunds and drop disputed donations.
-- ----------------------------------------------------------------------------

create or replace view campaign_leaderboard as
select
  cp.campaign_id,
  cp.id            as campaign_participant_id,
  u.full_name      as participant_name,
  cp.slug          as participant_slug,
  coalesce(sum(d.amount_cents - d.amount_refunded_cents), 0) as total_raised_cents,
  coalesce(count(d.id), 0)                                   as donation_count
from campaign_participants cp
join users u on u.id = cp.user_id
left join donations d
  on d.campaign_participant_id = cp.id
  and d.status = 'succeeded'
  and (d.dispute_status is null or d.dispute_status = 'won')
group by cp.campaign_id, cp.id, u.full_name, cp.slug
order by total_raised_cents desc;

create or replace view campaign_totals as
select
  c.id as campaign_id,
  c.name as campaign_name,
  c.status as campaign_status,
  c.organization_id,
  o.name as organization_name,
  c.team_id,
  c.goal_amount_cents,
  coalesce(sum(d.amount_cents - d.amount_refunded_cents), 0) as total_raised_cents,
  coalesce(sum(d.platform_fee_cents), 0)                     as total_platform_fees_cents,
  coalesce(count(distinct d.id), 0)                          as total_donations,
  coalesce(count(distinct cp.id), 0)                         as total_participants
from campaigns c
join organizations o on o.id = c.organization_id
left join campaign_participants cp on cp.campaign_id = c.id
left join donations d
  on d.campaign_id = c.id
  and d.status = 'succeeded'
  and (d.dispute_status is null or d.dispute_status = 'won')
group by c.id, c.name, c.status, c.organization_id, o.name, c.team_id, c.goal_amount_cents;

alter view campaign_leaderboard set (security_invoker = on);
alter view campaign_totals set (security_invoker = on);
