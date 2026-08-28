-- ============================================================================
-- Seed data for local development.
-- Run after schema.sql. Copy the printed org/campaign/participant ids into
-- your .env.local as needed.
-- ============================================================================

insert into organizations (id, name, slug, primary_color, platform_fee_bps)
values ('00000000-0000-0000-0000-000000000001', 'West Tennis Boosters', 'west-tennis', '#2F5233', 1000)
returning id, name;

insert into users (id, email, full_name, is_platform_admin)
values ('00000000-0000-0000-0000-000000000002', 'coach@example.com', 'Coach Rivera', false),
       ('00000000-0000-0000-0000-000000000003', 'student@example.com', 'Jordan Lee', false),
       ('00000000-0000-0000-0000-000000000006', 'you@example.com', 'Platform Admin', true)
returning id, full_name;

insert into memberships (user_id, organization_id, role)
values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'manager'),
       ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'student');
-- Note: the platform admin (row ...006) intentionally has NO membership
-- row — is_platform_admin grants access everywhere without needing to
-- join any specific org.

insert into campaigns (id, organization_id, name, slug, description, goal_amount_cents, status)
values (
  '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000001',
  '2026 Fall Phoneathon',
  'fall-2026',
  'Help us get new nets and travel to state.',
  500000,
  'active'
)
returning id, slug;

insert into campaign_participants (id, campaign_id, user_id, slug, individual_goal_cents)
values (
  '00000000-0000-0000-0000-000000000005',
  '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000003',
  'jordan-lee',
  50000
)
returning id, slug;

insert into contacts (campaign_participant_id, name, phone, relationship)
values
  ('00000000-0000-0000-0000-000000000005', 'Aunt Carol', '555-0101', 'Family'),
  ('00000000-0000-0000-0000-000000000005', 'Coach Dave (old club)', '555-0102', 'Former coach'),
  ('00000000-0000-0000-0000-000000000005', 'Mr. Nguyen', '555-0103', 'Neighbor');

insert into message_templates (campaign_id, stage, body)
values
  (
    '00000000-0000-0000-0000-000000000004',
    'initial',
    'Hi {{contact_name}}! It''s {{participant_name}} — I''m fundraising for {{campaign_name}} and would love your support. You can donate here: {{donation_link}}. Thank you!'
  ),
  (
    '00000000-0000-0000-0000-000000000004',
    'follow_up',
    'Hi {{contact_name}}, following up in case you missed my last message about {{campaign_name}}! No pressure at all, but here''s the link if you''d like to help: {{donation_link}}'
  ),
  (
    '00000000-0000-0000-0000-000000000004',
    'thank_you',
    'Thank you so much {{contact_name}} for supporting {{campaign_name}}! It really means a lot to me and the team.'
  );

-- ----------------------------------------------------------------------------
-- Linking a seeded user to a real login is now automatic, handled by the
-- trigger in supabase/auth-triggers.sql: signing in at /login with
-- student@example.com (via magic link, Google, or Apple — the trigger
-- matches by email regardless of provider) links that login to this
-- seeded row instead of creating a duplicate. Run auth-triggers.sql
-- AFTER this file for local dev, or run it once and it'll apply to future
-- logins regardless of order.
-- ----------------------------------------------------------------------------
