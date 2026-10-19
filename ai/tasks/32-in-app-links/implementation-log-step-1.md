# Step 1 — implementation log: Privacy, Terms and Support links on Account

Date: 2026-10-19. Spec: [description-step-1.md](description-step-1.md). Closes Phase 2 of
`ai/suggestions/app-store-release-free.md` (the paid plan's 2.3).

User requests after the spec, verbatim:

4. Mockup sign-off: "Looks good — build it" (the other offers were the main text colour, or no
   underline).
5. "Do not test on simulator" — interrupted the Maestro run right after the iPhone 18 Pro was
   booted. Spec verification step 4 is dropped. Web stood in, as in task 29.

## What was built

| file | change |
|---|---|
| `src/lib/siteLinks.ts` | new. `SITE`, `SitePage`, `siteUrl(page, locale)`: `pl` → `/pl/privacy`, `/pl/terms`; Support always `/support`; every other locale (including `pseudo`) → English. |
| `src/screens/AccountScreen.tsx` | `const { i18n, t } = useLingui()`. `siteLinks` array (3 `t` messages). A `View` `styles.links` after the cards View, before `spacer`. Each link is a `Pressable` (`accessibilityRole="link"`, `accessibilityLabel` = text, `hitSlop={12}`, pressed opacity 0.6) wrapping a `Text` `styles.link`. `onPress` → `void Linking.openURL(siteUrl(page, i18n.locale)).catch(() => {})`. |
| `src/screens/AccountScreen.test.tsx` | `describe("the website's pages")`: `it.each` over the 3 English names → URL; `pl` (`i18n.loadAndActivate` with the `pl` catalog; `finally` re-activates `en`) presses the three links by position, because `renderScreen` waits on the English `Sign out`; a rejected `openURL` leaves the screen up. |
| `src/locales/*/messages.{po,ts}` | +3 messages: `LcET2C` "Privacy Policy", `PSGjEt` "Terms of Use", `XYLcNv` "Support". Untranslated in all 19 locales, so they render in English. |
| `ai/ux/source/mock.js` | `account` scene `links` (`true` = English, or an array); `SITE_LINKS`; `HorizonFooter`'s root gets class `footer`; framed `measure` adds `links` ([text, [top, bottom], [left, right]]) and `footer`. Scenes `account-screen-links`, `check-account-links-de`, `check-account-links-ru`, all with `end: true`. |
| `ai/ux/source/README.md` | `links` on the `account` scene; the new measure keys. |
| `ai/ux/primary/account-screen-links-quiet-horizon{,-moonlit}.png` | new, signed off. The resting Account design is now this, scrolled to the end. `account-screen-blocked*` is still the top half. |

Styles (= mockup): links row `flexDirection: 'row'`, `flexWrap: 'wrap'`,
`justifyContent: 'center'`, `columnGap: 24`, `rowGap: 8`, `marginTop: 20`, `paddingHorizontal: 20`.
Text is `fonts.sans` 15/21, `colors.textSecondary`, `textDecorationLine: 'underline'`.

## Mockup geometry (390×844, `end`, measure=1)

- English: the last card ends at y 569. The links take 589–610 on one line. Ink x ranges are
  53.3–145.8, 169.8–258.2 and 282.2–336.7. HorizonFooter starts at 674 (the spacer's `minHeight: 64`).
- German (`Datenschutzerklärung`, `Nutzungsbedingungen`, `Support`): two lines. The first two words
  share line 1 (x 32.3–357.7, inside the 20 pt padding); `Support` is alone on line 2.
- Russian: `Политика конфиденциальности` alone on line 1; the other two on line 2. Nothing is
  clipped in any scene.
- The footer is below the fold at rest: the Delete account card already reaches about y 814. It is
  seen only after scrolling, hence `end`.

## Decisions taken in the doing

- **Gaps, not `·` separators.** With dots, a wrapped line could end on a stranded dot. The
  German check shows the wrap.
- **No `mailto:`** (request 3). The support address is reachable through the Support page.
- **`Linking`, not `expo-web-browser`.** The links leave the app for Safari. An in-app sheet would
  need a new native module, and so a dev-client rebuild by the user.

## Problems hit

- **The Playwright profile held an old local session** stuck on Set name (an account with no name,
  and "seq 4" typed in the field). Fixed by clearing that origin's `localStorage`
  (`sb-127-auth-token`), then signing in as `maya3@example.com` with the code from Mailpit's API
  (`/api/v1/search?query=to:…`, then `/api/v1/message/<id>`).
- **Booting the iPhone 18 Pro swamped the 8 GB Mac.** The load average reached 84, from
  first-boot simulator daemons such as SpringBoard, contactsd and searchd. A
  `simctl spawn … defaults read` then hung past 120 s. The user stopped simulator testing
  (request 5), and the simulator was shut down. The scratch Maestro flows were never run.
- `translate.mjs --dry-run` also prices a **review of the whole catalog** ($10.79), but a plain run
  never reviews. With `--message <id>` the review is priced and run for just those ids.

## Verification

1. `npx jest src/screens/AccountScreen.test.tsx`: 40/40. `npx jest`: 53 suites, 1214 tests, all
   passing. `npm run typecheck` is clean.
2. `npm run i18n:extract` shows 291 messages, 3 missing in each of the 19 locales.
   `npm run i18n:compile`. `npm run i18n:check` passes both halves.
3. `npm run kb:audit`: 0 errors. 3 "ground moved" warnings, from uncommitted changes to files that
   `phone-is-the-product`, `queries-go-through-a11y-labels` and
   `theme-provider-suites-fake-the-clock` cite.
4. **Web**, local stack (`EXPO_PUBLIC_SUPABASE_TARGET` unset, nothing already on 8081), Playwright
   at 390×844, as `maya3@example.com`:
   - Account → each link opens a new tab at `https://shopping-loop.com/{privacy,terms,support}`,
     and Account stays up.
   - With `__setDevLocale('pl')`, they open `/pl/privacy`, `/pl/terms` and `/support`.
   - RNW renders each link as a `div` with `role="link"`.
   - The links' x positions match the mockup to 0.1 pt (53.3, 169.8, 282.2). They sit about 20 pt
     under the Delete account card.
5. **Not verified on any phone** (request 5): not the look against the mockup, not Safari opening
   from a tap, and not the 44 pt hit slop on a real touch.
6. Site pages: unchanged. The links collect nothing new.

## Still owed

- ~~Translations~~. Done the same day by the owner, in their own terminal: a translation run, then
  a review of the 3 ids (round 5 in `ai/tasks/29-languages/translation-review.{json,md}`, 0 flags).
  `npm run i18n:check` passes. Its "Missing message ID, skipping" warning about
  `NotificationsScreen`'s runtime `<Trans {...sentence(…)}>` predates this step, since that file is
  untouched. `npx jest` passes: 53 suites, 1214 tests, every locale rendered by
  `src/i18n/catalogs.test.tsx`.
  - **`pl` hand-edited to the site's page names, at the owner's choice (2026-10-19, "Match the
    site").** The model gave `PSGjEt` "Warunki korzystania" and `XYLcNv` "Wsparcie". They are now
    "Regulamin" and "Pomoc", as on the site's Polish footer, written by hand into
    `src/locales/pl/messages.po` and then compiled. `LcET2C` "Polityka prywatności" already matched.
    **A `--force` of `PSGjEt` or `XYLcNv` in `pl` undoes this**, the same trap as the owner's 11
    hand-edited `pl` name messages. After the edit, `i18n:check` passes and
    `npx jest src/i18n src/screens/AccountScreen.test.tsx` passes 143/143.
- A phone check of Account's foot (look, tap → Safari, `pl` → `/pl/privacy`), when the user allows
  it.
- `ai/suggestions/app-store-release-free.md` § Phase 2 can be marked done. That file has the user's
  own uncommitted edits, so it was left alone.
