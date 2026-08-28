# Mobile Migration Strategy

You don't need to rebuild the backend to ship a React Native app later.
Because authorization is enforced in Postgres via row-level security (not
just in Next.js code), most of what a mobile app needs already works the
same way the web app does. This doc lays out what transfers as-is, what's
shared, and what's genuinely new work.

## The core idea

There are two kinds of operations in this app, and they get different
treatment:

1. **Reads that RLS already protects** (leaderboard, campaign info, a
   donor's own contact list, public donation messages) — a mobile app can
   query Supabase **directly** with `@supabase/supabase-js`, the same
   anon key, and the same logged-in user's session. RLS decides what's
   visible — including the three-tier role model (platform admin,
   manager, student) added to `supabase/rls.sql`, so a mobile client
   doesn't need to reimplement any of that logic. No custom API needed
   for these.

2. **Writes with side effects or secrets** (creating a Stripe Checkout
   session, the Stripe webhook, updating a contact's call status) — these
   stay as Next.js API routes, because they need the Stripe secret key or
   need to run logic that shouldn't live on-device. A mobile app calls
   these the same way any HTTP client would: `fetch()` against your
   deployed domain.

This is why `src/lib/auth.ts` has `getCurrentAppUserFromRequest()`
accepting a Bearer token, not just cookies — that's the one piece that
needed to change to make category 2 mobile-callable. It already works
today, even though only the web client exists.

## What a React Native (Expo) app would look like

- **Auth**: `@supabase/supabase-js` with
  `@react-native-async-storage/async-storage` as the session storage
  adapter (instead of cookies). Google/Apple OAuth on mobile typically
  uses the native SDKs (`expo-auth-session` or
  `@react-native-google-signin/google-signin` /
  `expo-apple-authentication`) rather than a browser redirect, then
  exchanges the resulting token with Supabase — different plumbing than
  the web OAuth flow, but it lands in the same `auth.users` table and the
  same `handle_new_auth_user()` trigger provisions the `users` row
  identically. Nothing on the backend needs to know which flow was used.

- **Reads**: same Supabase client, same table/view queries as the web app
  makes today via `src/lib/data/campaigns.ts` — except run with the
  user's anon-key session instead of the service role, so RLS applies.
  (`src/lib/data/campaigns.ts` currently uses the service-role client for
  speed/simplicity on the server; a mobile app would use the equivalent
  anon-key queries directly, which is exactly why the RLS policies and
  the `security_invoker` view fix in `supabase/rls.sql` matter — they're
  what make direct anon-key queries safe.)

- **Call/text on mobile**: the `tel:`/`sms:` link approach in
  `src/lib/messaging.ts` is already how native mobile linking works —
  `Linking.openURL('tel:...')` / `Linking.openURL('sms:...')` in React
  Native does the same thing a plain `<a href="tel:...">` does on web.
  The template-resolution logic (`stageForCallStatus`, `renderTemplate`)
  is plain TypeScript with no web-specific dependencies, so it moves to
  React Native unchanged — this is a good early candidate for the shared
  package mentioned below, once there's a mobile app to share it with.

- **Writes**: call `POST /api/checkout`, `PATCH /api/contacts/[id]/status`,
  etc. against your deployed Next.js domain, sending
  `Authorization: Bearer <session.access_token>` from the Supabase
  session instead of relying on cookies.

- **Apple's App Store requirement**: if you offer Google sign-in on an
  iOS app, Apple requires you to also offer Sign in with Apple. Since
  you're adding both now, you're already ahead of this.

## What to actually share between web and mobile (do this eventually, not now)

Once a mobile app is real, pull these into a shared package (a simple
`packages/shared` in a monorepo, or even just a published private npm
package) rather than copy-pasting:

- TypeScript domain types (a `Donation`, `Contact`, `CampaignParticipant`
  shape) so web and mobile can't silently drift apart on what a field is
  called
- Fee-calculation logic (the platform-fee-cents math) — this is money
  math and should have exactly one implementation, tested once
- Validation rules for donation amounts, contact fields, etc.

**Don't restructure into a monorepo today.** It's easy to do once there
are two apps that actually need to share code; doing it speculatively
before mobile exists just adds tooling overhead to the MVP for no
present benefit.

## What's NOT solved by this and still needs real work later

- Push notifications for milestones (a mobile-specific feature with no
  web equivalent yet)
- Deep linking (donation links opening in-app vs. in a browser)
- Offline handling for the call-list dashboard (spotty gym/school wifi is
  a real scenario for this specific use case)
- App Store / Play Store review, provisioning, signing — the standard
  mobile shipping tax, unrelated to this backend
