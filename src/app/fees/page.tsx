import Link from "next/link";
import { getFeeSchedule } from "@/lib/config";
import { blendedFeeBps, feeBreakdown, type FeeSchedule } from "@/lib/fees";
import { formatBpsPercent, formatCents } from "@/lib/format";

export const metadata = {
  title: "Our processing fee — Phoneathon",
  description:
    "Why the first $20 of every gift carries a 20% processing fee and everything after that is only 10% — and how it still beats the 20–50% traditional phone-a-thon agencies take."
};

// One sample entirely within the first bracket, one that spans both, so
// the marginal calculation is shown with real numbers, not just described.
const SMALL_SAMPLE_CENTS = 1500; // $15 gift — under the threshold
const LARGER_SAMPLE_CENTS = 5000; // $50 gift — crosses the threshold

function sample(amountCents: number, schedule: FeeSchedule) {
  const breakdown = feeBreakdown(amountCents, schedule);
  return {
    amount: formatCents(amountCents),
    ...breakdown,
    blendedPct: formatBpsPercent(blendedFeeBps(amountCents, schedule))
  };
}

export default function FeesPage() {
  const schedule = getFeeSchedule();
  const thresholdLabel = formatCents(schedule.smallDonationThresholdCents);
  const small = sample(SMALL_SAMPLE_CENTS, schedule);
  const larger = sample(LARGER_SAMPLE_CENTS, schedule);

  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-ink">
      <h1 className="font-display text-3xl font-medium leading-tight">Our processing fee</h1>

      <p className="mt-4 text-ink/70">
        Traditional phone-a-thon companies — the ones that run the calling for you — typically keep{" "}
        <strong>20–50%</strong> of everything raised. When we looked at what that actually costs to
        justify, it was clear it was way more than anyone needed to take. So we built something
        that keeps far more of every gift with the team it's for.
      </p>

      <p className="mt-4 text-ink/70">
        To do that and still stay economical, our fee works in two brackets: the first{" "}
        {thresholdLabel} of every gift carries a {formatBpsPercent(schedule.smallDonationBps)} fee,
        and only the amount above {thresholdLabel} carries the lower{" "}
        {formatBpsPercent(schedule.standardBps)} fee. Small gifts cost close to the same amount to
        process as large ones — card network fees, fraud checks, payout handling are mostly flat
        per transaction — so that first bracket recovers that cost on every gift, small or large.
        Because it's a bracket and not a cliff, a gift never jumps to a worse rate just for crossing{" "}
        {thresholdLabel} — only the part above it is ever charged the higher rate.
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <p className="font-mono text-xs uppercase tracking-widest text-ink/40">
            On a {small.amount} gift (entirely within the first {thresholdLabel})
          </p>
          <div className="mt-3 space-y-1.5 font-mono text-sm">
            <div className="flex justify-between">
              <span>Goes to the campaign</span>
              <span className="font-medium text-court">{formatCents(small.netCents)}</span>
            </div>
            <div className="flex justify-between text-ink/60">
              <span>Processing fee ({small.blendedPct})</span>
              <span>{formatCents(small.feeCents)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <p className="font-mono text-xs uppercase tracking-widest text-ink/40">
            On a {larger.amount} gift (crosses the {thresholdLabel} bracket)
          </p>
          <div className="mt-3 space-y-1.5 font-mono text-sm">
            <div className="flex justify-between text-ink/60">
              <span>
                First {formatCents(larger.lowPortionCents)} ({formatBpsPercent(schedule.smallDonationBps)})
              </span>
              <span>{formatCents(larger.lowFeeCents)}</span>
            </div>
            <div className="flex justify-between text-ink/60">
              <span>
                Remaining {formatCents(larger.highPortionCents)} ({formatBpsPercent(schedule.standardBps)})
              </span>
              <span>{formatCents(larger.highFeeCents)}</span>
            </div>
            <div className="flex justify-between border-t border-ink/10 pt-1.5">
              <span>Goes to the campaign</span>
              <span className="font-medium text-court">{formatCents(larger.netCents)}</span>
            </div>
            <div className="flex justify-between text-ink/60">
              <span>Total processing fee ({larger.blendedPct} blended)</span>
              <span>{formatCents(larger.feeCents)}</span>
            </div>
          </div>
        </div>
      </div>

      <h2 className="mt-10 font-display text-xl font-medium">How that compares</h2>
      <p className="mt-3 text-ink/70">
        On that same {larger.amount} gift, a traditional phone-a-thon agency keeping 20–50% would
        leave the team with {formatCents(LARGER_SAMPLE_CENTS * 0.5)}–
        {formatCents(LARGER_SAMPLE_CENTS * 0.8)} — instead of {formatCents(larger.netCents)}. And
        the bigger a gift gets, the closer our blended rate drifts toward{" "}
        {formatBpsPercent(schedule.standardBps)}, since that first-bracket fee stays the same fixed
        amount no matter how large the gift is.
      </p>
      <p className="mt-3 text-ink/70">
        The students still make their own calls and send their own texts from their own phones —
        the same as a traditional phone-a-thon. We just don't take a fifth to a half of the result
        for it.
      </p>

      <p className="mt-10 text-sm">
        <Link href="/" className="text-court underline underline-offset-2">
          &larr; Back
        </Link>
      </p>
    </main>
  );
}
