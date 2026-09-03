import { supabaseAdmin } from "@/lib/supabase/server";
import { uniqueSlug } from "@/lib/slug";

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
  description?: string;
  goalAmountCents?: number;
  sportTheme?: string;
}) {
  // Campaign slugs are unique per organization (schema: unique
  // (organization_id, slug)). Generate one that doesn't collide rather
  // than letting a duplicate name surface as a raw DB error.
  const { data: existingCampaigns } = await supabaseAdmin
    .from("campaigns")
    .select("slug")
    .eq("organization_id", input.organizationId);
  const slug = uniqueSlug(
    input.name,
    (existingCampaigns ?? []).map((c) => c.slug),
    "campaign"
  );

  const { data, error } = await supabaseAdmin
    .from("campaigns")
    .insert({
      organization_id: input.organizationId,
      name: input.name,
      slug,
      description: input.description ?? null,
      goal_amount_cents: input.goalAmountCents ?? null,
      sport_theme: input.sportTheme ?? "tennis",
      status: "draft"
    })
    .select()
    .single();

  if (error) throw error;

  // Seed sensible default message templates so a manager isn't starting
  // from a blank text box — they can edit these afterward. Non-fatal: the
  // campaign already exists and a manager can (re)set any stage from the
  // template editor, which upserts. Surface a failure in the logs rather
  // than dropping it silently or failing the whole create.
  const { error: templateError } = await supabaseAdmin.from("message_templates").insert([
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
  if (templateError) {
    console.error(`createCampaign: failed to seed default templates for ${data.id}:`, templateError);
  }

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

/** Every participant slug already in use anywhere in this organization. */
async function takenParticipantSlugs(organizationId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("campaign_participants")
    .select("slug, campaigns!inner ( organization_id )")
    .eq("campaigns.organization_id", organizationId);

  if (error) throw error;
  return (data ?? []).map((r) => r.slug);
}

/**
 * Adds a student to a campaign. If no `users` row exists for this email
 * yet, creates one (unlinked to any auth account until they log in —
 * the auth trigger's ON CONFLICT-by-email links it automatically then).
 *
 * The participant slug is generated here, unique across the whole
 * organization, so `/donate/[slug]` always resolves to one participant
 * even once the org runs a second campaign. A duplicate name yields
 * `jordan-lee-2` rather than a 500.
 */
export async function addParticipantToCampaign(input: {
  campaignId: string;
  organizationId: string;
  studentEmail: string;
  studentName: string;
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

  // Retry once if a concurrent add grabbed the same slug between our read
  // and our insert (Postgres unique_violation = 23505).
  for (let attempt = 0; attempt < 2; attempt++) {
    const slug = uniqueSlug(
      input.studentName,
      await takenParticipantSlugs(input.organizationId),
      "participant"
    );

    const { data: participant, error } = await supabaseAdmin
      .from("campaign_participants")
      .insert({
        campaign_id: input.campaignId,
        user_id: user.id,
        slug,
        individual_goal_cents: input.individualGoalCents ?? null
      })
      .select()
      .single();

    if (!error) return participant;
    if (error.code !== "23505" || attempt === 1) throw error;
  }

  // Unreachable: the loop above always returns or throws.
  throw new Error("Could not assign a unique participant slug.");
}
