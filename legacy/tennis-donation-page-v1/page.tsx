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

export default async function DonatePage({ params }: { params: { slug: string } }) {
  const organizationId = getActiveOrganizationId();
  const participant = await getParticipantBySlug(organizationId, params.slug);

  // Supabase's typed joins come back as arrays for nested relations even
  // when the relation is one-to-one via `!inner` — narrow it here.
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
    <main className="mx-auto max-w-2xl px-6 py-16">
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
