# CLAUDE.md

Context for Claude Code (or any AI pair-programmer) working on this repo.
Read this before making changes.

## What this is

A fundraising "phoneathon" platform for school sports teams. Students call
contacts asking for donations; donors give through a public link and can
leave a public message; a leaderboard ranks participants. The platform
takes a 10% fee automatically via Stripe Connect (undercutting the ~20%
agencies that currently run this kind of event).

This repo has grown past a bare MVP: one seeded organization, but real
auth (email login link + Google; Apple sign-in is on the roadmap), RLS,
and a three-tier role model (platform
admin / manager / student) with working dashboards for each. It's still
deliberately a subset of a larger multi-tenant product — see "Migration
path" below before assuming something needs to be built from scratch.

## Stack

- **Next.js 14** App Router, TypeScript
- **Tailwind** for styling
- **Supabase** — Postgres, Auth (email login link + Google; Apple on the
  roadmap), JS client
- **Stripe Connect** — destination charges (`application_fee_amount` +
  `transfer_data.destination`) so the platform fee splits automatically at
  the payment level; we never touch or hold donor money directly

## Architecture rules — follow these when adding code

1. **`src/lib/config.ts` is the only place that knows there's just one
   org.** Every other function takes `organizationId` / `campaignId` as an
   explicit argument. Never hardcode the MVP org id anywhere else — import
   `getActiveOrganizationId()` instead. This is what keeps the migration to
   multi-tenant a config change, not a rewrite.

2. **Data access lives in `src/lib/data/*`, not inline in pages.** If you
   need a new query, add a function there rather than calling Supabase
   directly from a page or API route.

3. **Money is always in integer cents** (`amount_cents`, not `amount`).
   Never introduce a float currency field.

4. **The schema (`supabase/schema.sql`) is already multi-tenant.**
   `organizations`, `teams`, `campaigns`, `campaign_participants` all
   exist. Don't add a redundant "for now just one row" table — use what's
   there even if the MVP only ever populates one row of it.

5. **Server-only code uses `src/lib/supabase/server.ts`** (service role,
   bypasses RLS). **Client components use `src/lib/supabase/client.ts`**
   (anon key, via `@supabase/ssr`'s `createBrowserClient` — don't swap
   this back to plain `createClient` from `supabase-js`, the cookie
   handling has to match the server client exactly for OAuth to work).
   Never import the server client into a `"use client"` file.

6. **New API routes that need auth should use
   `getCurrentAppUserFromRequest()` from `src/lib/auth.ts`**, not
   `getCurrentAppUser()`. The former accepts a Bearer token or a cookie
   session; the latter is cookie-only and meant for Server Components.
   Using the request-aware version by default is what keeps every new
   route mobile-callable without extra work later — see `MOBILE.md`.

7. **Every write endpoint should do its own explicit authorization check**
   (see `/api/contacts/[id]/status` for the pattern), even though RLS
   exists. RLS is the backstop, not the only check — the service-role
   client used for most server-side reads bypasses RLS entirely, so
   app-level checks are what's actually protecting those code paths.

## Roles

Three tiers — see `ROADMAP.md`/`README.md` for user-facing description:

- **Platform admin**: `users.is_platform_admin` boolean, not a membership.
  Checked via `appUser.is_platform_admin` or the `is_platform_admin()` SQL
  function.
- **Manager**: `memberships.role = 'manager'`. Checked via
  `isManager(appUserId, organizationId)` in `src/lib/auth.ts`, or
  `is_manager(org_id)` in SQL.
- **Student**: `memberships.role = 'student'`. Default role for anyone
  added to a campaign roster.

`is_manager()` in SQL and `isManager()` in TypeScript both already treat
a platform admin as a manager everywhere — don't add separate
platform-admin branches to authorization checks, just call `isManager`/
`is_manager` and it's already covered.

## Current state (what exists)

- Public donation page at `/donate/[slug]` — leaderboard, message wall,
  donation form (unauthenticated by design)
- `POST /api/checkout`, `POST /api/webhooks/stripe` — Stripe Connect flow
- `/dashboard/[slug]` (student) — call list with phone/text buttons (see
  "Call and text" below) and status dropdown
- `/manager` (manager) — list of the org's campaigns; `/manager/campaigns/new`
  to create one; `/manager/campaigns/[campaignId]` to view/add roster and
  activate a draft campaign
- `/admin` (platform admin) — cross-org campaign stats
- Auth at `/login`: email login link + Google (Apple sign-in is a roadmap
  item, not wired) — all via Supabase Auth, with automatic `users` row
  creation (`supabase/auth-triggers.sql`)
- `src/lib/auth.ts`'s `getCurrentAppUserFromRequest()` accepts cookies OR
  a Bearer token — every new authenticated API route should use this, not
  the cookie-only `getCurrentAppUser()` (see architecture rule 6 below)
- Row-level security on every table (`supabase/rls.sql`), `security_invoker`
  set on the leaderboard/totals views
- `message_templates` table — one row per (campaign, stage). Managers set
  these via a live-preview editor at `/manager/campaigns/[campaignId]`
  (`TemplateEditor.tsx`, backed by `GET`/`PUT /api/campaigns/[campaignId]/templates`);
  students' call/text buttons resolve them via `src/lib/messaging.ts`
- `POST /api/participants/[slug]/contacts` — bulk-adds contacts (used by
  both the quick "add one" form and the CSV importer on the dashboard);
  does basic phone-based dedup against existing contacts and within the
  same batch

## Call and text — how this is built, don't change the pattern

The app must never place calls or send texts itself — see the "Call and
text buttons" section in `README.md` for the user-facing explanation.
Mechanically:

- `src/lib/messaging.ts` has `stageForCallStatus()` (maps a contact's
  `call_status` to `initial` / `follow_up` / `thank_you`),
  `renderTemplate()` (fills `{{placeholders}}`), `buildTelHref()`, and
  `buildSmsHref()`.
- These build `tel:` and `sms:` URLs. Rendering them as `<a href=...>` is
  the entire mechanism — the OS handles the rest. Do not introduce any
  server-side calling/SMS API (Twilio or otherwise) without an explicit
  product decision to change this; it's a deliberate constraint, not an
  MVP gap.
- If you add a new campaign "stage" concept, update
  `CALL_STATUS_TO_STAGE` in `messaging.ts` and the `message_stage` enum
  together — they need to stay in sync.

## Legacy reference — do not restore without asking

`legacy/tennis-donation-page-v1/` is a preserved, disconnected snapshot
of the original tennis-only donation page from before sport theming
existed. It is NOT imported by anything and NOT part of the build — it's
there purely so the original design can be looked at. Don't delete it
during cleanup, and don't wire it back into `src/` as a "fix" for
anything; if the person wants the old look back, that's a deliberate
decision to ask about, not an assumption to make.

## Sport/activity theming

Every campaign has a `sport_theme` (18 values: tennis + 17 others —
`supabase/schema.sql`'s `sport_theme` enum is the source of truth, keep
`src/lib/sportThemes.ts`'s `SportThemeKey` type in sync with it manually).
A manager picks it at creation (`/manager/campaigns/new`) and can change
it later (`SportThemeSelector.tsx`, `PATCH /api/campaigns/[campaignId]`).

- `src/lib/sportThemes.ts` — all the design data: per-theme colors
  (`primary`/`tint`/`marker`), a marker glyph, and a `shape` (one of 7
  track styles). Themes SHARE a shape when the metaphor is genuinely the
  same (e.g. every marked-field sport gets `dashedLine`) — don't feel
  obligated to invent a unique shape per theme; color and glyph carry
  most of the distinction. If you add a new theme, also add it to the
  Postgres enum (both `schema.sql` and a new migration).
- `src/components/ProgressTrack.tsx` renders the shape. Every shape
  positions its marker at a plain `left: {percent}%` — none of them make
  the marker follow a literal curved/wavy path. Curved-looking shapes
  (`wave`, `oval`, `diagonal`) achieve their look via a backdrop drawn
  behind a normal straight-line marker position, not by bending the
  marker's motion. Keep this pattern if you add a shape; true path-
  following would need client-side `getTotalLength()`, which doesn't work
  in this Server Component.
- The donation page (`/donate/[slug]/page.tsx`) sets `--accent` as a CSS
  custom property from `theme.primary` on its top-level `<main>`.
  `DonationForm.tsx`, `Leaderboard.tsx`, and `MessageWall.tsx` reference
  it via Tailwind arbitrary-value classes like `bg-[var(--accent)]` — this
  is why those files don't use the static `court` color token. Follow the
  same pattern for any new themed element on this page; don't hardcode
  `court`/`clay` there since the whole point is that the accent changes
  per campaign.

## Visual design — donation page only

`/donate/[slug]` has a deliberate design system; other pages (dashboard,
manager, admin) use plain Tailwind defaults and haven't had this pass.
The sport theming above supplies the per-campaign accent color and
progress element; the rest of the system (type, base palette) is fixed
across all themes.

- Type lives in `src/app/layout.tsx` (fonts: Fraunces for display, Inter
  for body, IBM Plex Mono for numeric data — dollar amounts, ranks,
  counts) and applies regardless of sport theme.
- Fixed (non-themed) colors live in `tailwind.config.ts`: `paper` and
  `ink` are the same across every campaign; `court`/`clay`/`ball` are the
  original tennis-specific values, now used only as the literal `tennis`
  entry in `sportThemes.ts` and as static brand colors elsewhere in the
  app (buttons on non-donation pages, error text via `text-clay`).
- Numeric/data values (money, counts, ranks) use `font-mono` throughout
  the donation page and its subcomponents — this is the "scoreboard"
  motif, carried entirely by type choice rather than added graphics. Keep
  using it for any new numeric display on this page.

## Known shortcuts (intentional, but flag before extending)

- **No campaign editing after creation** beyond status changes
  (draft → active) — no editing name/goal/dates from the UI yet.
- **CSV column matching is a fixed small set** (`name`/`full name`,
  `phone`/`phone number`/`mobile`, `relationship`/`relation`, all
  case-insensitive) in `AddContacts.tsx` — no user-facing column-mapping
  UI if someone's export uses different headers.
- **Sport theme shapes are shared across related sports** (e.g. all
  marked-field sports use the same `dashedLine` visual) — color and
  marker glyph carry the rest of the distinction rather than every one of
  the 18 themes having fully bespoke geometry. See `sportThemes.ts`.
- **No image/logo per theme** — themes are color + shape + a single emoji
  glyph, no custom illustration work.
- **No tests**, including none for RLS policies — verify manually with a
  non-admin session after changing a policy.
- **`src/lib/data/campaigns.ts` uses the service-role client**, not the
  user's session — fine for server-rendered pages, but means it doesn't
  exercise RLS. RLS is what protects direct anon-key access (mobile,
  future code) instead.

## Migration path (MVP → multi-tenant)

See `ROADMAP.md` for the full list. The short version: everything in the
donation flow, checkout, webhook, and leaderboard/message-wall queries
already works per-organization/per-campaign and should NOT need to
change. What changes is (1) how `getActiveOrganizationId()` resolves the
org, (2) building org onboarding and admin UI on top of the existing
schema.

See `MOBILE.md` for the migration path to a React Native mobile app —
short version: RLS + the Bearer-token auth support already do most of
what's needed; a mobile app queries Supabase directly for reads and hits
the same API routes for writes.

## Commands

```
npm run dev     # local dev server
npm run build   # production build
npm run lint    # lint
```

No test runner is configured yet — see ROADMAP.md.
