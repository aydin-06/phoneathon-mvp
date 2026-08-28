import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

const VALID_STATUSES = [
  "not_called",
  "called",
  "left_voicemail",
  "no_answer",
  "donated",
  "declined"
];

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { status } = await request.json();
  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  // Look up who owns this contact and which org it belongs to, using the
  // service role (bypasses RLS) since we're about to do our own explicit
  // authorization check — this is the "defense in depth" layer, not a
  // replacement for the RLS policy on `contacts`.
  const { data: contact, error: lookupError } = await supabaseAdmin
    .from("contacts")
    .select(
      `
      id,
      campaign_participants!inner ( user_id, campaigns!inner ( organization_id ) )
    `
    )
    .eq("id", params.id)
    .single();

  if (lookupError || !contact) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  const participant = Array.isArray(contact.campaign_participants)
    ? contact.campaign_participants[0]
    : (contact.campaign_participants as any);
  const campaign = Array.isArray(participant.campaigns)
    ? participant.campaigns[0]
    : participant.campaigns;

  const isOwner = participant.user_id === appUser.id;
  const isManagerOrAdmin = isOwner
    ? true
    : await isManager(appUser.id, campaign.organization_id);

  if (!isOwner && !isManagerOrAdmin) {
    return NextResponse.json({ error: "Not authorized to edit this contact." }, { status: 403 });
  }

  const { error: updateError } = await supabaseAdmin
    .from("contacts")
    .update({ call_status: status, last_contacted_at: new Date().toISOString() })
    .eq("id", params.id);

  if (updateError) {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
