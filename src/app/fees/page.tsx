import Link from "next/link";
import { getPlatformFeeBps } from "@/lib/config";
import { platformFeeCents, netAmountCents } from "@/lib/fees";
import { formatBpsPercent, formatCents } from "@/lib/format";

export const metadata = {
  title: "Our fee — Phoneathon",
  description:
    "We keep 10% of what's raised. Traditional phone-a-thon companies typically keep 20–50%."
};

const SAMPLE_CENTS = 5000; // $50 gift

export default function FeesPage() {
  const bps = getPlatformFeeBps();
  const ourFee = platformFeeCents(SAMPLE_CENTS, bps);
  const ourNet = netAmountCents(SAMPLE_CENTS, bps);

  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-ink">
      <h1 className="font-display text-3xl font-medium leading-tight">Where your donation goes</h1>

      <p className="mt-4 text-ink/70">
        A {formatBpsPercent(bps)} processing fee is taken from each donation. It covers running
        the platform, moving the money securely through Stripe, and keeping the tools free for the
        team to use. Everything else goes straight to the campaign.
      </p>

      <div className="mt-8 rounded-xl border border-ink/10 bg-white p-5">
        <p className="font-mono text-xs uppercase tracking-widest text-ink/40">
          On a {formatCents(SAMPLE_CENTS)} gift
        </p>
        <div className="mt-3 space-y-1.5 font-mono text-sm">
          <div className="flex justify-between">
            <span>Goes to the campaign</span>
            <span className="font-medium text-court">{formatCents(ourNet)}</span>
          </div>
          <div className="flex justify-between text-ink/60">
            <span>Processing fee ({formatBpsPercent(bps)})</span>
            <span>{formatCents(ourFee)}</span>
          </div>
        </div>
      </div>

      <h2 className="mt-10 font-display text-xl font-medium">How that compares</h2>
      <p className="mt-3 text-ink/70">
        Traditional phone-a-thon companies — the ones that run the calling for you — typically keep{" "}
        <strong>20–50%</strong> of everything raised. On that same {formatCents(SAMPLE_CENTS)} gift,
        that's {formatCents(SAMPLE_CENTS * 0.5)}–{formatCents(SAMPLE_CENTS * 0.8)} reaching the team
        instead of {formatCents(ourNet)}.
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
