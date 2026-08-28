"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sportThemesByGroup } from "@/lib/sportThemes";

export function SportThemeSelector({
  campaignId,
  currentTheme
}: {
  campaignId: string;
  currentTheme: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(currentTheme);
  const [saving, setSaving] = useState(false);

  async function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const sportTheme = e.target.value;
    setValue(sportTheme);
    setSaving(true);

    await fetch(`/api/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sportTheme })
    });

    setSaving(false);
    router.refresh();
  }

  return (
    <select
      value={value}
      onChange={handleChange}
      disabled={saving}
      className="rounded-md border border-black/10 px-2 py-1.5 text-sm"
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
  );
}
