"use client";

import { useState } from "react";
import {
  stageForCallStatus,
  renderTemplate,
  buildTelHref,
  buildSmsHref
} from "@/lib/messaging";

type Contact = {
  id: string;
  name: string;
  phone: string | null;
  relationship: string | null;
  call_status: string;
};

const STATUS_OPTIONS = [
  "not_called",
  "called",
  "left_voicemail",
  "no_answer",
  "donated",
  "declined"
];

export function ContactList({
  initialContacts,
  templates,
  participantName,
  campaignName,
  donationLink
}: {
  initialContacts: Contact[];
  templates: Record<string, string>;
  participantName: string;
  campaignName: string;
  donationLink: string;
}) {
  const [contacts, setContacts] = useState(initialContacts);

  async function updateStatus(id: string, status: string) {
    const previous = contacts;
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, call_status: status } : c)));

    const res = await fetch(`/api/contacts/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });

    if (!res.ok) {
      console.error("Failed to update contact:", await res.text());
      setContacts(previous); // roll back the optimistic update
    }
  }

  function messageBodyFor(contact: Contact): string {
    const stage = stageForCallStatus(contact.call_status);
    const template = templates[stage] ?? templates.initial ?? "";
    return renderTemplate(template, {
      contact_name: contact.name,
      participant_name: participantName,
      campaign_name: campaignName,
      donation_link: donationLink
    });
  }

  return (
    <ul className="divide-y divide-black/5 rounded-lg border border-black/5 bg-white">
      {contacts.map((contact) => (
        <li key={contact.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="font-medium">{contact.name}</div>
            <div className="text-xs text-ink/50">
              {contact.phone} {contact.relationship && `· ${contact.relationship}`}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {contact.phone && (
              <>
                <a
                  href={buildTelHref(contact.phone)}
                  className="rounded-md border border-black/10 p-2 hover:bg-black/5"
                  title="Call this contact"
                  aria-label={`Call ${contact.name}`}
                >
                  📞
                </a>
                <a
                  href={buildSmsHref(contact.phone, messageBodyFor(contact))}
                  className="rounded-md border border-black/10 p-2 hover:bg-black/5"
                  title="Text this contact (opens your Messages app with a draft — nothing is sent automatically)"
                  aria-label={`Message ${contact.name}`}
                >
                  💬
                </a>
              </>
            )}
            <select
              value={contact.call_status}
              onChange={(e) => updateStatus(contact.id, e.target.value)}
              className="rounded-md border border-black/10 px-2 py-1 text-sm"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </li>
      ))}
    </ul>
  );
}
