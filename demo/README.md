# Local demo scaffolding (not part of the build)

These files let the app run with **no Supabase and no Stripe** — canned
data, a fake checkout, and a mounted copy of the legacy v1 donation page.
They were pulled out of `src/` so the production build never includes
them. Nothing here is imported by the app.

## Contents

- `mockData.ts` — canned campaigns/leaderboards/messages (tennis, football,
  theatre), three of them tuned to sit over goal so the goal-reached
  celebration shows.
- `legacy-donate-route/` — the old `src/app/legacy-donate/[slug]/` route:
  a running copy of `legacy/tennis-donation-page-v1/` for side-by-side
  comparison with the current `/donate/[slug]`.
- `ProgressCourtLine.tsx` — the v1 progress element the legacy route needs.

## Re-enabling the demo

1. `cp demo/mockData.ts src/lib/mockData.ts`
2. `cp -r demo/legacy-donate-route src/app/legacy-donate`
3. `cp demo/ProgressCourtLine.tsx src/components/ProgressCourtLine.tsx`
4. In `src/lib/data/campaigns.ts`, re-add at the top of
   `getParticipantBySlug`, `getLeaderboard`, `getPublicMessages`:
   ```ts
   import { isMockMode, mockParticipantBySlug, mockLeaderboard, mockPublicMessages } from "@/lib/mockData";
   // ...then as the first line of each:
   if (isMockMode()) return mock<Thing>(arg) as any;
   ```
5. In `src/app/api/checkout/route.ts`, re-add after the amount check:
   ```ts
   if (process.env.MOCK_MODE === "1") {
     return NextResponse.json({ url: `${process.env.NEXT_PUBLIC_SITE_URL}/donate/thank-you?mock=1&amount=${amountCents}` });
   }
   ```
6. Create `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://mock.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=mock
   SUPABASE_SERVICE_ROLE_KEY=mock
   STRIPE_SECRET_KEY=sk_test_mock
   STRIPE_WEBHOOK_SECRET=whsec_mock
   MVP_ORGANIZATION_ID=00000000-0000-0000-0000-000000000001
   MVP_ORGANIZATION_STRIPE_ACCOUNT_ID=acct_mock
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   MOCK_MODE=1
   ```

Demo slugs: `/donate/jordan-lee` (tennis, in progress), `/donate/marcus-reed`
(football, over goal), `/donate/ava-sinclair` (theatre, over goal),
`/legacy-donate/jordan-lee`.
