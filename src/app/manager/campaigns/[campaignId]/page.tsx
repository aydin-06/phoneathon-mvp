import { redirect } from "next/navigation";
import { getCurrentAppUser, isManager } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getParticipantsForCampaign } from "@/lib/data/manager";
import { getMessageTemplates, getCampaignMessagesForModeration } from "@/lib/data/campaigns";
import { AddParticipantForm } from "./AddParticipantForm";
import { ActivateButton } from "./ActivateButton";
import { TemplateEditor } from "./TemplateEditor";
import { SportThemeSelector } from "./SportThemeSelector";
import { MessageModeration } from "./MessageModeration";

export default async function ManagerCampaignPage({
  params
}: {
  params: { campaignId: string };
}) {
  const appUser = await getCurrentAppUser();
  if (!appUser) redirect(`/login?redirectTo=/manager/campaigns/${params.campaignId}`);

  const { data: campaign, error } = await supabaseAdmin
    .from("campaigns")
    .select("id, name, slug, status, organization_id, goal_amount_cents, sport_theme")
    .eq("id", params.campaignId)
    .single();

  if (error || !campaign) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl">Campaign not found</h1>
      </main>
    );
  }

  if (!(await isManager(appUser.id, campaign.organization_id))) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl">Not authorized</h1>
      </main>
    );
  }

  const participants = await getParticipantsForCampaign(campaign.id);
  const templates = await getMessageTemplates(campaign.id);
  const donorMessages = await getCampaignMessagesForModeration(campaign.id);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl">{campaign.name}</h1>
          <p className="text-sm text-ink/50">Status: {campaign.status}</p>
        </div>
        {campaign.status === "draft" && (
          <ActivateButton campaignId={campaign.id} />
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span className="text-sm text-ink/50">Sport / activity:</span>
        <SportThemeSelector campaignId={campaign.id} currentTheme={campaign.sport_theme} />
      </div>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-medium text-ink/60">Roster</h2>
        <ul className="divide-y divide-black/5 rounded-lg border border-black/5 bg-white">
          {participants.length === 0 && (
            <li className="px-4 py-6 text-sm text-ink/50">No participants yet.</li>
          )}
          {participants.map((p: any) => (
            <li key={p.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="font-medium">{p.users?.full_name}</div>
                <div className="text-xs text-ink/50">{p.users?.email}</div>
              </div>
              <code className="text-xs text-ink/40">/donate/{p.slug}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-medium text-ink/60">Add a participant</h2>
        <AddParticipantForm campaignId={campaign.id} />
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-medium text-ink/60">Donor messages</h2>
        <p className="mb-3 text-xs text-ink/40">
          Everything donors chose to show publicly appears on the donation page wall.
          Hide anything inappropriate — the donor still sees their message went through.
        </p>
        <MessageModeration messages={donorMessages} />
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-medium text-ink/60">Text message scripts</h2>
        <p className="mb-3 text-xs text-ink/40">
          These are what pre-fill in a student's Messages app when they tap the text button
          on a contact — they review and send it themselves, nothing goes out automatically.
        </p>
        <TemplateEditor campaignId={campaign.id} initialTemplates={templates} />
      </section>
    </main>
  );
}
