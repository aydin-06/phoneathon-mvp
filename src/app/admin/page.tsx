import { redirect } from "next/navigation";
import { getCurrentAppUser } from "@/lib/auth";
import { getAllCampaignsForPlatformAdmin } from "@/lib/data/manager";

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export default async function AdminDashboardPage() {
  const appUser = await getCurrentAppUser();
  if (!appUser) redirect("/login?redirectTo=/admin");

  // Explicit check here, not just RLS: this page uses the service-role
  // client for the query below (see getAllCampaignsForPlatformAdmin),
  // which bypasses RLS entirely — so this check is the only thing
  // actually protecting the page.
  if (!appUser.is_platform_admin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-display text-2xl">Not authorized</h1>
        <p className="mt-2 text-sm text-ink/60">This dashboard is for platform admins only.</p>
      </main>
    );
  }

  const campaigns = await getAllCampaignsForPlatformAdmin();

  const totalRaised = campaigns.reduce((sum, c) => sum + c.total_raised_cents, 0);
  const totalFees = campaigns.reduce((sum, c) => sum + c.total_platform_fees_cents, 0);
  const activeCount = campaigns.filter((c) => c.campaign_status === "active").length;

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-2xl">Platform overview</h1>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-black/5 bg-white p-4">
          <div className="text-xs text-ink/50">Total raised</div>
          <div className="mt-1 text-xl font-medium text-court">{formatDollars(totalRaised)}</div>
        </div>
        <div className="rounded-lg border border-black/5 bg-white p-4">
          <div className="text-xs text-ink/50">Platform fees earned</div>
          <div className="mt-1 text-xl font-medium">{formatDollars(totalFees)}</div>
        </div>
        <div className="rounded-lg border border-black/5 bg-white p-4">
          <div className="text-xs text-ink/50">Active campaigns</div>
          <div className="mt-1 text-xl font-medium">{activeCount}</div>
        </div>
      </div>

      <table className="mt-8 w-full text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left text-ink/50">
            <th className="py-2 font-medium">Campaign</th>
            <th className="py-2 font-medium">Organization</th>
            <th className="py-2 font-medium">Status</th>
            <th className="py-2 text-right font-medium">Raised</th>
            <th className="py-2 text-right font-medium">Participants</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <tr key={c.campaign_id} className="border-b border-black/5">
              <td className="py-2">{c.campaign_name}</td>
              <td className="py-2 text-ink/60">{c.organization_name}</td>
              <td className="py-2 text-ink/60">{c.campaign_status}</td>
              <td className="py-2 text-right text-court">{formatDollars(c.total_raised_cents)}</td>
              <td className="py-2 text-right">{c.total_participants}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
