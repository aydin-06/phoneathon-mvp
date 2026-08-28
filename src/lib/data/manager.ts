import { supabaseAdmin } from "@/lib/supabase/server";

export async function getCampaignsForManager(appUserId: string, organizationId: string) {
  const { data, error } = await supabaseAdmin
    .from("campaign_totals")
    .select("*")
    .eq("organization_id", organizationId)
    .order("campaign_name", { ascending: true });

  if (error) throw error;
  return data;
}

export async function getAllCampaignsForPlatformAdmin() {
  const { data, error } = await supabaseAdmin
    .from("campaign_totals")
    .select("*")
    .order("total_raised_cents", { ascending: false });

  if (error) throw error;
  return data;
}

export async function createCampaign(input: {
  organizationId: string;
  name: string;
  slug: string;
  description?: string;
  goalAmountCents?: number;
  sportTheme?: string;
}) {
  const { data, error } = await supabaseAdmin
    .from("campaigns")
    .insert({
      organization_id: input.organizationId,
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      goal_amount_cents: input.goalAmountCents ?? null,
      sport_theme: input.sportTheme ?? "tennis",
      status: "draft"
    })
    .select()
    .single();

  if (error) throw error;

  // Seed sensible default message templates so a manager isn't starting
  // from a blank text box — they can edit these afterward.
  await supabaseAdmin.from("message_templates").insert([
    {
      campaign_id: data.id,
      stage: "initial",
      body: "Hi {{contact_name}}! It's {{participant_name}} — I'm fundraising for {{campaign_name}} and would love your support: {{donation_link}}"
    },
    {
      campaign_id: data.id,
      stage: "follow_up",
      body: "Hi {{contact_name}}, just following up on {{campaign_name}} in case you missed it! Here's the link if you're able to help: {{donation_link}}"
    },
    {
      campaign_id: data.id,
      stage: "thank_you",
      body: "Thank you so much {{contact_name}} for supporting {{campaign_name}}!"
    }
  ]);

  return data;
}

export async function getParticipantsForCampaign(campaignId: string) {
  const { data, error } = await supabaseAdmin
    .from("campaign_participants")
    .select("id, slug, individual_goal_cents, users ( id, full_name, email )")
    .eq("campaign_id", campaignId);

  if (error) throw error;
  return data;
}

/**
 * Adds a student to a campaign. If no `users` row exists for this email
 * yet, creates one (unlinked to any auth account until they log in —
 * the auth trigger's ON CONFLICT-by-email links it automatically then).
 */
export async function addParticipantToCampaign(input: {
  campaignId: string;
  organizationId: string;
  studentEmail: string;
  studentName: string;
  slug: string;
  individualGoalCents?: number;
}) {
  let { data: user } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("email", input.studentEmail)
    .maybeSingle();

  if (!user) {
    const { data: newUser, error: createUserError } = await supabaseAdmin
      .from("users")
      .insert({ email: input.studentEmail, full_name: input.studentName })
      .select("id")
      .single();
    if (createUserError) throw createUserError;
    user = newUser;
  }

  await supabaseAdmin
    .from("memberships")
    .upsert(
      { user_id: user.id, organization_id: input.organizationId, role: "student" },
      { onConflict: "user_id,organization_id", ignoreDuplicates: true }
    );

  const { data: participant, error } = await supabaseAdmin
    .from("campaign_participants")
    .insert({
      campaign_id: input.campaignId,
      user_id: user.id,
      slug: input.slug,
      individual_goal_cents: input.individualGoalCents ?? null
    })
    .select()
    .single();

  if (error) throw error;
  return participant;
}
