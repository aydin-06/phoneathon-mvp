type Message = {
  donor_name: string | null;
  amount_cents: number;
  message: string | null;
  created_at: string;
};

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function formatWhen(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMin = Math.round((Date.now() - then) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function MessageWall({ messages }: { messages: Message[] }) {
  if (messages.length === 0) {
    return <p className="text-sm text-ink/50">No messages yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {messages.map((m, i) => (
        <li key={i} className="rounded-xl border border-ink/5 bg-white px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">{m.donor_name || "Anonymous"}</span>
            <span className="font-mono text-sm text-[var(--accent)]">{formatDollars(m.amount_cents)}</span>
          </div>
          {m.message && <p className="mt-1 text-sm text-ink/70">{m.message}</p>}
          <p className="mt-1.5 font-mono text-[11px] uppercase tracking-wide text-ink/35">
            {formatWhen(m.created_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
