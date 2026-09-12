/**
 * The platform's cut of a donation. This is money math — it has one
 * implementation and it is tested (see fees.test.ts). Everything is integer
 * cents; never introduce a float currency value.
 *
 * The fee is a marginal/bracket calculation, not flat and not a cliff: the
 * first `smallDonationThresholdCents` of every donation is charged at
 * `smallDonationBps`, and only the amount above that is charged at the
 * lower `standardBps`. A small gift's processing cost (card fees, fraud
 * checks, payout handling) is close to flat regardless of size, so the
 * first bracket recovers that cost on every donation, small or large — but
 * because it's marginal, crossing the threshold by one cent only changes
 * the fee on that one cent, never the whole donation. See `/fees` for the
 * donor-facing explanation.
 */

export type FeeSchedule = {
  standardBps: number;
  smallDonationBps: number;
  smallDonationThresholdCents: number;
};

export type FeeBreakdown = {
  /** The portion of the donation charged at smallDonationBps (≤ threshold). */
  lowPortionCents: number;
  lowFeeCents: number;
  /** The portion of the donation charged at standardBps (amount above the threshold). */
  highPortionCents: number;
  highFeeCents: number;
  feeCents: number;
  netCents: number;
};

const EMPTY_BREAKDOWN: FeeBreakdown = {
  lowPortionCents: 0,
  lowFeeCents: 0,
  highPortionCents: 0,
  highFeeCents: 0,
  feeCents: 0,
  netCents: 0
};

/**
 * The full per-bracket breakdown for a donation of `amountCents` under
 * `schedule`. Each bracket's fee is rounded half-up independently (the
 * same rounding Stripe applies to `application_fee_amount`), then summed —
 * this keeps every intermediate value an exact integer number of cents.
 */
export function feeBreakdown(amountCents: number, schedule: FeeSchedule): FeeBreakdown {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return EMPTY_BREAKDOWN;

  const threshold = Math.max(schedule.smallDonationThresholdCents, 0);
  const lowPortionCents = Math.min(amountCents, threshold);
  const highPortionCents = Math.max(amountCents - threshold, 0);

  const lowFeeCents = Math.round((lowPortionCents * schedule.smallDonationBps) / 10000);
  const highFeeCents = Math.round((highPortionCents * schedule.standardBps) / 10000);

  // Never take more than the donation itself, and never a negative fee.
  const feeCents = Math.min(Math.max(lowFeeCents + highFeeCents, 0), amountCents);

  return { lowPortionCents, lowFeeCents, highPortionCents, highFeeCents, feeCents, netCents: amountCents - feeCents };
}

/** Platform fee in cents for a donation of `amountCents`, under `schedule`. */
export function platformFeeCents(amountCents: number, schedule: FeeSchedule): number {
  return feeBreakdown(amountCents, schedule).feeCents;
}

/** What the organization receives after the platform fee, in cents. */
export function netAmountCents(amountCents: number, schedule: FeeSchedule): number {
  return amountCents - platformFeeCents(amountCents, schedule);
}

/**
 * The fee as a percentage of the donation, in basis points, for display
 * only (e.g. "processing fee (14%)"). Above the threshold this is a blend
 * of both brackets, not a single configured rate — use feeBreakdown() to
 * show the actual per-bracket amounts instead of just this summary number.
 */
export function blendedFeeBps(amountCents: number, schedule: FeeSchedule): number {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return 0;
  return Math.round((platformFeeCents(amountCents, schedule) / amountCents) * 10000);
}
