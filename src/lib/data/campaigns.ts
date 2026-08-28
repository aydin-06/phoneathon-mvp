import { supabaseAdmin } from "@/lib/supabase/server";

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
    .eq("campaigns.organization_id", organizationId)
    .single();

  if (error) throw error;
  return data;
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
