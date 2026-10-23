# Step 2 — implementation log: the in-app `STAGING` marker

Date: 2026-10-23. Spec: [description-step-2.md](description-step-2.md). Base: `08ab6e5` (step 1).

User requests after the spec, verbatim, in order:

1. "Implement step 2" (plan approved as written).
2. Colours: "theme.ts, like `google` (Recommended)" — over the spec's literals-in-the-component (below).
3. Sign-in for the web shots: "Signed in" (owner signed in to staging in the Playwright browser).
4. Phone check: "Looks right" — iPhone 13, dev client via `npm start`; size and position signed off as built.

## What was built

| file | change |
|---|---|
| `src/lib/supabaseTarget.ts` | `PRODUCTION_URL = 'https://squnmieznquwjqchhxrc.supabase.co'`; `onStaging()` = `pickTarget() === 'cloud' && targets.cloud.url?.replace(/\/+$/, '') !== PRODUCTION_URL` (plain strings, no `URL`); one sentence on `pickTarget()`'s comment: `cloud` = staging from a dev `.env` and EAS `preview`, production only from EAS `production`. Still exactly four `process.env.EXPO_PUBLIC_SUPABASE_(URL\|ANON_KEY)_(LOCAL\|CLOUD)` strings — comments included. |
| `src/lib/supabaseTarget.test.ts` | D8, four cases via new `onStagingIsolated(os, isDevice, cloudUrl)`: simulator + staging URL → false; phone + staging URL → true; phone + `PRODUCTION_URL` → false; phone + `PRODUCTION_URL + '/'` → false. |
| `src/components/StagingMarker.tsx` | new, presentational: full-width absolute strip, `top: Math.max(0, insets.top - 14)`, `alignItems: 'center'`, `style.pointerEvents: 'none'`, `accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`; pill 14 tall, radius 7, padding 7, `fonts.sansSemiBold` 10/14, letter spacing 0.6, `allowFontScaling={false}`; literal text `STAGING`, no Lingui. Styles via `themedStyles(() => …)`. |
| `src/theme.ts` | `export const staging = { fill: '#FFB300', ink: '#1A1A1A' }` beside `google`, outside `Palette`, commented as not part of the design. |
| `App.tsx` | `{onStaging() && <StagingMarker />}` as `SortProvider`'s last child, after `SessionProvider` — inside both gates (`ThemeProvider`: fonts + preference; `SortProvider`: saved sorts), drawn above `RootNavigator`. One sentence on the file's doc comment. |
| `README.md` | one paragraph after the "Three databases" table: the pill, where it lives, worked out from the cloud address. |
| `ai/tasks/35-testflight-staging/screenshots/` | `web-staging-{sign-in,lists,list-detail,account}.png`, `web-local-sign-in.png`. |

## Deviations from the spec, and why

1. **Colours in `theme.ts`, not the component (D3).** `theme-tokens-only`'s `verify:` fails on any
   hex outside `src/theme.ts`. The owner chose the `google` precedent (a non-`Palette` export, same in
   both themes) over exempting the component in the KB check. D3's reason — nobody reads the marker
   as design — is carried by the export's comment and its absence from `Palette`.
2. **`onStaging()` is called in `App.tsx`, not inside the component (D4: "returns `null` unless
   `onStaging()`").** `supabase-client-module-boundary`'s `verify:` fails on any `src/components/*`
   file but `UserAutocomplete` importing `../lib/`. Behaviour is identical; the component takes no
   data at all. Not asked — no behaviour choice involved.
3. **`fonts.sansSemiBold`, not a system font with `fontWeight` (my plan, not the spec).**
   `theme-tokens-only` bans `fontWeight` in any `.tsx` and `StyleSheet.create` outside
   `themedStyles`. The spec only says "small semibold", which this satisfies.
4. **`Math.max(0, …)` on the offset.** Web's `insets.top` is 0; without the clamp the pill sits at
   y −14 and D2's "the browser pointed at cloud shows it" fails.

D8's choice: **`jest.isolateModules` re-require, not a pure `isProductionUrl()`.** It tests
`onStaging()` exactly as `App.tsx` calls it, including its read of `targets.cloud.url`, which is
fixed at module load; and it reuses the file's existing isolation pattern (`targetsIsolated`).

## Verification

1. `npm test` 53 suites / 1219 tests pass (was 1215; +4). `npm run typecheck` clean.
   `npm run kb:audit`: 87 entries, 80 checked, 0 errors, 4 ground-moved warnings (uncommitted
   `supabaseTarget.ts`, its test, `theme.ts`). `npm run i18n:check`: sync, compiled and email all
   PASS — no message added.
   - Before deviations 1–3 the audit failed twice: `supabase-client-module-boundary` (the
     component's `../lib/supabaseTarget` import) and `theme-tokens-only` (hex literals,
     `StyleSheet.create`, `fontWeight`).
2. **Web, staging, 390×844.** `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET` line is commented out; 8081
   was free. `EXPO_PUBLIC_SUPABASE_TARGET=cloud CI=1 npx expo start --web --clear`.
   - Sign in: pill at (164, 0, 62×14), computed `pointer-events: none` on strip and pill,
     `elementFromPoint` at its centre returns the screen underneath, background `rgb(255, 179, 0)`,
     font `NunitoSans_600SemiBold`. Covers nothing.
   - Owner signed in to staging in that browser. Lists: pill ends 2px above the title row. List
     detail: pill's bottom edge touches `Rename`'s top border (~1px; `HEADER_GAP` 13 on an inset of
     0) — web only, taps pass through; on a phone there are 13pt between them. Account: clear.
   - `aria-hidden` is absent on web and the snapshot lists `generic: STAGING`: React Native Web
     0.21 ignores `accessibilityElementsHidden` and `importantForAccessibility`, as for every
     decorative overlay in the app.
3. **Web, local.** `EXPO_PUBLIC_SUPABASE_TARGET=local … --clear`: Sign in, no `STAGING` text in the
   DOM. The bundle still contains staging's ref (`.env`'s cloud pair is inlined; the pick is at
   runtime). Console: one 400 on `127.0.0.1:54321/auth/v1/token?grant_type=refresh_token` — a stale
   local session from an earlier run, unrelated. The `props.pointerEvents is deprecated` warning
   appears with and without the marker: it comes from the older overlays' prop, not this one.
4. **Owner, iPhone 13, dev client:** "Looks right" — size and position kept as built.
5. Production half (no marker on a `production` build): step 3 and the release plan's Phase 4.

`site/free` unchanged: the marker collects nothing and changes no processor.

## Problems and slips

- Planned literals in the component, a system font with `fontWeight: '600'` and a module-scope
  `StyleSheet.create`; the plan read `supabase-target-picked-at-runtime`'s check but not
  `theme-tokens-only`'s or `supabase-client-module-boundary`'s. The audit caught all three.
- Playwright's browser Back from List detail went to `about:blank` (the app has no web history);
  re-navigating to 8081 kept the session.

## Candidate facts for the librarian

- The marker is worked out from the address: `onStaging()` in `supabaseTarget.ts`, true when
  `pickTarget()` is `cloud` and the cloud URL (trailing `/` stripped) is not `PRODUCTION_URL`. Why:
  a flag could disagree with the address in either direction. `PRODUCTION_URL` and
  `[remotes.production]`'s `project_id` name the same ref — a `verify:` candidate:
  `grep -o 'https://[a-z]*\.supabase\.co' src/lib/supabaseTarget.ts` vs. the remote block.
- Untranslated (`STAGING`, like `ShoppingLoop`) and hidden from VoiceOver/TalkBack on native; on web
  it stays in the accessibility tree (React Native Web 0.21 ignores both props).
- Not part of the design: never in a mockup or sign-off shot (the simulator runs local); its
  colours are `theme.ts`'s `staging` export, outside `Palette`, like `google`.
- Signed off on the owner's iPhone 13 (dev client, staging), not the simulator, 2026-10-23.
- `App.tsx` makes the `onStaging()` call; the component imports nothing from `lib/`.
