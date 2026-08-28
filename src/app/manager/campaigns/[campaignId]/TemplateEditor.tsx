"use client";

import { useState } from "react";
import { renderTemplate } from "@/lib/messaging";

const STAGES: { key: "initial" | "follow_up" | "thank_you"; label: string; help: string }[] = [
  { key: "initial", label: "First ask", help: "Sent when a contact hasn't been reached yet." },
  { key: "follow_up", label: "Follow-up", help: "Sent after a call, voicemail, or no answer." },
  { key: "thank_you", label: "Thank you", help: "Sent once a contact has donated." }
];

const PREVIEW_VARS = {
  contact_name: "Aunt Carol",
  participant_name: "Jordan",
  campaign_name: "2026 Fall Phoneathon",
  donation_link: "phoneathon.app/donate/jordan-lee"
};

export function TemplateEditor({
  campaignId,
  initialTemplates
}: {
  campaignId: string;
  initialTemplates: Record<string, string>;
}) {
  const [bodies, setBodies] = useState<Record<string, string>>(initialTemplates);
  const [savingStage, setSavingStage] = useState<string | null>(null);
  const [savedStage, setSavedStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(stage: string) {
    setSavingStage(stage);
    setSavedStage(null);
    setError(null);

    const res = await fetch(`/api/campaigns/${campaignId}/templates`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage, body: bodies[stage] ?? "" })
    });

    setSavingStage(null);
    if (res.ok) {
      setSavedStage(stage);
      setTimeout(() => setSavedStage(null), 2000);
    } else {
      const data = await res.json();
      setError(data.error || "Failed to save.");
    }
  }

  return (
    <div className="space-y-6">
      {STAGES.map(({ key, label, help }) => (
        <div key={key} className="rounded-lg border border-black/5 bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">{label}</h3>
              <p className="text-xs text-ink/50">{help}</p>
            </div>
            <button
              onClick={() => save(key)}
              disabled={savingStage === key}
              className="rounded-md bg-court px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingStage === key ? "Saving..." : savedStage === key ? "Saved ✓" : "Save"}
            </button>
          </div>

          <textarea
            value={bodies[key] ?? ""}
            onChange={(e) => setBodies((prev) => ({ ...prev, [key]: e.target.value }))}
            rows={3}
            className="mt-3 w-full rounded-md border border-black/10 px-3 py-2 text-sm"
            placeholder="Write the text your students will see pre-filled..."
          />

          <p className="mt-1 text-xs text-ink/40">
            Placeholders: <code>{"{{contact_name}}"}</code> <code>{"{{participant_name}}"}</code>{" "}
            <code>{"{{campaign_name}}"}</code> <code>{"{{donation_link}}"}</code>
          </p>

          {bodies[key] && (
            <div className="mt-3 rounded-md bg-black/5 p-3 text-sm text-ink/70">
              <span className="text-xs font-medium uppercase tracking-wide text-ink/40">
                Preview
              </span>
              <p className="mt-1">{renderTemplate(bodies[key], PREVIEW_VARS)}</p>
            </div>
          )}
        </div>
      ))}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
