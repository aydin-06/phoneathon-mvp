/**
 * The platform's cut of a donation. This is money math — it has one
 * implementation and it is tested (see fees.test.ts). Everything is integer
 * cents; never introduce a float currency value.
 */

/**
 * Platform fee in cents for a donation of `amountCents`, at `bps` basis
 * points (1000 = 10.00%). Rounds half-up to the nearest cent — the same
 * rounding Stripe applies when it computes `application_fee_amount`, so the
 * value we send and the value Stripe records agree.
 */
export function platformFeeCents(amountCents: number, bps: number): number {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return 0;
  const fee = Math.round((amountCents * bps) / 10000);
  // Never take more than the donation itself, and never a negative fee.
  return Math.min(Math.max(fee, 0), amountCents);
}

/** What the organization receives after the platform fee, in cents. */
export function netAmountCents(amountCents: number, bps: number): number {
  return amountCents - platformFeeCents(amountCents, bps);
}
