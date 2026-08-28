import type { SportTheme } from "@/lib/sportThemes";

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  });
}

/**
 * Every shape shares the same underlying logic: a marker at `left: {percent}%`
 * representing progress toward goal. Only the backdrop drawn behind that
 * marker differs per shape — this keeps the component tractable across 7
 * visual styles instead of needing bespoke path-following math for each.
 */
export function ProgressTrack({
  theme,
  raisedCents,
  goalCents,
  donationCount
}: {
  theme: SportTheme;
  raisedCents: number;
  goalCents: number | null;
  donationCount: number;
}) {
  const ratio = goalCents ? raisedCents / goalCents : null;
  const hasGoal = ratio !== null;
  const goalMet = ratio !== null && ratio >= 1;
  const displayPercent = ratio === null ? 0 : Math.min(100, Math.round(ratio * 100));
  const fundedPercent = ratio === null ? 0 : Math.round(ratio * 100);
  const overCents = goalCents ? Math.max(0, raisedCents - goalCents) : 0;

  return (
    <div className="relative">
      {goalMet && <GoalConfetti theme={theme} />}

      <TrackBackdrop theme={theme} percent={displayPercent} hasGoal={hasGoal} goalMet={goalMet} />

      {goalMet && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className="goal-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-widest text-white"
            style={{ backgroundColor: theme.primary }}
          >
            <span aria-hidden>🎉</span>
            Goal reached — {fundedPercent}% funded
          </span>
          {overCents > 0 && (
            <span className="font-mono text-xs text-ink/50">
              {formatDollars(overCents)} past goal
            </span>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-sm">
        <span style={{ color: theme.primary }}>{formatDollars(raisedCents)} raised</span>
        {goalCents && (
          <span className="text-ink/40">
            {goalMet ? "on a" : "of"} {formatDollars(goalCents)} goal
          </span>
        )}
        <span className="text-ink/40">
          · {donationCount} donation{donationCount === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}

const CONFETTI = [
  { left: "6%", delay: "0s" },
  { left: "16%", delay: ".5s" },
  { left: "27%", delay: ".15s" },
  { left: "38%", delay: ".8s" },
  { left: "48%", delay: ".35s" },
  { left: "59%", delay: ".65s" },
  { left: "70%", delay: ".1s" },
  { left: "81%", delay: ".95s" },
  { left: "91%", delay: ".45s" },
  { left: "12%", delay: "1.1s" },
  { left: "54%", delay: "1.3s" },
  { left: "77%", delay: "1.45s" }
];

/**
 * A short, contained confetti burst over the progress track when the goal
 * is met. Positions and delays are fixed (not random) so the server and
 * client render identically. Pieces are tinted from the sport theme.
 */
function GoalConfetti({ theme }: { theme: SportTheme }) {
  const colors = [theme.primary, theme.marker, theme.tint];
  return (
    <div
      className="pointer-events-none absolute -top-8 left-0 right-0 h-24 overflow-hidden"
      aria-hidden
    >
      {CONFETTI.map((c, i) => (
        <span
          key={i}
          className="goal-confetti absolute top-0 h-2 w-2 rounded-[1px]"
          style={{
            left: c.left,
            backgroundColor: colors[i % colors.length],
            animationDelay: c.delay
          }}
        />
      ))}
    </div>
  );
}

function Marker({
  theme,
  percent,
  top = "50%",
  goalMet = false
}: {
  theme: SportTheme;
  percent: number;
  top?: string;
  goalMet?: boolean;
}) {
  return (
    <div
      className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs shadow-sm transition-[left] duration-700 ease-out motion-reduce:transition-none${
        goalMet ? " goal-marker-glow" : ""
      }`}
      style={{
        left: `${percent}%`,
        top,
        border: `3px solid ${theme.marker}`,
        ...(goalMet ? ({ "--glow": theme.marker } as React.CSSProperties) : {})
      }}
      role="img"
      aria-label={goalMet ? "Goal reached" : `${percent}% of goal raised`}
    >
      {theme.glyph}
    </div>
  );
}

function TrackBackdrop({
  theme,
  percent,
  hasGoal,
  goalMet = false
}: {
  theme: SportTheme;
  percent: number;
  hasGoal: boolean;
  goalMet?: boolean;
}) {
  const fillWidth = hasGoal ? `${percent}%` : "0%";

  switch (theme.shape) {
    case "dashedLine":
      return (
        <div className="relative h-9">
          <div
            className="absolute top-1/2 h-0 w-full -translate-y-1/2 border-t-[3px] border-dashed"
            style={{ borderColor: theme.tint }}
          />
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: fillWidth, backgroundColor: theme.primary }}
          />
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );

    case "staff": {
      // Five parallel lines like a music staff; the marker (a note) sits
      // on the middle line and slides across all five.
      return (
        <div className="relative h-9">
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 space-y-[5px]">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-px w-full" style={{ backgroundColor: theme.tint }} />
            ))}
          </div>
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: fillWidth, backgroundColor: theme.primary }}
          />
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );
    }

    case "wave": {
      const clipId = "wave-clip";
      return (
        <div className="relative h-9">
          <svg
            viewBox="0 0 300 20"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M0,10 C 25,0 50,20 75,10 C 100,0 125,20 150,10 C 175,0 200,20 225,10 C 250,0 275,20 300,10"
              fill="none"
              stroke={theme.tint}
              strokeWidth={3}
            />
            {hasGoal && (
              <>
                <clipPath id={clipId}>
                  <rect x="0" y="0" width={`${percent}%`} height="20" />
                </clipPath>
                <path
                  d="M0,10 C 25,0 50,20 75,10 C 100,0 125,20 150,10 C 175,0 200,20 225,10 C 250,0 275,20 300,10"
                  fill="none"
                  stroke={theme.primary}
                  strokeWidth={3}
                  clipPath={`url(#${clipId})`}
                />
              </>
            )}
          </svg>
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );
    }

    case "diagonal":
      // Marker descends a slope as it moves right, like a ski run.
      return (
        <div className="relative h-16">
          <div
            className="absolute left-0 top-0 h-full w-full origin-top-left"
            style={{
              background: `linear-gradient(115deg, transparent calc(50% - 1.5px), ${theme.tint} calc(50% - 1.5px), ${theme.tint} calc(50% + 1.5px), transparent calc(50% + 1.5px))`
            }}
          />
          <div
            className="absolute left-0 top-0 h-full w-full origin-top-left transition-[clip-path] duration-700 ease-out motion-reduce:transition-none"
            style={{
              background: `linear-gradient(115deg, transparent calc(50% - 1.5px), ${theme.primary} calc(50% - 1.5px), ${theme.primary} calc(50% + 1.5px), transparent calc(50% + 1.5px))`,
              clipPath: hasGoal ? `inset(0 ${100 - percent}% 0 0)` : "inset(0 100% 0 0)"
            }}
          />
          {hasGoal && (
            <Marker theme={theme} percent={percent} top={`${percent}%`} goalMet={goalMet} />
          )}
        </div>
      );

    case "oval":
      // A faint stadium-track watermark behind a standard straight line —
      // reads as "the home stretch" rather than trying to bend the marker
      // around an actual oval path.
      return (
        <div className="relative h-12">
          <svg
            viewBox="0 0 300 48"
            className="absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <rect
              x="4"
              y="4"
              width="292"
              height="40"
              rx="20"
              fill="none"
              stroke={theme.tint}
              strokeWidth={3}
            />
          </svg>
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: fillWidth, backgroundColor: theme.primary }}
          />
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );

    case "curtain":
      return (
        <div className="relative h-14">
          <div
            className="absolute left-0 top-0 h-full w-1/4 rounded-br-3xl"
            style={{ backgroundColor: theme.tint }}
          />
          <div
            className="absolute right-0 top-0 h-full w-1/4 rounded-bl-3xl"
            style={{ backgroundColor: theme.tint }}
          />
          <div
            className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded-full"
            style={{ backgroundColor: theme.tint }}
          />
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: fillWidth, backgroundColor: theme.primary }}
          />
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );

    case "line":
    default:
      return (
        <div className="relative h-9">
          <div
            className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded-full"
            style={{ backgroundColor: theme.tint }}
          />
          <div
            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: fillWidth, backgroundColor: theme.primary }}
          />
          {theme.centerMark && (
            <div
              className="absolute top-1/2 h-4 w-[2px] -translate-x-1/2 -translate-y-1/2"
              style={{ left: "50%", backgroundColor: theme.marker }}
            />
          )}
          {hasGoal && <Marker theme={theme} percent={percent} goalMet={goalMet} />}
        </div>
      );
  }
}
