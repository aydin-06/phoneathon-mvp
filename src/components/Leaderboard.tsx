import { pluralize } from "@/lib/format";

type LeaderboardRow = {
  campaign_participant_id: string;
  participant_name: string;
  participant_slug: string;
  total_raised_cents: number;
  donation_count: number;
};

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function Leaderboard({ rows }: { rows: LeaderboardRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-ink/50">No donations yet — be the first.</p>;
  }

  return (
    <ol className="divide-y divide-ink/5 rounded-xl border border-ink/5 bg-white">
      {rows.map((row, i) => (
        <li key={row.campaign_participant_id} className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="w-5 font-mono text-sm text-ink/30">{i + 1}</span>
            <span className="text-sm font-medium">{row.participant_name}</span>
          </div>
          <div className="text-right">
            <div className="font-mono text-sm font-medium text-[var(--accent)]">
              {formatDollars(row.total_raised_cents)}
            </div>
            <div className="font-mono text-xs text-ink/35">{pluralize(row.donation_count, "donation")}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
