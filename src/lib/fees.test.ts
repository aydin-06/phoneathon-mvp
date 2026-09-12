import { describe, it, expect } from "vitest";
import { blendedFeeBps, feeBreakdown, platformFeeCents, netAmountCents, type FeeSchedule } from "./fees";

// First $20 at 20%, everything above that at 10%. Matches the live default
// in src/lib/config.ts (getFeeSchedule()).
const SCHEDULE: FeeSchedule = {
  standardBps: 1000,
  smallDonationBps: 2000,
  smallDonationThresholdCents: 2000
};

describe("feeBreakdown", () => {
  it("charges the whole donation at the small-donation rate when it's within the threshold", () => {
    expect(feeBreakdown(500, SCHEDULE)).toMatchObject({
      lowPortionCents: 500,
      lowFeeCents: 100, // $5 * 20%
      highPortionCents: 0,
      highFeeCents: 0,
      feeCents: 100,
      netCents: 400
    });
    expect(feeBreakdown(2000, SCHEDULE)).toMatchObject({
      lowPortionCents: 2000,
      lowFeeCents: 400, // exactly $20 -> still fully in the first bracket
      highPortionCents: 0,
      highFeeCents: 0,
      feeCents: 400,
      netCents: 1600
    });
  });

  it("splits a donation that crosses the threshold into both brackets", () => {
    // $25: first $20 at 20% ($4.00) + remaining $5 at 10% ($0.50) = $4.50
    expect(feeBreakdown(2500, SCHEDULE)).toMatchObject({
      lowPortionCents: 2000,
      lowFeeCents: 400,
      highPortionCents: 500,
      highFeeCents: 50,
      feeCents: 450,
      netCents: 2050
    });
    // $50: $4.00 + ($30 * 10% = $3.00) = $7.00
    expect(feeBreakdown(5000, SCHEDULE)).toMatchObject({
      lowFeeCents: 400,
      highFeeCents: 300,
      feeCents: 700,
      netCents: 4300
    });
  });

  it("never jumps to a worse rate for crossing the threshold by a small amount (no cliff)", () => {
    const atThreshold = feeBreakdown(2000, SCHEDULE).feeCents; // $4.00
    const oneCentOver = feeBreakdown(2001, SCHEDULE).feeCents; // $4.00 + (1 cent * 10%, rounds to 0)
    expect(oneCentOver).toBeGreaterThanOrEqual(atThreshold);
    expect(oneCentOver - atThreshold).toBeLessThanOrEqual(1); // at most a fraction of a cent difference, not doubling
  });
});

describe("platformFeeCents", () => {
  it("matches feeBreakdown's total", () => {
    expect(platformFeeCents(500, SCHEDULE)).toBe(100);
    expect(platformFeeCents(2500, SCHEDULE)).toBe(450);
    expect(platformFeeCents(5000, SCHEDULE)).toBe(700);
    expect(platformFeeCents(500_000, SCHEDULE)).toBe(400 + 49_800); // $20 bracket + 10% of the remaining $4,980
  });

  it("rounds each bracket half-up to the nearest cent (matching Stripe)", () => {
    // Entirely in the first bracket: 333 * 20% = 66.6 -> 67
    expect(platformFeeCents(333, SCHEDULE)).toBe(67);
    // Crosses the threshold: low = 2000*20% = 400 exact; high = 5 * 10% = 0.5 -> 1
    expect(platformFeeCents(2005, SCHEDULE)).toBe(401);
  });

  it("honors other schedules", () => {
    const flatZero: FeeSchedule = { standardBps: 0, smallDonationBps: 0, smallDonationThresholdCents: 2000 };
    expect(platformFeeCents(2500, flatZero)).toBe(0);

    const allSmall: FeeSchedule = {
      standardBps: 1000,
      smallDonationBps: 2000,
      smallDonationThresholdCents: 1_000_000 // everything falls in the first bracket
    };
    expect(platformFeeCents(500_000, allSmall)).toBe(100_000); // 20% even on a big gift

    const capped: FeeSchedule = { standardBps: 10_000, smallDonationBps: 10_000, smallDonationThresholdCents: 2000 };
    expect(platformFeeCents(2500, capped)).toBe(2500); // 100% -> capped at the donation
  });

  it("clamps to [0, amount] and ignores junk input", () => {
    const negativeBps: FeeSchedule = { ...SCHEDULE, standardBps: -500 };
    expect(platformFeeCents(2500, negativeBps)).toBeGreaterThanOrEqual(0);

    const overCapBps: FeeSchedule = { standardBps: 20_000, smallDonationBps: 20_000, smallDonationThresholdCents: 0 };
    expect(platformFeeCents(2500, overCapBps)).toBe(2500); // 200% -> still capped at the donation

    expect(platformFeeCents(0, SCHEDULE)).toBe(0);
    expect(platformFeeCents(-100, SCHEDULE)).toBe(0);
    expect(platformFeeCents(NaN, SCHEDULE)).toBe(0);
    expect(platformFeeCents(Infinity, SCHEDULE)).toBe(0);
  });

  it("fee + net always equals the donation, and both stay in range", () => {
    const schedules: FeeSchedule[] = [
      SCHEDULE,
      { standardBps: 0, smallDonationBps: 0, smallDonationThresholdCents: 2000 },
      { standardBps: 1750, smallDonationBps: 3000, smallDonationThresholdCents: 500 }
    ];
    for (let cents = 500; cents <= 500_000; cents += 137) {
      for (const schedule of schedules) {
        const fee = platformFeeCents(cents, schedule);
        const net = netAmountCents(cents, schedule);
        expect(fee + net).toBe(cents);
        expect(fee).toBeGreaterThanOrEqual(0);
        expect(fee).toBeLessThanOrEqual(cents);
        expect(Number.isInteger(fee)).toBe(true);
        expect(Number.isInteger(net)).toBe(true);
      }
    }
  });
});

describe("netAmountCents", () => {
  it("is the donation minus the (bracketed) fee", () => {
    expect(netAmountCents(500, SCHEDULE)).toBe(400); // $5 - $1 (20%)
    expect(netAmountCents(2500, SCHEDULE)).toBe(2050); // $25 - $4.50
    expect(netAmountCents(5000, SCHEDULE)).toBe(4300); // $50 - $7.00
  });
});

describe("blendedFeeBps", () => {
  it("equals the small-donation rate for a gift entirely within the threshold", () => {
    expect(blendedFeeBps(1000, SCHEDULE)).toBe(2000); // $10 -> $2 fee -> 20%
  });

  it("drifts toward the standard rate as the gift gets larger", () => {
    const bpsAt50 = blendedFeeBps(5000, SCHEDULE); // $50 -> $7 fee -> 14%
    const bpsAt500 = blendedFeeBps(50_000, SCHEDULE); // $500 -> much closer to 10%
    expect(bpsAt50).toBe(1400);
    expect(bpsAt500).toBeLessThan(bpsAt50);
    expect(bpsAt500).toBeGreaterThan(SCHEDULE.standardBps);
  });

  it("returns 0 for non-positive or invalid amounts", () => {
    expect(blendedFeeBps(0, SCHEDULE)).toBe(0);
    expect(blendedFeeBps(-100, SCHEDULE)).toBe(0);
    expect(blendedFeeBps(NaN, SCHEDULE)).toBe(0);
  });
});
