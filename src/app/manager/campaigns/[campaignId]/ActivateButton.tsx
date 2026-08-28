"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ActivateButton({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function activate() {
    setLoading(true);
    const res = await fetch(`/api/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "active" })
    });
    if (res.ok) router.refresh();
    setLoading(false);
  }

  return (
    <button
      onClick={activate}
      disabled={loading}
      className="rounded-md bg-court px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
    >
      {loading ? "Activating..." : "Activate campaign"}
    </button>
  );
}
