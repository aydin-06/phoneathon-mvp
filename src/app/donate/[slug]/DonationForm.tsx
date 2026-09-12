"use client";

import { useState } from "react";
import { MAX_DONOR_MESSAGE, MAX_DONOR_NAME } from "@/lib/donations";
import { blendedFeeBps, platformFeeCents, type FeeSchedule } from "@/lib/fees";
import { formatBpsPercent, formatCents } from "@/lib/format";

export function DonationForm({
  campaignId,
  campaignParticipantId,
  feeSchedule
}: {
  campaignId: string;
  campaignParticipantId: string;
  feeSchedule: FeeSchedule;
}) {
  const [amount, setAmount] = useState(25);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [message, setMessage] = useState("");
  const [messageIsPublic, setMessageIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amountCents = Math.round(amount * 100);
  const feeCents = platformFeeCents(amountCents, feeSchedule);
  const netCents = amountCents - feeCents;
  const feeBpsForAmount = blendedFeeBps(amountCents, feeSchedule);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId,
        campaignParticipantId,
        amountCents,
        donorName,
        donorEmail,
        message,
        messageIsPublic
      })
    });

    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    } else {
      setError(data.error || "Something went wrong. Try again.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-[var(--accent)]/10 bg-white p-5 shadow-[0_1px_2px_rgba(23,36,28,0.04)]"
    >
      <div>
        <label className="block text-sm font-medium">Amount</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {[10, 25, 50, 100].map((preset) => (
            <button
              type="button"
              key={preset}
              onClick={() => setAmount(preset)}
              className={`rounded-md border px-3 py-1.5 font-mono text-sm transition-colors ${
                amount === preset
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-ink/10 hover:border-[var(--accent)]/40"
              }`}
            >
              ${preset}
            </button>
          ))}
          <input
            type="number"
            min={5}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-24 rounded-md border border-ink/10 px-2 py-1.5 font-mono text-sm focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>
        <div className="mt-2 space-y-1 text-xs text-ink/50">
          {amountCents >= 500 && (
            <p>
              <span className="font-mono text-ink/70">{formatCents(netCents)}</span> goes to the
              campaign · <span className="font-mono text-ink/70">{formatCents(feeCents)}</span>{" "}
              processing fee ({formatBpsPercent(feeBpsForAmount)})
            </p>
          )}
          <p>
            <a
              href="/fees"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-ink/70"
            >
              Learn more about our processing fee
            </a>
          </p>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium">Your name</label>
        <input
          value={donorName}
          onChange={(e) => setDonorName(e.target.value)}
          maxLength={MAX_DONOR_NAME}
          className="mt-1 w-full rounded-md border border-ink/10 px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          placeholder="Optional"
        />
      </div>

      <div>
        <label className="block text-sm font-medium">Email (for a receipt)</label>
        <input
          type="email"
          value={donorEmail}
          onChange={(e) => setDonorEmail(e.target.value)}
          className="mt-1 w-full rounded-md border border-ink/10 px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>

      <div>
        <label className="block text-sm font-medium">Message</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_DONOR_MESSAGE}
          className="mt-1 w-full rounded-md border border-ink/10 px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
          rows={2}
          placeholder="Optional — shown on the public wall"
        />
        <p className="mt-1 text-right font-mono text-[11px] text-ink/40">
          {message.length}/{MAX_DONOR_MESSAGE}
        </p>
        <label className="mt-1 flex items-center gap-2 text-xs text-ink/60">
          <input
            type="checkbox"
            checked={messageIsPublic}
            onChange={(e) => setMessageIsPublic(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          Show my message publicly
        </label>
      </div>

      {error && <p className="text-sm text-clay">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-[var(--accent)] px-4 py-2.5 font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Redirecting..." : `Donate $${amount}`}
      </button>
    </form>
  );
}
