import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { SPORT_THEMES } from "@/lib/sportThemes";

const VALID_STATUSES = ["draft", "active", "completed", "archived"];
const VALID_SPORT_THEMES = Object.keys(SPORT_THEMES);

export async function PATCH(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { data: campaign, error: lookupError } = await supabaseAdmin
    .from("campaigns")
    .select("organization_id")
    .eq("id", params.campaignId)
    .single();

  if (lookupError || !campaign) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  if (!(await isManager(appUser.id, campaign.organization_id))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { status, sportTheme } = await request.json();
  const updates: Record<string, string> = { updated_at: new Date().toISOString() };

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    updates.status = status;
  }

  if (sportTheme !== undefined) {
    if (!VALID_SPORT_THEMES.includes(sportTheme)) {
      return NextResponse.json({ error: "Invalid sport theme." }, { status: 400 });
    }
    updates.sport_theme = sportTheme;
  }

  if (status === undefined && sportTheme === undefined) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("campaigns")
    .update(updates)
    .eq("id", params.campaignId);

  if (error) {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
