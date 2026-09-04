import { Resend } from "resend";

/**
 * Branded donation receipts, sent via Resend. This is separate from (and
 * additive to) Stripe's own `receipt_email` on the PaymentIntent — that one
 * is Stripe's generic card receipt; this one is the org-branded confirmation
 * with a link back to the campaign. Both `RESEND_API_KEY` and
 * `RECEIPT_FROM_EMAIL` must be set or sending is a no-op (logged, not
 * thrown) — safe to leave unset in dev/preview.
 */

let client: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!client) client = new Resend(apiKey);
  return client;
}

function formatDollars(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type DonationReceiptInput = {
  to: string;
  amountCents: number;
  donorName: string | null;
  participantName: string | null;
  participantSlug: string | null;
  campaignName: string | null;
  organizationName: string | null;
};

/**
 * Fire-and-forget by design: called from the Stripe webhook handler after a
 * donation is recorded, and must never throw or delay that handler's 200
 * response back to Stripe. Callers should not `await` this into a path that
 * can fail the webhook — catch here, not there.
 */
export async function sendDonationReceipt(input: DonationReceiptInput): Promise<void> {
  const resend = getResendClient();
  if (!resend) {
    console.warn("[receipt] RESEND_API_KEY not set — skipping donation receipt email");
    return;
  }

  const from = process.env.RECEIPT_FROM_EMAIL;
  if (!from) {
    console.warn("[receipt] RECEIPT_FROM_EMAIL not set — skipping donation receipt email");
    return;
  }

  const { to, amountCents, donorName, participantName, participantSlug, campaignName, organizationName } = input;
  const amount = formatDollars(amountCents);
  const orgLabel = organizationName ?? "the campaign organizer";
  const subjectLabel = campaignName ?? orgLabel;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const donateLink = participantSlug ? `${siteUrl}/donate/${participantSlug}` : null;
  const greeting = donorName ? `Thank you, ${donorName}!` : "Thank you!";
  const backLine = participantName ? ` to back ${participantName}` : "";

  const text = [
    greeting,
    "",
    `Your ${amount} donation${backLine} for ${subjectLabel} went through.`,
    "",
    `Receipt from ${orgLabel}.`,
    donateLink ? `See the campaign: ${donateLink}` : null
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const html = `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;color:#17241c;">
      <h1 style="font-size:20px;margin:0 0 12px;">${escapeHtml(greeting)}</h1>
      <p style="font-size:15px;line-height:1.5;">
        Your <strong>${amount}</strong> donation${
          participantName ? ` to back <strong>${escapeHtml(participantName)}</strong>` : ""
        } for <strong>${escapeHtml(subjectLabel)}</strong> went through.
      </p>
      <p style="font-size:13px;color:rgba(23,36,28,0.6);">Receipt from ${escapeHtml(orgLabel)}.</p>
      ${
        donateLink
          ? `<p style="margin-top:16px;"><a href="${donateLink}" style="color:#0f6b3d;">View the campaign</a></p>`
          : ""
      }
    </div>
  `;

  try {
    await resend.emails.send({
      from,
      to,
      subject: `Your ${amount} donation to ${subjectLabel}`,
      text,
      html
    });
  } catch (error) {
    console.error("[receipt] failed to send donation receipt:", error);
  }
}
