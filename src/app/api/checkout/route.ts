import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getActiveOrganizationId, getOrgStripeAccountId, getPlatformFeeBps } from "@/lib/config";
import { MAX_DONOR_MESSAGE, MAX_DONOR_NAME, sanitizeDonorText } from "@/lib/donations";
import { platformFeeCents } from "@/lib/fees";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// A legit donor hits this once (maybe twice if they fumble the form). This
// is a guardrail against scripted session-spam from one source, not the
// primary anti-fraud control — the card is entered on Stripe's hosted page,
// where Radar applies. Tune freely; bump it if a shared-IP donor pool at a
// live event trips it.
const CHECKOUT_RATE = { limit: 10, windowMs: 60_000 };

export async function POST(req: NextRequest) {
  const rl = rateLimit(`checkout:${clientIp(req)}`, CHECKOUT_RATE);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const {
    campaignId,
    campaignParticipantId,
    amountCents,
    donorName,
    donorEmail,
    message,
    messageIsPublic
  } = await req.json();

  if (!amountCents || !Number.isInteger(amountCents) || amountCents < 100) {
    return NextResponse.json({ error: "Minimum donation is $1.00." }, { status: 400 });
  }
  if (amountCents > 500_000) {
    return NextResponse.json({ error: "Donations over $5,000 aren't supported here." }, { status: 400 });
  }

  // Donor-supplied text is shown on a public wall (and the message is
  // stored in Stripe metadata, capped at 500 chars). Sanitize, then reject
  // anything over the limit rather than silently truncating.
  const cleanDonorName = sanitizeDonorText(donorName);
  const cleanMessage = sanitizeDonorText(message);
  if (cleanDonorName.length > MAX_DONOR_NAME) {
    return NextResponse.json(
      { error: `Name must be ${MAX_DONOR_NAME} characters or fewer.` },
      { status: 400 }
    );
  }
  if (cleanMessage.length > MAX_DONOR_MESSAGE) {
    return NextResponse.json(
      { error: `Message must be ${MAX_DONOR_MESSAGE} characters or fewer.` },
      { status: 400 }
    );
  }

  // Never trust the client's campaign/participant ids — they set the
  // metadata that decides where the money is attributed. Verify the
  // participant belongs to this campaign, the campaign is active, and it
  // belongs to the org this deployment serves.
  const { data: participant } = await supabaseAdmin
    .from("campaign_participants")
    .select("id, campaign_id, slug, campaigns!inner ( id, status, organization_id )")
    .eq("id", campaignParticipantId ?? "")
    .maybeSingle();

  const campaign = Array.isArray(participant?.campaigns)
    ? (participant?.campaigns as any[])[0]
    : (participant?.campaigns as any);

  if (
    !participant ||
    participant.campaign_id !== campaignId ||
    !campaign ||
    campaign.status !== "active" ||
    campaign.organization_id !== getActiveOrganizationId()
  ) {
    return NextResponse.json(
      { error: "This campaign isn't accepting donations." },
      { status: 400 }
    );
  }

  const feeCents = platformFeeCents(amountCents, getPlatformFeeBps());
  const orgStripeAccountId = getOrgStripeAccountId();

  // Checkout Session is created ON the platform account, with the funds
  // (minus your application fee) automatically routed to the org's
  // connected Stripe account via `transfer_data`. This is the "destination
  // charge" pattern — Stripe handles the split, you never touch the money.
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: { name: "Donation" },
          unit_amount: amountCents
        },
        quantity: 1
      }
    ],
    payment_intent_data: {
      application_fee_amount: feeCents,
      transfer_data: {
        destination: orgStripeAccountId
      },
      // Make the org (the connected account) the settlement merchant so the
      // donor sees the org's name — not the platform's — on their card
      // statement and on the Stripe receipt.
      on_behalf_of: orgStripeAccountId,
      // Stripe emails a receipt on a successful charge when receipt_email is
      // set AND "Successful payments" customer emails are enabled in the
      // Stripe dashboard (Settings > Business > Customer emails). No receipt
      // is sent if the donor left the email field blank.
      ...(donorEmail ? { receipt_email: donorEmail } : {})
    },
    customer_email: donorEmail || undefined,
    metadata: {
      campaignId,
      campaignParticipantId: participant.id,
      donorName: cleanDonorName,
      message: cleanMessage,
      messageIsPublic: messageIsPublic ? "true" : "false"
    },
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/donate/thank-you?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/donate/${participant.slug}`
  });

  return NextResponse.json({ url: session.url });
}
