# Phoneathon MVP

A single-organization fundraising phoneathon app: public donation pages with
a live leaderboard and message wall, a 10% platform fee taken automatically
via Stripe Connect, and a simple call-list dashboard for participants.

## Stack

- Next.js 14 (App Router) + Tailwind
- Supabase (Postgres + client libs)
- Stripe Connect (destination charges with `application_fee_amount`)

## Sport/activity theming

Every campaign is themed to a sport or activity — 18 options (tennis plus
football, baseball, softball, basketball, soccer, lacrosse, volleyball,
hockey, track & field, cross country, swimming, skiing/snowboarding,
theatre, band, marching band, orchestra, and choir) — chosen by the
manager when creating a campaign, or changeable later from the campaign
page. Each theme gives the public `/donate/[slug]` page its own accent
color and a signature progress element built from that sport's own
materials: yard-line dashes for field sports, a sheet-music staff for the
performing-arts groups, a pool-lane wave for swimming, a ski-slope
diagonal for skiing, a stadium-track backdrop for running, and a curtain
arch for theatre. See `src/lib/sportThemes.ts` for the full list and
`src/components/ProgressTrack.tsx` for how each is rendered.

## Roles

Three tiers, deliberately not more:

- **Platform admin** (`users.is_platform_admin = true`) — you. Sees every
  organization's campaigns and stats at `/admin`. Not tied to any
  membership row — it's a flag on the user, not an org-scoped role.
- **Manager** (`memberships.role = 'manager'`) — a coach or team parent.
  Creates and runs campaigns, adds students, edits message templates, at
  `/manager`.
- **Student** (`memberships.role = 'student'`) — uploads their own
  contacts and gets a donation link, at `/dashboard/[slug]`. Cannot
  create or edit campaigns.

To make your own account a platform admin locally: log in once, then run
`update users set is_platform_admin = true where email = 'you@example.com';`
in the Supabase SQL editor.

## Call and text buttons — how they actually work

Students never get the app placing calls or sending texts on their
behalf. Each contact in the dashboard has a phone button and a message
button:

- **Phone button** — a plain `tel:` link. Tapping it opens the phone's
  own dialer with the number filled in. The student places the call.
- **Message button** — a `sms:` link with a pre-filled body. Tapping it
  opens the phone's own Messages app with the text already typed in,
  drawn from whichever script the manager set for that stage of the
  campaign (first ask, follow-up, or thank-you — resolved from the
  contact's call status, see `src/lib/messaging.ts`). The student reviews
  it and sends it themselves, from their own number.

The app's only involvement is building those two links — see
`src/lib/messaging.ts` for exactly how, and
`src/app/dashboard/[slug]/ContactList.tsx` for where they're rendered.

## Setup

1. **Install dependencies**
   ```
   npm install
   ```

2. **Create a Supabase project**, then run, in order:
   `supabase/schema.sql` → `supabase/seed.sql` (local dev data) →
   `supabase/rls.sql` (row-level security policies) →
   `supabase/auth-triggers.sql` (auto-creates a `users` row on signup).
   (If you already ran an older version of `schema.sql` before the role
   restructure, run `supabase/migrations/0001_roles_and_templates.sql`
   first, then `rls.sql`. If your version predates sport theming, also run
   `supabase/migrations/0002_sport_themes.sql`.)

3. **Enable the Google OAuth provider** in the Supabase dashboard
   (Authentication → Providers → Google): create an OAuth client in
   Google Cloud Console, set the authorized redirect URI to the callback
   URL Supabase shows you (looks like
   `https://<project-ref>.supabase.co/auth/v1/callback`), then paste the
   client ID and secret into Supabase.
   - Since signup is automatic (`auth-triggers.sql`), there's nothing else
     to configure in this app's code — the `/login` page already has the
     Google button and the email login-link form wired to
     `supabase.auth`.
   - **Apple sign-in** is on the roadmap but not wired yet (it needs an
     Apple Developer account) — see `ROADMAP.md`.

4. **Stripe Connect**
   - Create a Stripe account (test mode is fine to start).
   - Enable Connect and create one Express connected account for your pilot
     organization (dashboard → Connect → onboard manually, or use the API).
   - Copy the resulting `acct_...` id.
   - Set up a webhook endpoint pointing at `/api/webhooks/stripe` listening
     for `checkout.session.completed`, and copy the signing secret.

5. **Copy `.env.example` to `.env.local`** and fill in:
   - Supabase URL + anon key + service role key
   - Stripe secret key + webhook secret
   - `MVP_ORGANIZATION_ID` — the id from your seeded `organizations` row
   - `MVP_ORGANIZATION_STRIPE_ACCOUNT_ID` — the `acct_...` from step 4

6. **Run it**
   ```
   npm run dev
   ```
   Visit `/donate/jordan-lee` (from the seed data) to see the donation
   flow. Visit `/login` to sign in (email login link or Google) — signup
   is automatic now, so a `users` row gets created for you. To see
   the seeded dashboard, either log in as `student@example.com` (the
   trigger links by matching email if that row already exists) or update
   `campaign_participants.user_id` in the seed data to point at whichever
   user your login created.

## How this is structured for an easy migration later

The broader multi-tenant app (multiple schools, self-serve onboarding, admin
dashboards) is a superset of this schema and code — not a rewrite. A few
deliberate choices make that possible:

- **The database schema is already multi-tenant.** `organizations`,
  `teams`, `campaigns`, and `campaign_participants` all exist now; the MVP
  just seeds one organization and never lets a user create a second one.
  See `supabase/schema.sql`.

- **Every data function takes explicit IDs, never a global.** Look at
  `src/lib/data/campaigns.ts` — nothing in there assumes "the one org."
  `organizationId` is always a parameter.

- **`src/lib/config.ts` is the single seam.** It's the only place that
  currently reads `MVP_ORGANIZATION_ID` from an environment variable. When
  you build multi-tenancy, you replace `getActiveOrganizationId()` with real
  resolution (subdomain, URL slug, or session) — no other file changes.

### What actually changes when you go multi-tenant

1. Replace `getActiveOrganizationId()` in `config.ts` with real resolution
   (subdomain, URL slug, or session-derived).
2. Build the org-onboarding flow (Stripe Connect Express onboarding
   in-app, not manual) and a campaign-creation admin UI.
3. Swap contact CSV import in instead of manual `INSERT`s.
4. Extend the RLS policies in `supabase/rls.sql` if you add new tables —
   auth, authorization, and the writes-go-through-API-routes pattern are
   already in place and don't need rework, just extension.

Nothing above requires touching the donation flow, the checkout API route,
the webhook handler, or the leaderboard/message-wall views — those are
already organization- and campaign-scoped.

See `MOBILE.md` for the equivalent notes on migrating to a React Native
mobile app — short version: RLS already does most of the work.
