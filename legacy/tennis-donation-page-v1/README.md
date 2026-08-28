# Legacy: tennis-only donation page (v1 design pass)

This is a preserved snapshot of the donation page exactly as it was after
the first design pass — a bespoke, tennis-specific design with a single
signature element (a court baseline with a tennis-ball marker), before
the page was generalized into the multi-sport theme system.

**This code is not wired into the app.** It's reference-only, kept
because you asked to see the original. The live donation page now lives
at `src/app/donate/[slug]/page.tsx` and uses `ProgressTrack.tsx` +
`sportThemes.ts` to support 18 sports/activities, of which `tennis` is
one theme entry (see `SPORT_THEMES.tennis` in
`src/lib/sportThemes.ts`) — that entry uses the same colors as this
original design (`#2B4C36` court green, `#CFE05C` tennis-ball chartreuse)
so the tennis experience today is a close cousin of this original, not a
replacement of it.

## Differences from the current multi-sport version

- **`ProgressCourtLine.tsx`** (this folder) only ever drew one shape: a
  straight baseline with a circular ball-shaped ring marker (no glyph
  inside it). The current `ProgressTrack.tsx` generalizes this into 7
  shapes and puts an emoji glyph inside the marker.
- **Colors were hardcoded Tailwind tokens** (`text-court`, `bg-court`,
  `border-ball`, defined once in `tailwind.config.ts`) rather than a
  runtime CSS variable. The current version sets `--accent` per-campaign
  so `DonationForm.tsx`/`Leaderboard.tsx`/`MessageWall.tsx` can react to
  whichever sport theme is active, which is why those files now use
  `bg-[var(--accent)]` instead of `bg-court`.
- **No sport picker existed** — every campaign got this exact look,
  because tennis was the only sport this app was built for at the time.

## Files in this folder

- `page.tsx` — the donation page as it looked (paste into
  `src/app/donate/[slug]/page.tsx` to restore, along with the other files
  below)
- `ProgressCourtLine.tsx` — the signature progress element
- `DonationForm.tsx`, `Leaderboard.tsx`, `MessageWall.tsx` — the
  supporting components as they looked at this point (using static
  `court`/`clay`/`ball` Tailwind color tokens, not the `--accent` CSS
  variable the live versions use now)
