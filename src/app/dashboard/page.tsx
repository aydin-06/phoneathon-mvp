import { redirect } from "next/navigation";
import { getCurrentAppUser, isManager } from "@/lib/auth";
import { getActiveOrganizationId } from "@/lib/config";
import { getParticipantsForUser } from "@/lib/data/campaigns";

// Index landing for a logged-in user hitting `/dashboard` with no slug
// (e.g. straight after OAuth). Sends a student to their most recent call
// list, a manager to `/manager`, and shows a friendly note otherwise.
export default async function DashboardIndexPage() {
  const appUser = await getCurrentAppUser();
  if (!appUser) redirect("/login?redirectTo=/dashboard");

  const participations = await getParticipantsForUser(appUser.id);
  if (participations.length > 0) {
    redirect(`/dashboard/${participations[0].slug}`);
  }

  if (await isManager(appUser.id, getActiveOrganizationId())) {
    redirect("/manager");
  }

  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-display text-2xl">Nothing here yet</h1>
      <p className="mt-2 text-sm text-ink/60">
        You're signed in, but you're not on any campaign roster yet. Ask your
        coach or team manager to add you, then check back.
      </p>
    </main>
  );
}
