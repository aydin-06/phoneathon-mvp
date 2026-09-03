import { notFound } from "next/navigation";
import { getActiveOrganizationId, getPlatformFeeBps } from "@/lib/config";
import {
  getParticipantBySlug,
  getLeaderboard,
  getPublicMessages
} from "@/lib/data/campaigns";
import { getSportTheme } from "@/lib/sportThemes";
import { DonationForm } from "./DonationForm";
import { Leaderboard } from "@/components/Leaderboard";
import { MessageWall } from "@/components/MessageWall";
import { ProgressTrack } from "@/components/ProgressTrack";

// The leaderboard, progress total, and message wall must reflect donations
// the moment the Stripe webhook records them. Without this, Next caches the
// Supabase reads indefinitely (default `force-cache` on fetch) and the page
// shows stale totals even on a full reload.
export const dynamic = "force-dynamic";

export default async function DonatePage({ params }: { params: { slug: string } }) {
  const organizationId = getActiveOrganizationId();

  const participant = await getParticipantBySlug(organizationId, params.slug);
  if (!participant) notFound();

  // Supabase's typed joins come back as arrays for nested relations even
  // when the relation is one-to-one via `!inner` — narrow it here.
  const campaign = Array.isArray(participant.campaigns)
    ? participant.campaigns[0]
    : participant.campaigns;

  // Public page: only live for an active campaign. Draft/completed/archived
  // campaigns 404 here even though the service-role read above would return
  // them (it bypasses the "active only" RLS policy).
  if (!campaign || (campaign as any).status !== "active") {
    notFound();
  }
  const participantName = Array.isArray(participant.users)
    ? participant.users[0]?.full_name
    : (participant.users as any)?.full_name;

  const theme = getSportTheme((campaign as any).sport_theme);

  const [leaderboard, messages] = await Promise.all([
    getLeaderboard(campaign.id),
    getPublicMessages(campaign.id)
  ]);

  const ownRow = leaderboard.find((row) => row.campaign_participant_id === participant.id);
  const raisedCents = ownRow?.total_raised_cents ?? 0;
  const donationCount = ownRow?.donation_count ?? 0;
  const goalCents = participant.individual_goal_cents ?? campaign.goal_amount_cents ?? null;

  return (
    <main
      className="mx-auto max-w-2xl px-6 py-16"
      style={{ "--accent": theme.primary } as React.CSSProperties}
    >
      <p className="font-mono text-xs uppercase tracking-widest" style={{ color: theme.primary }}>
        {campaign.name}
      </p>
      <h1 className="mt-2 font-display text-4xl font-medium leading-tight text-ink">
        Support {participantName}
      </h1>

      <div className="mt-8">
        <ProgressTrack
          theme={theme}
          raisedCents={raisedCents}
          goalCents={goalCents}
          donationCount={donationCount}
        />
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <DonationForm
          campaignId={campaign.id}
          campaignParticipantId={participant.id}
          feeBps={getPlatformFeeBps()}
        />

        <div className="space-y-8">
          <div>
            <h2 className="mb-2 font-mono text-xs uppercase tracking-widest text-ink/40">
              Leaderboard
            </h2>
            <Leaderboard rows={leaderboard} />
          </div>
          <div>
            <h2 className="mb-2 font-mono text-xs uppercase tracking-widest text-ink/40">
              Messages
            </h2>
            <MessageWall messages={messages} />
          </div>
        </div>
      </div>
    </main>
  );
}
