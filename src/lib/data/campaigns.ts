import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Resolve a participant by their public slug within an org. Returns null
 * when no such participant exists — callers turn that into a 404, not a
 * 500.
 *
 * New participant slugs are generated unique per-org (see
 * `addParticipantToCampaign`), so this is normally a single row. If a
 * legacy collision exists (slugs were only unique per-campaign before),
 * prefer the row whose campaign is active so the public donation link
 * stays live, rather than throwing.
 */
export async function getParticipantBySlug(
  organizationId: string,
  participantSlug: string
) {
  // Joins through campaigns to keep the lookup organization-scoped even
  // though campaign_participants doesn't store organization_id directly —
  // this is the query that will need an index review once you're at scale
  // with many orgs, but is correct as written.
  const { data, error } = await supabaseAdmin
    .from("campaign_participants")
    .select(
      `
      id,
      slug,
      user_id,
      individual_goal_cents,
      users ( full_name ),
      campaigns!inner ( id, name, slug, organization_id, goal_amount_cents, status, sport_theme )
    `
    )
    .eq("slug", participantSlug)
    .eq("campaigns.organization_id", organizationId);

  if (error) throw error;
  if (!data || data.length === 0) return null;
  if (data.length === 1) return data[0];

  const active = data.find((row) => {
    const campaign = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
    return (campaign as { status?: string } | undefined)?.status === "active";
  });
  return active ?? data[0];
}

/**
 * Look up a participant by id for the post-checkout thank-you page and the
 * donation receipt email: their slug (to link back to the right donation
 * page), the parent campaign's name and sport theme (to theme the thank-you
 * page), and the owning organization's name (shown on the receipt). Uses
 * `maybeSingle()` so an unknown id returns null instead of throwing.
 */
export async function getParticipantForReceipt(participantId: string) {
  const { data, error } = await supabaseAdmin
    .from("campaign_participants")
    .select(
      `
      slug,
      users ( full_name ),
      campaigns!inner ( name, sport_theme, organizations ( name ) )
    `
    )
    .eq("id", participantId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * The organization a campaign belongs to, or null if there's no such
 * campaign. Write endpoints authorize against *this* org, not the env org,
 * so the check stays correct once one deployment serves more than one.
 */
export async function getCampaignOrganizationId(campaignId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("campaigns")
    .select("organization_id")
    .eq("id", campaignId)
    .maybeSingle();

  if (error) throw error;
  return data?.organization_id ?? null;
}

export async function getLeaderboard(campaignId: string) {
  const { data, error } = await supabaseAdmin
    .from("campaign_leaderboard")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("total_raised_cents", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getPublicMessages(campaignId: string, limit = 25) {
  const { data, error } = await supabaseAdmin
    .from("donations")
    .select("donor_name, amount_cents, message, created_at")
    .eq("campaign_id", campaignId)
    .eq("status", "succeeded")
    .eq("message_is_public", true)
    .eq("message_hidden_by_manager", false)
    // Drop messages from disputed donations (a full refund already flips
    // status away from 'succeeded'); a won dispute keeps the message.
    .or("dispute_status.is.null,dispute_status.eq.won")
    .not("message", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
}

/**
 * Every donation with a message for a campaign — public and hidden alike —
 * for the manager's moderation view. `message_is_public` is the donor's
 * own choice (shown as context, not editable); `message_hidden_by_manager`
 * is what the Hide/Show button toggles.
 */
export async function getCampaignMessagesForModeration(campaignId: string, limit = 100) {
  const { data, error } = await supabaseAdmin
    .from("donations")
    .select(
      "id, donor_name, amount_cents, message, created_at, message_is_public, message_hidden_by_manager"
    )
    .eq("campaign_id", campaignId)
    .eq("status", "succeeded")
    .not("message", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
}

/**
 * Every campaign_participants row for a user, newest first, with the
 * parent campaign's status. Used by the `/dashboard` index to send a
 * logged-in student straight to their most recent call list.
 */
export async function getParticipantsForUser(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("campaign_participants")
    .select("slug, created_at, campaigns!inner ( status )")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getContactsForParticipant(participantId: string) {
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .select("*")
    .eq("campaign_participant_id", participantId)
    .order("call_status", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return data;
}

export async function getMessageTemplates(campaignId: string) {
  const { data, error } = await supabaseAdmin
    .from("message_templates")
    .select("stage, body")
    .eq("campaign_id", campaignId);

  if (error) throw error;

  // Return as a stage -> body map, which is how the UI actually wants it.
  const map: Record<string, string> = {};
  for (const row of data) map[row.stage] = row.body;
  return map;
}
