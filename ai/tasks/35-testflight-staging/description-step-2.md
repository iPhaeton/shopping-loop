# Step 2 — the in-app `STAGING` marker

User requests: as in [description-step-1.md](description-step-1.md); this step answers no. 4, "A
visible marker in TestFlight builds is needed". The owner accepted the suggestion's design ("That is
a good solution"). Source: `ai/suggestions/testflight-staging.md` § "The staging marker (D4)" at
`ad7541c`. Prepared 2026-10-22, **not started**.

**Depends on step 1:** `PRODUCTION_URL` needs `<PROD>`, the ref recorded in step 1's log.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **The marker is worked out from the database address, never set by a flag.** <ul><li>`src/lib/supabaseTarget.ts` gets `export const PRODUCTION_URL = 'https://<PROD>.supabase.co'` and `export function onStaging(): boolean`.</li><li>`onStaging()` is true when `pickTarget() === 'cloud'` and `targets.cloud.url`, with any trailing `/` removed, is not `PRODUCTION_URL`.</li><li>Compare plain strings: React Native's `URL` has no `host` (see `src/i18n/devLink.ts`).</li><li>Why: a separate `EXPO_PUBLIC_` flag could say staging while the app talks to production, or say nothing while a production build talks to staging.</li></ul> |
| D2 | **Where it shows:** browser and simulator on local, no; dev phone (staging), yes; `testflight` build, yes; `production` build, no. The browser pointed at cloud with `EXPO_PUBLIC_SUPABASE_TARGET=cloud` shows it, and that's correct. |
| D3 | **What it looks like.** <ul><li>A pill reading `STAGING`, centred, its bottom edge on `insets.top`.</li><li>Roughly 14pt tall, with small semibold text, upper case as written.</li><li>Two literal colours in the component: an amber background and near-black text, the same in Day and Night. They are deliberately not in `src/theme.ts`, so nobody reads the marker as part of the design.</li><li>Why that spot is free on every screen: `ScreenHeader`'s row sits at `insets.top + HEADER_GAP`, Lists' title row at `insets.top + spacing.lg`, and List detail's and Sharing's pinned headers at `insets.top`. Above that line there is only the status bar's clock and icons, at the sides.</li><li>The owner settles the final size and position on the iPhone 13, under its notch.</li></ul> |
| D4 | **One overlay, drawn last.** <ul><li>A new `src/components/StagingMarker.tsx` returns `null` unless `onStaging()`.</li><li>`App.tsx` renders it once, inside `ThemeProvider` and after the subtree that holds `RootNavigator`. It then appears under the same gate as the first screen (fonts loaded) and draws on top of every screen.</li><li>No screen uses a native modal. System sheets, alerts and the native launch screen cover it, which is accepted.</li></ul> |
| D5 | **No taps, hidden from VoiceOver.** `style={{ pointerEvents: 'none' }}`, not the deprecated prop, plus `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"`. The accessibility tree then matches production's, and so do the tests and Maestro queries that go through it. |
| D6 | **Not translated, no Lingui message**, like `ShoppingLoop` in `AuthFrame`. Testers only. No catalog changes. |
| D7 | **The KB check in `supabase-target-picked-at-runtime` must keep passing.** `supabaseTarget.ts` keeps exactly four `process.env.EXPO_PUBLIC_SUPABASE_(URL\|ANON_KEY)_(LOCAL\|CLOUD)` reads, so `onStaging()` reads `targets.cloud.url` and never `process.env`. No other non-test file reads `process.env.EXPO_PUBLIC_SUPABASE*`, including `StagingMarker.tsx`. |
| D8 | **Tests** go in `src/lib/supabaseTarget.test.ts`, steering `Platform.OS`, `Device.isDevice` and `EXPO_PUBLIC_SUPABASE_TARGET` as its existing tests do. Cases: <ul><li>local, false;</li><li>cloud with staging's address, true;</li><li>cloud with `PRODUCTION_URL`, false;</li><li>cloud with `PRODUCTION_URL + '/'`, false.</li></ul> `targets` is read when the module loads, so the cloud address is set before a `jest.isolateModules` re-require, or the comparison is split into a pure `isProductionUrl(url)` that is tested directly. The implementer picks one and logs why. |
| D9 | **Screens and sign-off.** <ul><li>The simulator runs local, so it never shows the marker, and mockups and sign-off shots stay as they are ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)).</li><li>The marker's own look is signed off on the owner's iPhone 13. That is where it really shows: the dev client there picks up the change through Metro, and nothing gets rebuilt.</li><li>Agents check it on web only; the simulator only if the owner asks.</li></ul> |

## Files

- `src/lib/supabaseTarget.ts`: `PRODUCTION_URL` and `onStaging()`, plus one sentence on
  `pickTarget()`'s doc comment saying which project `cloud` means in each place.
- `src/lib/supabaseTarget.test.ts`: D8.
- `src/components/StagingMarker.tsx`: new.
- `App.tsx`: renders it (D4).
- `README.md` § databases: one line on the marker.

## Verification

1. `npm test`, `npm run typecheck`, `npm run kb:audit`, `npm run i18n:check`. The last should pass
   unchanged, proving no message was added.
2. **Web at 390×844 (Playwright), staging.** Read `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET`, check that
   nothing else is serving on 8081, then start with `EXPO_PUBLIC_SUPABASE_TARGET=cloud` set in the
   shell.
   - Sign in shows the marker and nothing is covered.
   - For Lists, List detail and Account, ask the owner to sign in to staging in that browser; never
     work around sign-in. Shoot those four screens only.
3. **Web, local.** Run `npm run web` with the target on local: no marker.
4. **Owner, dev phone** (`npm start`): the marker clears the iPhone 13's notch and the clock, Back
   and the top-right pills still respond. The final size and position come from here.
5. The production half, with no marker on a production build, is checked in step 3 and at the
   release plan's Phase 4.

## Afterwards

Write the implementation log, then run `/librarian deposit 35`. Candidate facts:

- the marker is worked out from the address, and why;
- it is untranslated and hidden from VoiceOver;
- it is not part of the design, and never appears in a mockup or a sign-off shot;
- it is signed off on the phone, not the simulator;
- a candidate `verify:` check: `PRODUCTION_URL`'s ref equals `[remotes.production]`'s `project_id`.

Entries likely touched: `supabase-target-picked-at-runtime`, `scope-boundaries` (its never-translated
list), `phone-is-the-product`.
