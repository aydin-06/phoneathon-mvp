# Roadmap: MVP → Full-Scale Product

This is the comprehensive list. Not everything here needs to happen before
your first real pilot — see the "Before your first real pilot" section for
the actual minimum bar. Everything else is what "full-scale" requires.

---

## Before your first real pilot (do these before real donor money moves)

These aren't optional, even for one team:

- [x] **Enable Postgres Row-Level Security** on every table (`supabase/rls.sql`).
- [x] **Move contact writes behind an API route**
      (`/api/contacts/[id]/status`, with an explicit authorization check).
- [x] **Add basic auth** for the participant dashboard (Supabase Auth
      magic link, `/login` + `src/middleware.ts`).
- [x] **Build a real sign-up flow** — `supabase/auth-triggers.sql`
      auto-creates the `users` row and links `auth_user_id` for any
      provider (email, Google, and any provider added later), no manual
      step anymore.
- [x] **Add Google sign-in** alongside the email login link.
- [ ] **Add Apple sign-in** — deferred. Needs a paid Apple Developer
      account (Services ID + Sign in with Apple key). The `/login` UI and
      the auth trigger already accommodate a second OAuth provider; this
      is Supabase provider config plus re-adding one button. Becomes a
      hard requirement if/when there's an iOS app that offers Google
      sign-in (see §11).
- [x] **Verify Stripe webhook signature handling works in production** —
      deployed to Vercel, live webhook endpoint verified end to end with a
      real donation (Stripe test mode). Live-mode keys still needed before
      real money, see below.
- [ ] **Verify a real Resend sending domain.** Donor receipts
      (`src/lib/email.ts`) and Supabase Auth SMTP (login-link emails,
      configured in the Supabase dashboard) are both wired and working, but
      still ride Resend's sandbox `onboarding@resend.dev` sender, which
      only delivers to the Resend account's own signup email. No donor or
      student besides that one inbox receives anything until a domain is
      verified in Resend and both `RECEIPT_FROM_EMAIL` and the Supabase
      SMTP sender are re-pointed at it.
- [x] **Form an LLC** — Thornless Web Services LLC, registered in WI.
- [ ] **Have a real Terms of Service + Privacy Policy**, even a
      template-based one reviewed by a lawyer. Also still outstanding:
      charitable-solicitation registration (WI + any pilot state).
- [ ] **Confirm Stripe Connect Express onboarding is fully complete** for
      the pilot org (bank account verified) before the event, not during it.
- [ ] **Add a minimum donation amount and basic fraud checks** (Stripe
      Radar is on by default, but review your risk settings).
- [ ] **Test the full flow with real (small) transactions**, not just
      Stripe test mode.

---

## 1. Security & multi-tenancy

- [x] Row-level security policies on all tables, keyed on `organization_id`
      (directly or via join) — see `supabase/rls.sql`
- [x] Real authentication (Supabase Auth magic link) — see `/login`
- [x] Session-based authorization checks in the contact-status API route
      as a defense-in-depth example; extend this pattern to every new
      write endpoint
- [ ] Replace `getActiveOrganizationId()` with real per-request resolution
      (subdomain, URL param, or session-derived)
- [ ] Rate limiting on public endpoints (`/api/checkout`, donation pages)
      to prevent abuse
- [ ] Input validation/sanitization on all user-submitted fields (donor
      messages, contact names, CSV imports) — especially since messages are
      publicly displayed
- [ ] Audit logging for admin actions (who changed what campaign, who
      exported contact data)
- [ ] Secrets management review — service role key, Stripe secret key
      rotation policy

## 2. Payments & compliance

- [ ] Confirm money-transmission legal status with a lawyer — Stripe
      Connect keeps you out of most of this, but verify for your specific
      structure
- [ ] Refund flow (UI + logic) for when a donor disputes or a mistake
      happens
- [ ] Handle Stripe webhook edge cases: `charge.refunded`,
      `payment_intent.payment_failed`, disputes/chargebacks
- [ ] Idempotency handling on the webhook (Stripe can send duplicate
      events)
- [x] Tax-receipt-style emailed confirmations for donors — branded HTML+text
      receipt via Resend (`src/lib/email.ts`, sent from the Stripe webhook
      on top of Stripe's own `receipt_email`), separate from tax-deductible
      legal wording, which still needs review per org if any are 501(c)(3)

- [ ] Payout reporting/reconciliation view so orgs can see what they
      actually received net of fees
- [ ] Support for recurring/monthly donations if you want that as a
      feature
- [ ] PCI compliance review (Stripe Checkout keeps you in the simplest
      SAQ tier as long as you never touch raw card data — don't change
      that)

## 3. Organization & campaign management

- [ ] Self-serve organization sign-up flow with in-app Stripe Connect
      Express onboarding (replace manual setup)
- [x] Campaign creation UI for managers — `/manager/campaigns/new`
      (name, description, goal; status starts as draft, activate from the
      campaign page)
- [x] Roster/participant management UI — `/manager/campaigns/[campaignId]`
      lets a manager add students one at a time. Still missing: removing
      a participant, bulk add, and assigning teams (the `teams` table
      exists but nothing in the UI uses it yet)
- [ ] Bulk contact import via CSV upload with validation and dedup
- [ ] Campaign archiving/closing workflow (the `archived`/`completed`
      statuses exist in the enum and the status API route accepts them,
      but there's no UI button for it yet — only "activate" is wired up)
- [x] Multiple concurrent campaigns per organization — schema and
      `/manager` list already support this, untested with real data
- [ ] Custom branding per org (logo, color) actually wired into the
      donation page UI, not just stored in the DB

## 4. Gamification & engagement features

- [ ] Real-time leaderboard (swap polling for Supabase Realtime or a
      websocket provider) so the number moves live during an event
- [ ] Milestone notifications (goal reached, new #1, first donation)
- [ ] Team-level leaderboards, not just individual
- [ ] Badges/achievements for participants (most calls made, fastest to
      goal, etc.)
- [ ] Social sharing — generate a shareable image/card for a participant's
      progress
- [ ] Email/SMS reminders to participants who haven't started calling

## 5. Contact & calling workflow

- [x] A contact-upload UI for students — `/dashboard/[slug]` now has
      "Add one" (quick manual add) and "Import CSV" (via `papaparse`),
      backed by `POST /api/participants/[slug]/contacts`
- [x] CSV import — handles a fixed set of common header variants
      (`name`/`full name`, `phone`/`phone number`/`mobile`,
      `relationship`/`relation`); no user-facing column-mapping UI for
      exports with different headers
- [x] Basic duplicate detection — skips exact phone-number matches
      against existing contacts and within the same import batch; doesn't
      catch the same person under two different phone formats
- [x] Call and text buttons on each contact (`tel:`/`sms:` links, no
      backend calling/sending — see `src/lib/messaging.ts` and the
      "Call and text buttons" section in `README.md`)
- [x] Message script shown to the student, pre-filled and stage-aware
      (`message_templates` table, editable by managers via a live-preview
      editor at `/manager/campaigns/[campaignId]` — `TemplateEditor.tsx`)
- [ ] Consent/opt-out tracking if you ever add SMS or email outreach —
      TCPA compliance matters here even for a school fundraiser, and
      matters more once/if any sending becomes app-initiated instead of
      student-initiated

## 6. Admin & reporting

- [x] Platform-level admin view — `/admin`, cross-org totals and a
      per-campaign table (total volume, fee revenue, active campaigns).
      Still missing: churn, time-series/trend view, export.
- [ ] Org-admin dashboard: this is partly covered by `/manager` now
      (per-campaign totals), but there's no participation-rate or
      time-series chart yet — just current totals.
- [ ] Exportable reports (CSV/PDF) for booster clubs/athletic departments
- [ ] Donor-facing history if a donor wants to see their own giving record

## 7. Infrastructure & reliability

- [ ] Error monitoring (Sentry or similar) on both client and server
- [ ] Structured logging for API routes and webhook handler
- [ ] Staging environment separate from production, with its own Supabase
      project and Stripe test keys
- [ ] Automated database backups (Supabase provides this, but confirm
      retention and test a restore)
- [ ] CI pipeline: lint + typecheck + tests on every PR
- [ ] Automated tests: unit tests for fee calculation logic (this is
      money math, it must be tested), integration tests for the checkout →
      webhook → donation-recorded flow
- [ ] Load testing before a large multi-school event — spiky traffic
      during an event is the realistic failure mode
- [ ] Move from polling to a materialized leaderboard view + refresh job
      if query load becomes a bottleneck at scale

## 8. Legal & trust

- [ ] Terms of Service and Privacy Policy reviewed by a lawyer, not just
      templated
- [ ] Data retention/deletion policy for contact lists and donor PII
- [ ] Clear disclosure to donors of the platform fee (transparency matters
      for trust and likely for some state charitable-solicitation rules)
- [ ] Review state-by-state charitable solicitation registration
      requirements if this scales beyond one state — many states require
      registration for organizations soliciting donations, and platform
      facilitators can have their own obligations
- [ ] Accessibility review (WCAG) on the public donation page — it will
      be used by grandparents and relatives on all kinds of devices

## 9. Product polish

- [ ] Mobile-first responsive pass on every page besides `/donate/[slug]`
      (donors will click links from texts on their phones, and that page
      has had a real design pass — see below — the rest haven't)
- [x] Real design pass on the donation page — a tennis-court-specific
      palette and type system (Fraunces/Inter/IBM Plex Mono), with a
      signature progress element (`ProgressCourtLine.tsx`) built from the
      sport's own materials — a baseline with a ball marker — instead of
      a generic progress bar. Manager/admin/dashboard pages still use the
      plainer original styling; only the public donor-facing page got
      this treatment, deliberately, since that's the page strangers judge
- [ ] Loading and error states for every async action (partially done)
- [ ] Empty states for dashboards with no data yet
- [ ] Onboarding flow/tutorial for a first-time coach setting up a
      campaign

## 10. Go-to-market readiness

- [ ] Public marketing page explaining the product and the fee difference
      vs. incumbents
- [ ] Pricing/fee transparency page
- [ ] A demo campaign anyone can try without a real Stripe account
- [ ] Reference/case study from your pilot team to show the next school

## 11. Mobile app (when you're ready)

See `MOBILE.md` for the full strategy. Summary of new work when this
becomes real:

- [ ] Expo (React Native) project, `@supabase/supabase-js` +
      `@react-native-async-storage/async-storage` for session storage
- [ ] Native Google/Apple sign-in flows (different plumbing than web
      OAuth redirects, same backend result)
- [ ] Push notifications for milestones (mobile-only feature)
- [ ] Deep linking for donation/dashboard links opening in-app
- [ ] Offline handling for the call-list dashboard
- [ ] Extract shared TypeScript types (and fee-calculation logic
      specifically) into a shared package once there are two apps to keep
      in sync — not before

---

## Suggested sequencing

1. **Security minimum bar** — done: RLS, auth (email login link + Google),
   and the three-tier role model are all in place.
2. **Pilot with one team** using the current shape — a manager can create
   a campaign and add students, and students can build their own contact
   list (manual add or CSV) without touching the database directly. This
   is genuinely pilot-ready now.
3. **Multi-tenancy + self-serve org onboarding** once the pilot validates
   the core loop — campaign creation already works per-org, so the main
   remaining piece is self-serve Stripe Connect onboarding for a second
   organization, plus replacing `getActiveOrganizationId()`'s env-var
   resolution with real per-request resolution.
4. **Reliability and admin tooling** (sections 6-7) as soon as you have
   more than one paying organization depending on uptime — `/admin`
   already gives you a starting point here.
5. **Everything else** (gamification depth, go-to-market polish) driven
   by what actual coaches and students ask for — don't build section 4 or
   9 speculatively before you have a few real campaigns' worth of feedback.
