import Link from "next/link";
import { getFeeSchedule } from "@/lib/config";
import { formatCents } from "@/lib/format";

export const metadata = {
  title: "Phoneathon — Fundraising, run by the team",
  description:
    "A phoneathon platform for school sports teams. Students call the people who already believe in them, donors give in under a minute, and the team keeps what agencies used to take."
};

const STEPS = [
  {
    n: "01",
    title: "Call",
    body: "Students call the people who already know them — from their own phone, in their own words."
  },
  {
    n: "02",
    title: "Give",
    body: "Donors give through a secure link in under a minute. No account, no app to install."
  },
  {
    n: "03",
    title: "Track",
    body: "A live leaderboard and message wall keep the whole team motivated as gifts come in."
  }
];

export default function Home() {
  const schedule = getFeeSchedule();
  const standardPct = schedule.standardBps / 100;
  const smallPct = schedule.smallDonationBps / 100;
  const thresholdLabel = formatCents(schedule.smallDonationThresholdCents);

  return (
    <main className="bg-paper">
      {/* Hero */}
      <section className="mx-auto max-w-3xl px-6 pb-20 pt-24 sm:pb-28 sm:pt-32">
        <p className="font-mono text-xs uppercase tracking-widest text-court">Team Phoneathon</p>

        <h1
          className="mt-5 max-w-xl font-display text-5xl font-medium leading-[1.05] text-ink sm:text-6xl"
          style={{ textWrap: "balance" }}
        >
          Fundraising, run by the team.
        </h1>

        <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/70" style={{ textWrap: "pretty" }}>
          Students do the calling. Donors give straight to the campaign. Only
          the first {thresholdLabel} of any gift carries our {smallPct}% fee —
          everything above that is just {standardPct}% — not the 50–80% left
          over after a traditional agency takes their cut.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="rounded-md bg-court px-5 py-3 text-sm font-medium text-white shadow-[0_1px_2px_rgba(23,36,28,0.15)] transition-[background-color,box-shadow,translate] hover:bg-court/90 hover:shadow-[0_4px_12px_rgba(23,36,28,0.18)] active:translate-y-px"
          >
            Log in
          </Link>
          <Link
            href="/fees"
            className="text-sm font-medium text-ink/70 underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink/40"
          >
            See how our fee works &rarr;
          </Link>
        </div>

        {/* Baseline motif — the same dashed-line-and-marker language as the
            donation page's progress track, echoed here as a quiet divider
            rather than reintroduced as a new decorative element. */}
        <div className="mt-16 flex items-center gap-3" aria-hidden="true">
          <span className="h-2 w-2 shrink-0 rounded-full bg-ball ring-4 ring-ball/20" />
          <span className="h-px flex-1 bg-[repeating-linear-gradient(to_right,rgba(23,36,28,0.16)_0,rgba(23,36,28,0.16)_6px,transparent_6px,transparent_12px)]" />
        </div>
      </section>

      {/* Scoreboard strip — real, sourced numbers, set in mono like every
          other numeric value in the app (the "scoreboard" motif from the
          donation page, not a decorative stat block). */}
      <section className="border-y border-ink/10 bg-white">
        <div className="mx-auto grid max-w-3xl grid-cols-1 divide-y divide-ink/10 px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            {
              value: `${standardPct}–${smallPct}%`,
              label: `Our fee — first ${thresholdLabel} at ${smallPct}%, rest at ${standardPct}%`
            },
            { value: "20–50%", label: "What agencies typically keep" },
            { value: "100%", label: "Moves through Stripe — we never hold it" }
          ].map((stat) => (
            <div key={stat.label} className="px-0 py-6 sm:px-8">
              <p className="font-mono text-2xl font-medium text-ink">{stat.value}</p>
              <p className="mt-1 text-sm text-ink/70">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-3xl px-6 py-20 sm:py-24">
        <h2 className="font-display text-2xl font-medium text-ink">How it works</h2>
        <ol className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step) => (
            <li key={step.n}>
              <p className="font-mono text-xs text-court">{step.n}</p>
              <p className="mt-2 font-display text-lg font-medium text-ink">{step.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Closing CTA band */}
      <section className="bg-court">
        <div className="mx-auto flex max-w-3xl flex-col items-start gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-sm font-display text-2xl font-medium leading-tight text-white">
            Ready to see your team's campaign?
          </p>
          <Link
            href="/login"
            className="shrink-0 rounded-md bg-white px-5 py-3 text-sm font-medium text-court shadow-[0_1px_2px_rgba(0,0,0,0.1)] transition-[background-color,box-shadow,translate] hover:bg-paper active:translate-y-px"
          >
            Log in to your dashboard
          </Link>
        </div>
      </section>

      <footer className="mx-auto max-w-3xl px-6 py-8">
        <p className="text-xs text-ink/70">Team Phoneathon</p>
      </footer>
    </main>
  );
}
