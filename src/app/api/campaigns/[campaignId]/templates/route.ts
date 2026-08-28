import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

const VALID_STAGES = ["initial", "follow_up", "thank_you"];

async function getCampaignOrgId(campaignId: string) {
  const { data } = await supabaseAdmin
    .from("campaigns")
    .select("organization_id")
    .eq("id", campaignId)
    .single();
  return data?.organization_id ?? null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const orgId = await getCampaignOrgId(params.campaignId);
  if (!orgId) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  if (!(await isManager(appUser.id, orgId))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { data, error } = await supabaseAdmin
    .from("message_templates")
    .select("stage, body")
    .eq("campaign_id", params.campaignId);

  if (error) return NextResponse.json({ error: "Failed to load templates." }, { status: 500 });

  return NextResponse.json({ templates: data });
}

// Upserts one template (one stage) at a time — the editor saves each
// stage's textarea independently rather than submitting all three at once.
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const orgId = await getCampaignOrgId(params.campaignId);
  if (!orgId) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  if (!(await isManager(appUser.id, orgId))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { stage, body } = await request.json();
  if (!VALID_STAGES.includes(stage)) {
    return NextResponse.json({ error: "Invalid stage." }, { status: 400 });
  }
  if (typeof body !== "string" || body.trim().length === 0) {
    return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("message_templates")
    .upsert(
      { campaign_id: params.campaignId, stage, body: body.trim() },
      { onConflict: "campaign_id,stage" }
    );

  if (error) return NextResponse.json({ error: "Failed to save." }, { status: 500 });

  return NextResponse.json({ ok: true });
}
