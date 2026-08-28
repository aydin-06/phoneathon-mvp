-- ============================================================================
-- Migration: sport/activity theming
-- Only run this if you already ran an earlier schema.sql without
-- sport_theme. Fresh installs already have this in schema.sql.
-- ============================================================================

create type sport_theme as enum (
  'tennis', 'football', 'baseball', 'softball', 'basketball', 'soccer',
  'lacrosse', 'volleyball', 'hockey',
  'track_field', 'cross_country', 'swimming', 'skiing_snowboarding',
  'theatre', 'band', 'marching_band', 'orchestra', 'choir'
);

alter table campaigns
  add column if not exists sport_theme sport_theme not null default 'tennis';
