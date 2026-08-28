function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  });
}

/**
 * The page's signature element: a court baseline with a ball marker at
 * the current percentage of goal. This isn't decorative — the marker's
 * position IS the progress number, drawn from the sport's own materials
 * (a line, a ball) instead of a generic progress bar or gradient stat.
 */
export function ProgressCourtLine({
  raisedCents,
  goalCents,
  donationCount
}: {
  raisedCents: number;
  goalCents: number | null;
  donationCount: number;
}) {
  const percent = goalCents ? Math.min(100, Math.round((raisedCents / goalCents) * 100)) : null;

  return (
    <div>
      {percent !== null ? (
        <div className="relative h-8">
          {/* the baseline itself */}
          <div className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded-full bg-court/15" />
          {/* filled portion, up to the marker */}
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-court transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
          {/* the ball marker — the one deliberate accent color on the page */}
          <div
            className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ball bg-white shadow-sm transition-[left] duration-700 ease-out motion-reduce:transition-none"
            style={{ left: `${percent}%` }}
            role="img"
            aria-label={`${percent}% of goal raised`}
          />
        </div>
      ) : (
        // No goal set for this participant — show the baseline as an
        // open track rather than faking a percentage against nothing.
        <div className="relative h-8">
          <div className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded-full bg-court/15" />
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-sm">
        <span className="text-court">{formatDollars(raisedCents)} raised</span>
        {goalCents && <span className="text-ink/40">of {formatDollars(goalCents)} goal</span>}
        <span className="text-ink/40">
          · {donationCount} donation{donationCount === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}
