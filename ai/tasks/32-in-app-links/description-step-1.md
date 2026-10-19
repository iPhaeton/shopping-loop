# Step 1 — Privacy, Terms and Support links on Account

User requests (2026-10-19), verbatim, in order:

1. "Implement Phase 2 of the free plan" — `ai/suggestions/app-store-release-free.md` § Phase 2: the
   paid plan's 2.3, "Put Privacy Policy, Terms and a `support@shopping-loop.com` contact link on
   AccountScreen". Apple wants the privacy policy reachable inside the app, not only in the store.
2. Layout, chosen in plan mode: "Quiet text footer (Recommended)" — small links under the Delete
   account card, above the hills; no new card.
3. Support link, chosen in plan mode: "Web Support page only" — always
   `https://shopping-loop.com/support`, never `mailto:`. Overrides request 1's contact link.

The plan was approved in plan mode on 2026-10-19. This description is the spec.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Three links, in order: Privacy Policy, Terms of Use, Support** — the site's own page names (`scripts/site/render.mjs` footer). Each a `Pressable`, `accessibilityRole="link"`, `accessibilityLabel` = its text. |
| D2 | **Language from the active catalog:** `i18n.locale === 'pl'` → `/pl/privacy`, `/pl/terms`. Every other locale, `pseudo` included → `/privacy`, `/terms`. Support is always `/support` (no `pl/support.md`, by [site-pages-markdown-conventions](../../kb/entries/site-pages-markdown-conventions.md)). |
| D3 | **`Linking.openURL(url).catch(() => {})`** from `react-native` (Safari on iOS, a new tab on web via RNW's `window.open(url, '_blank', 'noopener')`). Not `expo-web-browser`: a new native module means the user rebuilds the dev client. |
| D4 | **Look:** after the cards View, before `spacer` (its `minHeight: 64` keeps the sun off the links). A centred row, `flexWrap: 'wrap'`, separated by gaps, not `·` (a dot could strand at a wrapped line's end: German is ~370 pt against 350). 15/21 `fonts.sans`, `textSecondary`, underlined; `hitSlop` to ≥ 44 pt targets. The signed-off mockup overrides these numbers. |
| D5 | **`src/lib/siteLinks.ts`:** `SITE = 'https://shopping-loop.com'`, `siteUrl(page: 'privacy' \| 'terms' \| 'support', locale: string)`. No imports. |
| D6 | **Three new Lingui messages**, comments saying what each opens. No paid translation without the owner's go-ahead; until then `lingui compile` fills them from `en`. |
| D7 | **Mockup first** ([phone-is-the-product](../../kb/entries/phone-is-the-product.md)): the harness's `account` scene gets `links`; scenes `account-screen-links` (= `account-screen-blocked` + `links`) and `check-account-links-de`. The user signs off the PNGs before app code; only then `account-screen-links*` go into `ai/ux/primary/`. |

## Files

- `ai/ux/source/mock.js`, `ai/ux/source/README.md` — `links` on the `account` scene, its measure, the two scenes.
- `ai/ux/primary/account-screen-links-quiet-horizon{,-moonlit}.png` — new, after sign-off.
- `src/lib/siteLinks.ts` — new.
- `src/screens/AccountScreen.tsx`, `src/screens/AccountScreen.test.tsx`.
- `src/locales/*/messages.{po,ts}` — extract and compile.

## Verification

1. `npx jest src/screens/AccountScreen.test.tsx`, `npm test`, `npm run typecheck`, `npm run i18n:check`, `npm run kb:audit`.
2. Tests: each link by role `link` + name opens its URL; under `pl` Privacy/Terms open `/pl/`, Support does not; a rejected `openURL` does not throw.
3. Web, local stack, Playwright at 390×844: Account → scroll → each link opens a new tab at its URL.
4. iOS simulator (iPhone 18 Pro), JS only: Account scrolled to the bottom, Day and Night; Privacy Policy opens Safari at `/privacy`; under `pl` (`set-locale` flow) at `/pl/privacy`. Shots in `screenshots/`, Account only.
5. Site pages: no change — the links collect nothing.
