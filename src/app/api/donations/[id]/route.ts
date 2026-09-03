import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Toggle whether a donor's message is hidden from the public wall. Manager
// (or platform admin) only. Follows the same explicit-authorization pattern
// as /api/contacts/[id]/status — RLS is the backstop, this is the check
// that actually guards the service-role write below.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { hidden } = await request.json();
  if (typeof hidden !== "boolean") {
    return NextResponse.json({ error: "`hidden` must be true or false." }, { status: 400 });
  }

  const { data: donation, error: lookupError } = await supabaseAdmin
    .from("donations")
    .select("id, campaigns!inner ( organization_id )")
    .eq("id", params.id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({ error: "Lookup failed." }, { status: 500 });
  }
  if (!donation) {
    return NextResponse.json({ error: "Donation not found." }, { status: 404 });
  }

  const campaign = Array.isArray(donation.campaigns)
    ? donation.campaigns[0]
    : (donation.campaigns as { organization_id: string });

  if (!(await isManager(appUser.id, campaign.organization_id))) {
    return NextResponse.json({ error: "Managers only." }, { status: 403 });
  }

  const { error } = await supabaseAdmin
    .from("donations")
    .update({ message_hidden_by_manager: hidden })
    .eq("id", params.id);

  if (error) {
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, hidden });
}
