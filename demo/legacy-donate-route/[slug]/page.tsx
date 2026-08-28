/**
 * DEMO-ONLY route. A running copy of the preserved v1 tennis-only donation
 * page (legacy/tennis-donation-page-v1/) so it can be viewed side by side
 * with the current multi-sport /donate/[slug] page. Not linked from
 * anywhere in the app; safe to delete.
 */
import { getActiveOrganizationId } from "@/lib/config";
import {
  getParticipantBySlug,
  getLeaderboard,
  getPublicMessages
} from "@/lib/data/campaigns";
import { DonationForm } from "./DonationForm";
import { Leaderboard } from "@/components/Leaderboard";
import { MessageWall } from "@/components/MessageWall";
import { ProgressCourtLine } from "@/components/ProgressCourtLine";

export default async function LegacyDonatePage({ params }: { params: { slug: string } }) {
  const organizationId = getActiveOrganizationId();
  const participant = await getParticipantBySlug(organizationId, params.slug);

  const campaign = Array.isArray(participant.campaigns)
    ? participant.campaigns[0]
    : participant.campaigns;
  const participantName = Array.isArray(participant.users)
    ? participant.users[0]?.full_name
    : (participant.users as any)?.full_name;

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
      style={{ "--accent": "#2B4C36" } as React.CSSProperties}
    >
      <p className="font-mono text-xs uppercase tracking-widest text-court/70">
        {campaign.name}
      </p>
      <h1 className="mt-2 font-display text-4xl font-medium leading-tight text-ink">
        Support {participantName}
      </h1>

      <div className="mt-8">
        <ProgressCourtLine
          raisedCents={raisedCents}
          goalCents={goalCents}
          donationCount={donationCount}
        />
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <DonationForm campaignId={campaign.id} campaignParticipantId={participant.id} />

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
