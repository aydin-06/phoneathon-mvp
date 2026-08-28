type Message = {
  donor_name: string | null;
  amount_cents: number;
  message: string | null;
  created_at: string;
};

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function MessageWall({ messages }: { messages: Message[] }) {
  if (messages.length === 0) {
    return <p className="text-sm text-ink/50">No messages yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {messages.map((m, i) => (
        <li key={i} className="rounded-xl border border-ink/5 bg-white px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">{m.donor_name || "Anonymous"}</span>
            <span className="font-mono text-sm text-court">{formatDollars(m.amount_cents)}</span>
          </div>
          {m.message && <p className="mt-1 text-sm text-ink/70">{m.message}</p>}
        </li>
      ))}
    </ul>
  );
}
