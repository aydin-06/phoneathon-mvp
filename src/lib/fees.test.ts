import { describe, it, expect } from "vitest";
import { platformFeeCents, netAmountCents } from "./fees";

const TEN_PCT = 1000; // basis points

describe("platformFeeCents", () => {
  it("takes 10% of round-dollar donations", () => {
    expect(platformFeeCents(100, TEN_PCT)).toBe(10); // $1.00 -> $0.10
    expect(platformFeeCents(2500, TEN_PCT)).toBe(250); // $25 -> $2.50
    expect(platformFeeCents(4000, TEN_PCT)).toBe(400);
    expect(platformFeeCents(10_000, TEN_PCT)).toBe(1000);
    expect(platformFeeCents(500_000, TEN_PCT)).toBe(50_000); // $5,000 cap
  });

  it("rounds half-up to the nearest cent (matching Stripe)", () => {
    expect(platformFeeCents(1001, TEN_PCT)).toBe(100); // 100.1 -> 100
    expect(platformFeeCents(1005, TEN_PCT)).toBe(101); // 100.5 -> 101
    expect(platformFeeCents(9999, TEN_PCT)).toBe(1000); // 999.9 -> 1000
    expect(platformFeeCents(333, TEN_PCT)).toBe(33); // 33.3 -> 33
    expect(platformFeeCents(12_345, TEN_PCT)).toBe(1235); // 1234.5 -> 1235
  });

  it("honors other fee rates", () => {
    expect(platformFeeCents(2500, 0)).toBe(0); // 0%
    expect(platformFeeCents(2500, 2000)).toBe(500); // 20%
    expect(platformFeeCents(2500, 1500)).toBe(375); // 15%
    expect(platformFeeCents(2500, 10_000)).toBe(2500); // 100% -> capped at the donation
  });

  it("clamps to [0, amount] and ignores junk input", () => {
    expect(platformFeeCents(2500, -500)).toBe(0); // negative bps
    expect(platformFeeCents(2500, 20_000)).toBe(2500); // >100% capped
    expect(platformFeeCents(0, TEN_PCT)).toBe(0);
    expect(platformFeeCents(-100, TEN_PCT)).toBe(0);
    expect(platformFeeCents(NaN, TEN_PCT)).toBe(0);
    expect(platformFeeCents(Infinity, TEN_PCT)).toBe(0);
  });

  it("fee + net always equals the donation, and both stay in range", () => {
    for (let cents = 100; cents <= 500_000; cents += 137) {
      for (const bps of [0, 250, 1000, 1750, 3000]) {
        const fee = platformFeeCents(cents, bps);
        const net = netAmountCents(cents, bps);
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
  it("is the donation minus the fee", () => {
    expect(netAmountCents(2500, TEN_PCT)).toBe(2250);
    expect(netAmountCents(4000, TEN_PCT)).toBe(3600);
    expect(netAmountCents(1005, TEN_PCT)).toBe(904); // 1005 - 101
  });
});
