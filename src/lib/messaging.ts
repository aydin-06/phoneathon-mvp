/**
 * The app never places calls or sends texts itself. Every function here
 * either picks which pre-written script applies, fills in the blanks, or
 * builds a `tel:`/`sms:` link — the student's own phone does the actual
 * calling/texting when they tap it, using their own number and their own
 * carrier plan, after they've had a chance to review the pre-filled text.
 */

export type MessageStage = "initial" | "follow_up" | "thank_you";

const CALL_STATUS_TO_STAGE: Record<string, MessageStage> = {
  not_called: "initial",
  called: "follow_up",
  left_voicemail: "follow_up",
  no_answer: "follow_up",
  declined: "follow_up",
  donated: "thank_you"
};

export function stageForCallStatus(callStatus: string): MessageStage {
  return CALL_STATUS_TO_STAGE[callStatus] ?? "initial";
}

export type TemplateVars = {
  contact_name: string;
  participant_name: string;
  campaign_name: string;
  donation_link: string;
};

export function renderTemplate(body: string, vars: TemplateVars): string {
  return body.replace(/\{\{(\w+)\}\}/g, (_, key: keyof TemplateVars) => vars[key] ?? "");
}

/** A `tel:` link — tapping it opens the phone's native dialer. Nothing else happens. */
export function buildTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/**
 * A `sms:` link with the body pre-filled — tapping it opens the phone's
 * native Messages app with the text already typed in, ready for the
 * student to review and send themselves.
 *
 * The `?&` before `body` is deliberate and is the accepted cross-platform
 * form: Android needs the `?` to start the query, iOS needs the `&` (it
 * treats everything after `sms:<number>` as needing an `&`-prefixed param).
 * Don't branch on `navigator` here — this runs during SSR too, and a
 * server/client mismatch produces a hydration error and a wrong first
 * render on iOS.
 */
export function buildSmsHref(phone: string, body: string): string {
  const cleanPhone = phone.replace(/[^\d+]/g, "");
  return `sms:${cleanPhone}?&body=${encodeURIComponent(body)}`;
}
