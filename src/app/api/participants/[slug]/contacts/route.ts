import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUserFromRequest, isManager, type AppUser } from "@/lib/auth";
import { getActiveOrganizationId } from "@/lib/config";
import { getParticipantBySlug, getContactsForParticipant } from "@/lib/data/campaigns";
import { supabaseAdmin } from "@/lib/supabase/server";

const MAX_CONTACTS_PER_REQUEST = 500;

type Participant = NonNullable<Awaited<ReturnType<typeof getParticipantBySlug>>>;

async function authorizeForParticipant(
  request: NextRequest,
  slug: string
): Promise<{ error: NextResponse } | { error: null; appUser: AppUser; participant: Participant }> {
  const appUser = await getCurrentAppUserFromRequest(request);
  if (!appUser) {
    return { error: NextResponse.json({ error: "Not signed in." }, { status: 401 }) };
  }

  const organizationId = getActiveOrganizationId();
  const participant = await getParticipantBySlug(organizationId, slug);
  if (!participant) {
    return { error: NextResponse.json({ error: "Participant not found." }, { status: 404 }) };
  }

  const isOwner = participant.user_id === appUser.id;
  const isManagerOrAdmin = isOwner ? true : await isManager(appUser.id, organizationId);
  if (!isOwner && !isManagerOrAdmin) {
    return { error: NextResponse.json({ error: "Not authorized." }, { status: 403 }) };
  }

  return { error: null, appUser, participant };
}

// The JSON equivalent of /dashboard/[slug]. The web app currently renders
// this server-side instead of calling itself over HTTP — that's fine and
// faster for web. This route exists so a future mobile app (or any other
// client) has the same data and the same authorization rules available
// over a plain HTTP call with a Bearer token, without needing direct
// database access or duplicated authorization logic.
export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  const auth = await authorizeForParticipant(request, params.slug);
  if (auth.error) return auth.error;

  const contacts = await getContactsForParticipant(auth.participant.id);
  return NextResponse.json({ participant: auth.participant, contacts });
}

type IncomingContact = {
  name: string;
  phone?: string;
  email?: string;
  relationship?: string;
};

// Bulk-adds contacts to a participant's call list — used by both the
// quick "add one" form and the CSV importer on the dashboard (they're the
// same request shape, just one contact vs many).
export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  const auth = await authorizeForParticipant(request, params.slug);
  if (auth.error) return auth.error;

  const body = await request.json();
  const incoming: IncomingContact[] = Array.isArray(body.contacts) ? body.contacts : [];

  if (incoming.length === 0) {
    return NextResponse.json({ error: "No contacts provided." }, { status: 400 });
  }
  if (incoming.length > MAX_CONTACTS_PER_REQUEST) {
    return NextResponse.json(
      { error: `Too many contacts in one request (max ${MAX_CONTACTS_PER_REQUEST}).` },
      { status: 400 }
    );
  }

  const cleaned = incoming
    .map((c) => ({
      name: (c.name ?? "").trim(),
      phone: c.phone?.trim() || null,
      email: c.email?.trim() || null,
      relationship: c.relationship?.trim() || null
    }))
    .filter((c) => c.name.length > 0);

  if (cleaned.length === 0) {
    return NextResponse.json({ error: "Every row needs at least a name." }, { status: 400 });
  }

  // Skip duplicates: within this batch (by phone) and against contacts
  // already on this participant's list. Basic protection, not exhaustive
  // dedup (e.g. doesn't catch the same person with two different phone
  // formats) — see ROADMAP.md.
  const { data: existing } = await supabaseAdmin
    .from("contacts")
    .select("phone")
    .eq("campaign_participant_id", auth.participant.id);
  const existingPhones = new Set((existing ?? []).map((c) => c.phone).filter(Boolean));

  const seenInBatch = new Set<string>();
  const toInsert = cleaned.filter((c) => {
    if (!c.phone) return true; // no phone to dedupe on, let it through
    if (existingPhones.has(c.phone) || seenInBatch.has(c.phone)) return false;
    seenInBatch.add(c.phone);
    return true;
  });

  const skipped = cleaned.length - toInsert.length;

  if (toInsert.length === 0) {
    return NextResponse.json({ inserted: 0, skipped, contacts: [] });
  }

  const { data, error } = await supabaseAdmin
    .from("contacts")
    .insert(
      toInsert.map((c) => ({
        campaign_participant_id: auth.participant.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        relationship: c.relationship
      }))
    )
    .select();

  if (error) {
    return NextResponse.json({ error: "Failed to save contacts." }, { status: 500 });
  }

  return NextResponse.json({ inserted: data.length, skipped, contacts: data });
}
