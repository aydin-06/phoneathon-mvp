import Link from "next/link";
import { stripe } from "@/lib/stripe";
import { getParticipantForReceipt } from "@/lib/data/campaigns";
import { getSportTheme } from "@/lib/sportThemes";

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// Reads a live Stripe Checkout Session every request — never cache it.
export const dynamic = "force-dynamic";

type ThankYou = {
  status: "paid" | "pending" | "unknown";
  amountCents: number | null;
  hasReceiptEmail: boolean;
  participantName: string | null;
  participantSlug: string | null;
  campaignName: string | null;
  themeKey: string | null;
};

const EMPTY: ThankYou = {
  status: "unknown",
  amountCents: null,
  hasReceiptEmail: false,
  participantName: null,
  participantSlug: null,
  campaignName: null,
  themeKey: null
};

// Checkout's success_url only passes `session_id`. Everything shown here —
// the amount, which participant/campaign it was for, and the page's theme —
// is resolved from that session and its metadata, so the page reflects the
// real donation instead of a hardcoded (tennis) placeholder.
async function loadThankYou(sessionId: string | undefined): Promise<ThankYou> {
  if (!sessionId) return EMPTY;

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    return EMPTY;
  }

  const status: ThankYou["status"] = session.payment_status === "paid" ? "paid" : "pending";
  const amountCents = status === "paid" ? session.amount_total ?? null : null;
  const hasReceiptEmail = Boolean(
    session.customer_details?.email || session.customer_email
  );

  const base = { ...EMPTY, status, amountCents, hasReceiptEmail };

  const participantId = session.metadata?.campaignParticipantId;
  if (!participantId) return base;

  let participant;
  try {
    participant = await getParticipantForReceipt(participantId);
  } catch {
    return base;
  }
  if (!participant) return base;

  const campaign = Array.isArray(participant.campaigns)
    ? participant.campaigns[0]
    : (participant.campaigns as any);
  const participantName = Array.isArray(participant.users)
    ? participant.users[0]?.full_name ?? null
    : (participant.users as any)?.full_name ?? null;

  return {
    status,
    amountCents,
    hasReceiptEmail,
    participantName,
    participantSlug: participant.slug ?? null,
    campaignName: campaign?.name ?? null,
    themeKey: campaign?.sport_theme ?? null
  };
}

export default async function ThankYouPage({
  searchParams
}: {
  searchParams: { session_id?: string; mock?: string };
}) {
  const { status, amountCents, hasReceiptEmail, participantName, participantSlug, campaignName, themeKey } =
    await loadThankYou(searchParams.session_id);

  const theme = getSportTheme(themeKey);
  const backHref = participantSlug ? `/donate/${participantSlug}` : "/";

  const headline = status === "pending" ? "Almost there" : "Thank you!";
  const body =
    status === "pending"
      ? "Your donation is still processing — you'll get a confirmation once it clears."
      : `${
          amountCents ? `Your ${formatDollars(amountCents)} donation went through` : "Your donation went through"
        }${participantName ? ` — thanks for backing ${participantName}.` : "."}`;

  return (
    <main
      className="mx-auto flex min-h-screen max-w-md items-center px-6 py-24"
      style={{ "--accent": theme.primary } as React.CSSProperties}
    >
      <div className="w-full rounded-2xl border border-[var(--accent)]/10 bg-white px-8 py-12 text-center shadow-[0_1px_3px_rgba(23,36,28,0.06)]">
        <div className="text-4xl" role="img" aria-label="celebration">
          {theme.glyph}
        </div>
        <h1 className="mt-4 font-display text-3xl text-ink">{headline}</h1>
        <p className="mt-3 text-ink/70">{body}</p>
        {status === "paid" && hasReceiptEmail && (
          <p className="mt-2 text-sm text-ink/50">A receipt is on its way to your email.</p>
        )}
        {campaignName && (
          <p className="mt-2 font-mono text-xs uppercase tracking-widest text-ink/40">
            {campaignName}
          </p>
        )}
        {searchParams.mock === "1" && (
          <p className="mt-4 rounded-md bg-black/5 px-3 py-2 text-xs text-ink/50">
            Mock demo — no real payment was processed.
          </p>
        )}
        <Link
          href={backHref}
          className="mt-8 inline-block rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white"
        >
          Back to the campaign
        </Link>
      </div>
    </main>
  );
}
