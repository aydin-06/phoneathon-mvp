import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/server";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    // Only record paid sessions. Abandoned/expired sessions can also fire
    // events depending on config; ignore anything not actually paid.
    if (session.payment_status !== "paid" || !session.payment_intent) {
      return NextResponse.json({ received: true });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(
      session.payment_intent as string
    );

    const amountCents = paymentIntent.amount;
    const platformFeeCents = paymentIntent.application_fee_amount ?? 0;

    // Idempotent: Stripe retries webhooks and can deliver the same event
    // more than once. `stripe_checkout_session_id` is unique, so an
    // ignore-on-conflict upsert makes a duplicate delivery a no-op instead
    // of a 500 that triggers yet another retry.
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

    if (error) {
      console.error("Failed to record donation:", error);
      return NextResponse.json({ error: "DB insert failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
