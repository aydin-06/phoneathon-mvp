"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { pluralize } from "@/lib/format";

type ParsedRow = { name: string; phone: string; relationship: string };

export function AddContacts({ participantSlug }: { participantSlug: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"quick" | "csv">("quick");

  // Quick-add form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");

  // CSV import state
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Returns whether the submit succeeded — callers must use this rather
  // than reading `error`, which is the value from the render that created
  // the callback, not the state set inside this function.
  async function submitContacts(contacts: ParsedRow[]): Promise<boolean> {
    setLoading(true);
    setError(null);
    setMessage(null);

    const res = await fetch(`/api/participants/${participantSlug}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contacts })
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Something went wrong.");
      return false;
    }

    const skippedNote = data.skipped > 0 ? ` (${data.skipped} skipped as duplicates)` : "";
    setMessage(`Added ${pluralize(data.inserted, "contact")}${skippedNote}.`);
    router.refresh();
    return true;
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const ok = await submitContacts([{ name, phone, relationship }]);
    if (ok) {
      setName("");
      setPhone("");
      setRelationship("");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        // Accept common header variants case-insensitively — people's
        // phone exports rarely match your schema's exact column names.
        const rows: ParsedRow[] = results.data.map((row) => {
          const lower: Record<string, string> = {};
          for (const key of Object.keys(row)) lower[key.trim().toLowerCase()] = row[key];

          return {
            name: lower.name ?? lower["full name"] ?? "",
            phone: lower.phone ?? lower["phone number"] ?? lower.mobile ?? "",
            relationship: lower.relationship ?? lower.relation ?? ""
          };
        });

        setParsedRows(rows.filter((r) => r.name.trim().length > 0));
      },
      error: () => setError("Couldn't read that file — make sure it's a valid CSV.")
    });
  }

  async function handleImport() {
    const ok = await submitContacts(parsedRows);
    if (ok) {
      setParsedRows([]);
      setFileName(null);
    }
  }

  return (
    <div className="rounded-lg border border-black/5 bg-white p-4">
      <div className="flex gap-1 text-sm">
        <button
          onClick={() => setMode("quick")}
          className={`rounded-md px-3 py-1 ${mode === "quick" ? "bg-court text-white" : "text-ink/60"}`}
        >
          Add one
        </button>
        <button
          onClick={() => setMode("csv")}
          className={`rounded-md px-3 py-1 ${mode === "csv" ? "bg-court text-white" : "text-ink/60"}`}
        >
          Import CSV
        </button>
      </div>

      {mode === "quick" && (
        <form onSubmit={handleQuickAdd} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[120px]">
            <label className="block text-xs font-medium text-ink/60">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 px-2 py-1.5 text-sm"
            />
          </div>
          <div className="flex-1 min-w-[120px]">
            <label className="block text-xs font-medium text-ink/60">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 px-2 py-1.5 text-sm"
            />
          </div>
          <div className="flex-1 min-w-[100px]">
            <label className="block text-xs font-medium text-ink/60">Relationship</label>
            <input
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="Optional"
              className="mt-1 w-full rounded-md border border-black/10 px-2 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-court px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          >
            Add
          </button>
        </form>
      )}

      {mode === "csv" && (
        <div className="mt-3 space-y-3">
          <div>
            <input type="file" accept=".csv" onChange={handleFileChange} className="text-sm" />
            <p className="mt-1 text-xs text-ink/40">
              Columns: <code>name</code>, <code>phone</code>, <code>relationship</code> (relationship is optional). Most phone-export CSVs work as-is.
            </p>
          </div>

          {parsedRows.length > 0 && (
            <div>
              <p className="text-sm text-ink/70">
                Found {pluralize(parsedRows.length, "contact")} in {fileName}.
              </p>
              <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-black/10">
                {parsedRows.slice(0, 8).map((r, i) => (
                  <div key={i} className="border-b border-black/5 px-2 py-1 text-xs last:border-0">
                    {r.name} {r.phone && `· ${r.phone}`}
                  </div>
                ))}
                {parsedRows.length > 8 && (
                  <div className="px-2 py-1 text-xs text-ink/40">
                    + {parsedRows.length - 8} more
                  </div>
                )}
              </div>
              <button
                onClick={handleImport}
                disabled={loading}
                className="mt-2 rounded-md bg-court px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {loading ? "Importing..." : `Import ${pluralize(parsedRows.length, "contact")}`}
              </button>
            </div>
          )}
        </div>
      )}

      {message && <p className="mt-2 text-sm text-court">{message}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
