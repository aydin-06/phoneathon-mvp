-- ============================================================================
-- Migration: donor-message moderation
-- Only run this if you already ran an earlier schema.sql without
-- donations.message_hidden_by_manager. Fresh installs already have it.
--
-- Adds a manager "hide" flag that is separate from the donor's own
-- `message_is_public` choice, so un-hiding a message never overrides a
-- donor who asked for privacy.
-- ============================================================================

alter table donations
  add column if not exists message_hidden_by_manager boolean not null default false;

-- The public wall must exclude manager-hidden messages too.
drop policy if exists "anyone can view public succeeded donation messages" on donations;
create policy "anyone can view public succeeded donation messages"
  on donations for select
  using (
    status = 'succeeded'
    and message_is_public = true
    and message_hidden_by_manager = false
  );

-- Note: donation writes (including toggling this flag) go through the
-- Stripe webhook and the manager API route, both using the service role
-- with their own authorization checks — no client-facing UPDATE policy on
-- `donations` by design.
