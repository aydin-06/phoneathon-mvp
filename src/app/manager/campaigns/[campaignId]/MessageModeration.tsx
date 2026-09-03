"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ModerationMessage = {
  id: string;
  donor_name: string | null;
  amount_cents: number;
  message: string | null;
  created_at: string;
  message_is_public: boolean;
  message_hidden_by_manager: boolean;
};

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function MessageModeration({ messages }: { messages: ModerationMessage[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function setHidden(id: string, hidden: boolean) {
    setBusyId(id);
    const res = await fetch(`/api/donations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden })
    });
    setBusyId(null);
    if (res.ok) router.refresh();
  }

  if (messages.length === 0) {
    return <p className="text-sm text-ink/50">No donor messages yet.</p>;
  }

  return (
    <ul className="divide-y divide-black/5 rounded-lg border border-black/5 bg-white">
      {messages.map((m) => {
        const hidden = m.message_hidden_by_manager;
        const donorPrivate = !m.message_is_public;
        return (
          <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className={hidden ? "opacity-50" : ""}>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-medium">{m.donor_name || "Anonymous"}</span>
                <span className="font-mono text-xs text-ink/50">{formatDollars(m.amount_cents)}</span>
                {hidden && (
                  <span className="rounded bg-clay/10 px-1.5 py-0.5 text-[11px] font-medium text-clay">
                    Hidden
                  </span>
                )}
                {donorPrivate && (
                  <span className="rounded bg-black/5 px-1.5 py-0.5 text-[11px] text-ink/50">
                    Donor kept private
                  </span>
                )}
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-ink/70">{m.message}</p>
            </div>
            {!donorPrivate && (
              <button
                onClick={() => setHidden(m.id, !hidden)}
                disabled={busyId === m.id}
                className="shrink-0 rounded-md border border-black/10 px-2.5 py-1 text-xs font-medium disabled:opacity-50"
              >
                {busyId === m.id ? "…" : hidden ? "Show" : "Hide"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
