-- ============================================================================
-- Migration: tiered platform fee (small-donation rate)
-- Only run this if you already ran an earlier schema.sql without
-- organizations.small_donation_fee_bps / small_donation_threshold_cents.
-- Fresh installs already have both in schema.sql.
--
-- Below small_donation_threshold_cents, the fee is small_donation_fee_bps
-- instead of the existing platform_fee_bps — a small gift costs close to
-- the same amount to process (card fees, fraud checks, payout handling)
-- as a large one, so a flat low rate loses money on it. See
-- src/lib/fees.ts for how the two rates combine, and /fees for the
-- donor-facing explanation. These are app-config values today (mirrored
-- via MVP_SMALL_DONATION_FEE_BPS / MVP_SMALL_DONATION_THRESHOLD_CENTS env
-- vars, same pattern as the existing platform_fee_bps/MVP_PLATFORM_FEE_BPS
-- mirror) — the columns exist now so a future multi-tenant app can read
-- them per-org without another schema change.
-- ============================================================================

alter table organizations
  add column if not exists small_donation_fee_bps integer not null default 2000,
  add column if not exists small_donation_threshold_cents integer not null default 2000;
