import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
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
    return null;
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(
    session.payment_intent as string
  );

  const amountCents = paymentIntent.amount;
  const platformFeeCents = paymentIntent.application_fee_amount ?? 0;

  // Idempotent: Stripe retries webhooks and can deliver the same event more
  // than once. `stripe_checkout_session_id` is unique, so an
  // ignore-on-conflict upsert makes a duplicate delivery a no-op instead of
  // a 500 that triggers yet another retry.
  const { error } = await supabaseAdmin.from("donations").upsert(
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
  );

  return error ?? null;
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
      const err = await recordDonation(event.data.object as Stripe.Checkout.Session);
      if (err) return fail("recordDonation", err);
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
