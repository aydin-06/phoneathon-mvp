/**
 * MIGRATION NOTE — read this before touching anything else.
 *
 * The MVP runs exactly one organization, set via MVP_ORGANIZATION_ID.
 * Every function in src/lib/data/* already takes an `organizationId`
 * argument rather than assuming a global — this file is the ONLY place
 * that resolves "which org" for a given request.
 *
 * When you build the broader multi-tenant app, you replace the body of
 * getActiveOrganizationId() with real resolution (e.g. by subdomain, or by
 * an org slug in the URL, or from the logged-in user's membership) and
 * nothing in src/lib/data, src/app/donate, or src/app/dashboard needs to
 * change at all.
 */

import type { FeeSchedule } from "./fees";

export function getActiveOrganizationId(): string {
  const orgId = process.env.MVP_ORGANIZATION_ID;
  if (!orgId) {
    throw new Error(
      "MVP_ORGANIZATION_ID is not set. See .env.example — seed the DB " +
        "with supabase/seed.sql and copy the org id in."
    );
  }
  return orgId;
}

/**
 * The standard rate, charged on the portion of a donation above
 * `getSmallDonationThresholdCents()`. This is a marginal/bracket
 * calculation, not a cliff on the whole donation — see `src/lib/fees.ts`.
 */
export function getPlatformFeeBps(): number {
  // Mirrors organizations.platform_fee_bps. Hardcoded here for the MVP
  // since there's only one org; the broader app reads this straight off
  // the organizations row instead of an env var.
  return Number(process.env.MVP_PLATFORM_FEE_BPS ?? 1000);
}

/**
 * The first `getSmallDonationThresholdCents()` of every donation is
 * charged at this rate instead of the standard rate — a small gift costs
 * close to the same amount to process (card fees, fraud checks, payout
 * handling) as a large one, so charging the standard rate on that first
 * bracket alone would lose money on it. See `src/lib/fees.ts` for how the
 * two rates combine, and `/fees` for the donor-facing explanation.
 */
export function getSmallDonationFeeBps(): number {
  // Mirrors organizations.small_donation_fee_bps.
  return Number(process.env.MVP_SMALL_DONATION_FEE_BPS ?? 2000);
}

export function getSmallDonationThresholdCents(): number {
  // Mirrors organizations.small_donation_threshold_cents.
  return Number(process.env.MVP_SMALL_DONATION_THRESHOLD_CENTS ?? 2000);
}

/** Convenience bundle of the three fee values above, for callers that need all of them. */
export function getFeeSchedule(): FeeSchedule {
  return {
    standardBps: getPlatformFeeBps(),
    smallDonationBps: getSmallDonationFeeBps(),
    smallDonationThresholdCents: getSmallDonationThresholdCents()
  };
}

export function getOrgStripeAccountId(): string {
  const accountId = process.env.MVP_ORGANIZATION_STRIPE_ACCOUNT_ID;
  if (!accountId) {
    throw new Error(
      "MVP_ORGANIZATION_STRIPE_ACCOUNT_ID is not set. Complete Stripe " +
        "Connect onboarding for the org first."
    );
  }
  return accountId;
}
