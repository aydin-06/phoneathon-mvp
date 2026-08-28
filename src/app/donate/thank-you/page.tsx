import Link from "next/link";

function formatDollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export default function ThankYouPage({
  searchParams
}: {
  searchParams: { amount?: string; mock?: string };
}) {
  const amount = searchParams.amount ? Number(searchParams.amount) : null;

  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <div className="text-4xl">🎾</div>
      <h1 className="mt-4 font-display text-3xl text-ink">Thank you!</h1>
      <p className="mt-3 text-ink/70">
        {amount
          ? `Your ${formatDollars(amount)} donation went through.`
          : "Your donation went through."}{" "}
        A receipt is on its way to your email.
      </p>
      {searchParams.mock === "1" && (
        <p className="mt-4 rounded-md bg-black/5 px-3 py-2 text-xs text-ink/50">
          Mock demo — no real payment was processed.
        </p>
      )}
      <Link
        href="/donate/jordan-lee"
        className="mt-8 inline-block rounded-md bg-court px-4 py-2.5 text-sm font-medium text-white"
      >
        Back to the campaign
      </Link>
    </main>
  );
}
