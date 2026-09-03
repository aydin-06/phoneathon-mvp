import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAppUser, isManager } from "@/lib/auth";
import { getActiveOrganizationId } from "@/lib/config";
import { getCampaignsForManager } from "@/lib/data/manager";
import { pluralize } from "@/lib/format";

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export default async function ManagerHomePage() {
  const appUser = await getCurrentAppUser();
  if (!appUser) redirect("/login?redirectTo=/manager");

  const organizationId = getActiveOrganizationId();
  if (!(await isManager(appUser.id, organizationId))) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl">Not authorized</h1>
        <p className="mt-2 text-sm text-ink/60">This dashboard is for managers only.</p>
      </main>
    );
  }

  const campaigns = await getCampaignsForManager(appUser.id, organizationId);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl">Your campaigns</h1>
        <Link
          href="/manager/campaigns/new"
          className="rounded-md bg-court px-3 py-1.5 text-sm font-medium text-white"
        >
          New campaign
        </Link>
      </div>

      <ul className="mt-6 divide-y divide-black/5 rounded-lg border border-black/5 bg-white">
        {campaigns.length === 0 && (
          <li className="px-4 py-6 text-sm text-ink/50">
            No campaigns yet — create your first one.
          </li>
        )}
        {campaigns.map((c) => (
          <li key={c.campaign_id} className="flex items-center justify-between px-4 py-3">
            <div>
              <Link
                href={`/manager/campaigns/${c.campaign_id}`}
                className="font-medium hover:underline"
              >
                {c.campaign_name}
              </Link>
              <div className="text-xs text-ink/50">
                {c.campaign_status} · {pluralize(c.total_participants, "participant")}
              </div>
            </div>
            <div className="text-right">
              <div className="font-medium text-court">{formatDollars(c.total_raised_cents)}</div>
              {c.goal_amount_cents && (
                <div className="text-xs text-ink/40">
                  of {formatDollars(c.goal_amount_cents)} goal
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
