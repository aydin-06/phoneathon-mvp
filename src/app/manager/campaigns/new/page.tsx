"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sportThemesByGroup } from "@/lib/sportThemes";

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function NewCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [sportTheme, setSportTheme] = useState("tennis");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug: slugify(name),
        description,
        goalAmountCents: goalAmount ? Math.round(Number(goalAmount) * 100) : undefined,
        sportTheme
      })
    });

    const data = await res.json();
    if (data.campaign) {
      router.push(`/manager/campaigns/${data.campaign.id}`);
    } else {
      setError(data.error || "Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <h1 className="font-display text-2xl">New campaign</h1>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium">Campaign name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="2026 Spring Phoneathon"
            className="mt-1 w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Sport / activity</label>
          <select
            value={sportTheme}
            onChange={(e) => setSportTheme(e.target.value)}
            className="mt-1 w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          >
            {sportThemesByGroup().map(({ group, themes }) => (
              <optgroup key={group} label={group}>
                {themes.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.glyph} {t.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/40">
            Sets the color and progress style on the public donation page.
          </p>
        </div>
        <div>
          <label className="block text-sm font-medium">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Goal amount ($)</label>
          <input
            type="number"
            value={goalAmount}
            onChange={(e) => setGoalAmount(e.target.value)}
            placeholder="Optional"
            className="mt-1 w-full rounded-md border border-black/10 px-3 py-2 text-sm"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-court px-4 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create campaign"}
        </button>
        <p className="text-xs text-ink/40">
          Created as a draft. You'll add participants and can activate it from the campaign page.
        </p>
      </form>
    </main>
  );
}
