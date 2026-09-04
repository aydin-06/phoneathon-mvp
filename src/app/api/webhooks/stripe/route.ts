import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getParticipantForReceipt } from "@/lib/data/campaigns";
import { sendDonationReceipt } from "@/lib/email";
import Stripe from "stripe";

function fail(where: string, error: unknown) {
  // A 500 tells Stripe to retry — the right move for a transient DB error.
  console.error(`webhook ${where} failed:`, error);
  return NextResponse.json({ error: `${where} failed` }, { status: 500 });
}

async function recordDonation(session: Stripe.Checkout.Session) {
  // Only record paid sessions. Abandoned/expired sessions can also fire
  // events depending on config; ignore anything not actually paid.
  if (session.payment_status !== "paid" || !session.payment_intent) {
    return { error: null, inserted: false };
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(
    session.payment_intent as string
  );

  const amountCents = paymentIntent.amount;
  const platformFeeCents = paymentIntent.application_fee_amount ?? 0;

  // Idempotent: Stripe retries webhooks and can deliver the same event more
  // than once. `stripe_checkout_session_id` is unique, so an
  // ignore-on-conflict upsert makes a duplicate delivery a no-op instead of
  // a 500 that triggers yet another retry. `.select("id")` lets the caller
  // tell a fresh insert (row returned) from an ignored duplicate (empty
  // array) — that distinction is what keeps the receipt email from being
  // re-sent on every retry.
  const { data, error } = await supabaseAdmin
    .from("donations")
    .upsert(
      {
        campaign_id: session.metadata?.campaignId,
        campaign_participant_id: session.metadata?.campaignParticipantId || null,
        donor_name: session.metadata?.donorName || null,
        donor_email: session.customer_email,
        amount_cents: amountCents,
        platform_fee_cents: platformFeeCents,
        net_amount_cents: amountCents - platformFeeCents,
        message: session.metadata?.message || null,
        message_is_public: session.metadata?.messageIsPublic === "true",
        status: "succeeded",
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntent.id
      },
      { onConflict: "stripe_checkout_session_id", ignoreDuplicates: true }
    )
    .select("id");

  return { error: error ?? null, inserted: (data?.length ?? 0) > 0 };
}

// Best-effort branded receipt via Resend — on top of Stripe's own
// `receipt_email` on the PaymentIntent. Never allowed to fail the webhook:
// errors are swallowed inside sendDonationReceipt itself, and this is only
// called once per donation (see the `inserted` guard at the call site) so a
// Stripe retry doesn't re-send it.
async function sendReceiptForSession(session: Stripe.Checkout.Session) {
  const to = session.customer_details?.email || session.customer_email;
  if (!to) return;

  const participantId = session.metadata?.campaignParticipantId;
  let participantName: string | null = null;
  let participantSlug: string | null = null;
  let campaignName: string | null = null;
  let organizationName: string | null = null;

  if (participantId) {
    const participant = await getParticipantForReceipt(participantId).catch(() => null);
    if (participant) {
      participantName = Array.isArray(participant.users)
        ? participant.users[0]?.full_name ?? null
        : (participant.users as any)?.full_name ?? null;
      participantSlug = participant.slug ?? null;

      const campaign = Array.isArray(participant.campaigns)
        ? (participant.campaigns as any[])[0]
        : (participant.campaigns as any);
      campaignName = campaign?.name ?? null;

      const org = Array.isArray(campaign?.organizations)
        ? campaign.organizations[0]
        : campaign?.organizations;
      organizationName = org?.name ?? null;
    }
  }

  await sendDonationReceipt({
    to,
    amountCents: session.amount_total ?? 0,
    donorName: session.metadata?.donorName || null,
    participantName,
    participantSlug,
    campaignName,
    organizationName
  });
}

// A refund (partial or full) landed. Net the refunded amount out of the
// donation and, once it's fully refunded, flip it off the leaderboard.
// Fee-side reconciliation (was the application fee refunded too?) is a
// payout-reconciliation concern, not tracked here.
async function recordRefund(charge: Stripe.Charge) {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;
  if (!paymentIntentId) return null;

  const { error } = await supabaseAdmin
    .from("donations")
    .update({
      amount_refunded_cents: charge.amount_refunded,
      refunded_at: new Date().toISOString(),
      ...(charge.refunded ? { status: "refunded" as const } : {})
    })
    .eq("stripe_payment_intent_id", paymentIntentId);

  return error ?? null;
}

// A dispute (chargeback) was opened, updated, or closed. Record Stripe's
// status verbatim — the views treat anything other than 'won' as "doesn't
// count" while the dispute is live or lost.
async function recordDispute(dispute: Stripe.Dispute) {
  const paymentIntentId =
    typeof dispute.payment_intent === "string"
      ? dispute.payment_intent
      : dispute.payment_intent?.id;
  if (!paymentIntentId) return null;

  const { error } = await supabaseAdmin
    .from("donations")
    .update({
      dispute_status: dispute.status,
      disputed_at: new Date(dispute.created * 1000).toISOString()
    })
    .eq("stripe_payment_intent_id", paymentIntentId);

  return error ?? null;
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const { error, inserted } = await recordDonation(session);
      if (error) return fail("recordDonation", error);
      if (inserted) {
        // Awaited (not fire-and-forget) because Vercel serverless functions
        // can be frozen the instant the response is sent — an unawaited
        // background promise isn't guaranteed to finish. Safe to await:
        // sendReceiptForSession never throws, it swallows its own errors,
        // so this can't turn into a webhook retry.
        await sendReceiptForSession(session);
      }
      break;
    }

    case "charge.refunded": {
      const err = await recordRefund(event.data.object as Stripe.Charge);
      if (err) return fail("recordRefund", err);
      break;
    }

    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.closed": {
      const err = await recordDispute(event.data.object as Stripe.Dispute);
      if (err) return fail("recordDispute", err);
      break;
    }

    case "payment_intent.payment_failed":
      // We only ever insert a donation from a *paid* checkout.session.completed,
      // so a failed payment has no row to update. Acknowledge and move on.
      break;

    default:
      // Unhandled event type — acknowledge so Stripe stops retrying.
      break;
  }

  return NextResponse.json({ received: true });
}
