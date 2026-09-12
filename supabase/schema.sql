-- ============================================================================
-- Fundraising Phoneathon Platform — Postgres Schema
-- ============================================================================
-- Designed to work for both the MVP (single org, hardcoded onboarding) and
-- the broader multi-tenant app (self-serve orgs, teams, campaigns).
-- For the MVP, just seed one row into `organizations` and ignore the
-- multi-org UI concerns — the schema itself doesn't need to change later.
-- ============================================================================

create extension if not exists "pgcrypto"; -- for gen_random_uuid()

-- ----------------------------------------------------------------------------
-- ENUM TYPES
-- ----------------------------------------------------------------------------

-- Org-level roles. Platform-level admin (you) is NOT one of these — see
-- users.is_platform_admin below. This keeps "runs a campaign for their
-- school" and "runs the whole platform" as clearly separate concepts.
create type membership_role as enum ('manager', 'student');

create type campaign_status as enum ('draft', 'active', 'completed', 'archived');

create type donation_status as enum ('pending', 'succeeded', 'failed', 'refunded');

create type contact_call_status as enum (
  'not_called', 'called', 'left_voicemail', 'no_answer', 'donated', 'declined'
);

-- Which script a contact should get texted/called with, based on where
-- they are in the funnel. Distinct from contact_call_status because the
-- mapping (which statuses use which script) is a product decision, not a
-- database one — see src/lib/messaging.ts.
create type message_stage as enum ('initial', 'follow_up', 'thank_you');

-- Which sport/activity a campaign is for — drives the donation page's
-- visual theme (palette + signature progress element). See
-- src/lib/sportThemes.ts for the actual design config; this enum is just
-- the set of valid values a manager can pick when creating a campaign.
create type sport_theme as enum (
  'tennis', 'football', 'baseball', 'softball', 'basketball', 'soccer',
  'lacrosse', 'volleyball', 'hockey',
  'track_field', 'cross_country', 'swimming', 'skiing_snowboarding',
  'theatre', 'band', 'marching_band', 'orchestra', 'choir'
);

-- ----------------------------------------------------------------------------
-- ORGANIZATIONS
-- The top-level tenant: a school, booster club, or athletic department.
-- ----------------------------------------------------------------------------

create table organizations (
  id                          uuid primary key default gen_random_uuid(),
  name                        text not null,
  slug                        text not null unique,           -- used in public URLs
  logo_url                    text,
  primary_color               text,                           -- hex, for branded donation pages

  -- Stripe Connect
  stripe_account_id           text unique,                    -- acct_xxx from Stripe Connect
  stripe_onboarding_complete  boolean not null default false,

  -- Platform fee override (defaults to your standard 10%, but lets you
  -- negotiate per-org later without a schema change). This is the rate
  -- charged above small_donation_threshold_cents — see the two columns
  -- below for the small-gift tier.
  platform_fee_bps            integer not null default 1000,  -- basis points; 1000 = 10.00%

  -- At or under this amount, the fee is small_donation_fee_bps instead of
  -- the standard rate above — a small gift costs close to the same amount
  -- to process (card fees, fraud checks, payout handling) as a large one,
  -- so the standard rate alone would lose money on it. See
  -- src/lib/fees.ts for how the two combine, and /fees for the donor-
  -- facing explanation.
  small_donation_fee_bps          integer not null default 2000, -- 2000 = 20.00%
  small_donation_threshold_cents  integer not null default 2000, -- $20.00

  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- TEAMS
-- Optional grouping under an organization (e.g. "Varsity Tennis",
-- "JV Soccer") for schools that run multiple squads/clubs.
-- For the MVP, you can skip this table entirely and point campaigns
-- straight at organizations.
-- ----------------------------------------------------------------------------

create table teams (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  name             text not null,
  slug             text not null,
  created_at       timestamptz not null default now(),

  unique (organization_id, slug)
);

-- ----------------------------------------------------------------------------
-- USERS
-- People who log in: managers (coaches, team parents) and students.
-- Donors are NOT users — they never log in, see `donations` below.
-- ----------------------------------------------------------------------------

create table users (
  id                 uuid primary key default gen_random_uuid(),
  auth_user_id       uuid unique references auth.users(id) on delete set null, -- links to Supabase Auth; null until the person logs in for the first time
  email              text not null unique,
  full_name          text not null,
  phone              text,
  avatar_url         text,

  -- Platform-wide admin (you, the app owner) — sees every org's campaigns
  -- and stats. Deliberately NOT a membership role, since it has nothing
  -- to do with any one organization. Only ever set by hand/service role,
  -- never something a user or API route grants itself.
  is_platform_admin  boolean not null default false,

  created_at         timestamptz not null default now()
);

create index idx_users_auth_user_id on users (auth_user_id);

-- A user's role within a given organization: 'manager' (coach, team
-- parent — creates and runs campaigns) or 'student' (uploads contacts,
-- gets a payment link, cannot change campaign details).
create table memberships (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references users(id) on delete cascade,
  organization_id  uuid not null references organizations(id) on delete cascade,
  team_id          uuid references teams(id) on delete set null,
  role             membership_role not null,
  created_at       timestamptz not null default now(),

  unique (user_id, organization_id)
);

-- ----------------------------------------------------------------------------
-- CAMPAIGNS
-- A single phoneathon / fundraising event, scoped to an organization
-- (optionally a specific team).
-- ----------------------------------------------------------------------------

create table campaigns (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references organizations(id) on delete cascade,
  team_id          uuid references teams(id) on delete set null,

  name             text not null,
  slug             text not null,                 -- public URL: /c/[org-slug]/[campaign-slug]
  description      text,
  goal_amount_cents integer,                       -- nullable: not every campaign needs a goal
  status           campaign_status not null default 'draft',
  sport_theme      sport_theme not null default 'tennis', -- drives the public donation page's visual theme

  starts_at        timestamptz,
  ends_at          timestamptz,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  unique (organization_id, slug)
);

-- ----------------------------------------------------------------------------
-- CAMPAIGN PARTICIPANTS
-- A student's individual page/link within a campaign — this is what the
-- leaderboard ranks and what a donation ultimately attributes to.
-- ----------------------------------------------------------------------------

create table campaign_participants (
  id                  uuid primary key default gen_random_uuid(),
  campaign_id         uuid not null references campaigns(id) on delete cascade,
  user_id             uuid not null references users(id) on delete cascade,

  slug                text not null,                -- public URL: /donate/[slug]
  individual_goal_cents integer,

  created_at          timestamptz not null default now(),

  unique (campaign_id, user_id),
  unique (campaign_id, slug)
);

-- ----------------------------------------------------------------------------
-- CONTACTS
-- The call list a participant imports/enters for a given campaign.
-- Scoped per-campaign (not per-org) so old contact lists don't leak
-- into new fundraisers automatically — participants re-import each time.
-- ----------------------------------------------------------------------------

create table contacts (
  id                       uuid primary key default gen_random_uuid(),
  campaign_participant_id  uuid not null references campaign_participants(id) on delete cascade,

  name                     text not null,
  phone                    text,
  email                    text,
  relationship             text,                    -- "Aunt", "Family friend", etc. — optional
  notes                    text,

  call_status              contact_call_status not null default 'not_called',
  last_contacted_at        timestamptz,

  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- DONATIONS
-- The core money table. Attributed to a campaign and (usually) a specific
-- participant. Stores the fee split so payouts are auditable without
-- recomputing from Stripe every time.
-- ----------------------------------------------------------------------------

create table donations (
  id                       uuid primary key default gen_random_uuid(),
  campaign_id              uuid not null references campaigns(id) on delete cascade,
  campaign_participant_id  uuid references campaign_participants(id) on delete set null,
  contact_id               uuid references contacts(id) on delete set null, -- links back to the call list, if known

  donor_name               text,
  donor_email              text,

  amount_cents             integer not null check (amount_cents > 0),
  platform_fee_cents       integer not null,        -- your cut, computed at charge time
  net_amount_cents         integer not null,        -- what the org actually receives

  message                  text,
  message_is_public        boolean not null default true,   -- the donor's own choice on the form
  message_hidden_by_manager boolean not null default false, -- a manager moderated it off the wall; kept separate so un-hiding never overrides a donor who wanted privacy

  status                   donation_status not null default 'pending',
  amount_refunded_cents    integer not null default 0,       -- cumulative, from Stripe charge.refunded (partial or full)
  refunded_at              timestamptz,
  dispute_status           text,                             -- Stripe dispute.status; null = never disputed
  disputed_at              timestamptz,

  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,

  created_at               timestamptz not null default now()
);

create index idx_donations_campaign      on donations (campaign_id) where status = 'succeeded';
create index idx_donations_participant   on donations (campaign_participant_id) where status = 'succeeded';
create index idx_contacts_participant    on contacts (campaign_participant_id);
create index idx_memberships_org         on memberships (organization_id);

-- ----------------------------------------------------------------------------
-- MESSAGE TEMPLATES
-- The pre-set scripts a manager configures per campaign, one per funnel
-- stage. The app never sends anything itself — these bodies get dropped
-- into a `sms:` link that opens the student's own Messages app with the
-- text pre-filled, ready for them to review and hit send. See
-- src/lib/messaging.ts for how a stage/body gets resolved into that link.
-- ----------------------------------------------------------------------------

create table message_templates (
  id           uuid primary key default gen_random_uuid(),
  campaign_id  uuid not null references campaigns(id) on delete cascade,
  stage        message_stage not null,
  body         text not null,          -- may contain {{contact_name}}, {{participant_name}}, {{campaign_name}}, {{donation_link}}

  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  unique (campaign_id, stage)
);

-- ----------------------------------------------------------------------------
-- LEADERBOARD VIEW
-- Aggregates succeeded donations per participant. Query this directly for
-- polling (MVP) or refresh a materialized version on a timer for scale.
-- ----------------------------------------------------------------------------

-- A donation counts only while it succeeded and either was never disputed
-- or won its dispute; partial refunds net out of the amount.
create view campaign_leaderboard as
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

-- ----------------------------------------------------------------------------
-- CAMPAIGN TOTALS VIEW
-- Org/team-wide roll-up, useful for the admin dashboard and progress bars.
-- ----------------------------------------------------------------------------

create view campaign_totals as
select
  c.id as campaign_id,
  c.name as campaign_name,
  c.status as campaign_status,
  c.organization_id,
  o.name as organization_name,
  c.team_id,
  c.goal_amount_cents,
  coalesce(sum(d.amount_cents - d.amount_refunded_cents), 0) as total_raised_cents,
  coalesce(sum(d.platform_fee_cents), 0) as total_platform_fees_cents,
  coalesce(count(distinct d.id), 0)    as total_donations,
  coalesce(count(distinct cp.id), 0)   as total_participants
from campaigns c
join organizations o on o.id = c.organization_id
left join campaign_participants cp on cp.campaign_id = c.id
left join donations d
  on d.campaign_id = c.id
  and d.status = 'succeeded'
  and (d.dispute_status is null or d.dispute_status = 'won')
group by c.id, c.name, c.status, c.organization_id, o.name, c.team_id, c.goal_amount_cents;
