import { notFound, redirect } from "next/navigation";
import { getActiveOrganizationId } from "@/lib/config";
import {
  getParticipantBySlug,
  getContactsForParticipant,
  getMessageTemplates
} from "@/lib/data/campaigns";
import { getCurrentAppUser, isManager } from "@/lib/auth";
import { ContactList } from "./ContactList";
import { AddContacts } from "./AddContacts";

export default async function DashboardPage({ params }: { params: { slug: string } }) {
  const appUser = await getCurrentAppUser();
  if (!appUser) redirect(`/login?redirectTo=/dashboard/${params.slug}`);

  const organizationId = getActiveOrganizationId();
  const participant = await getParticipantBySlug(organizationId, params.slug);
  if (!participant) notFound();

  // Authorization check beyond RLS: only the student themselves, or a
  // manager for this org, can view this call list.
  const isOwner = participant.user_id === appUser!.id;
  const isManagerOrAdmin = isOwner ? true : await isManager(appUser!.id, organizationId);
  if (!isOwner && !isManagerOrAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl">Not authorized</h1>
        <p className="mt-2 text-sm text-ink/60">
          You don't have access to this dashboard.
        </p>
      </main>
    );
  }

  const campaign = Array.isArray(participant.campaigns)
    ? participant.campaigns[0]
    : (participant.campaigns as any);
  const participantName = Array.isArray(participant.users)
    ? participant.users[0]?.full_name
    : (participant.users as any)?.full_name;

  const [contacts, templates] = await Promise.all([
    getContactsForParticipant(participant.id),
    getMessageTemplates(campaign.id)
  ]);

  const donationLink = `${process.env.NEXT_PUBLIC_SITE_URL}/donate/${participant.slug}`;

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="font-display text-2xl">Your call list</h1>
      <p className="mt-1 text-sm text-ink/60">
        Share your link:{" "}
        <code className="rounded bg-black/5 px-1.5 py-0.5">/donate/{participant.slug}</code>
      </p>
      <p className="mt-1 text-xs text-ink/40">
        Tap the phone or message button on any contact — this opens your own
        phone's dialer or Messages app. Nothing is called or sent by the app itself.
      </p>

      <div className="mt-6">
        <AddContacts participantSlug={participant.slug} />
      </div>

      <div className="mt-6">
        <ContactList
          key={contacts.length}
          initialContacts={contacts}
          templates={templates}
          participantName={participantName}
          campaignName={campaign.name}
          donationLink={donationLink}
        />
      </div>
    </main>
  );
}
