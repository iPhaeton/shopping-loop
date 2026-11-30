# Step 1 — Apple's rating dialog after a finished list, a Rate link on Account, privacy pages

User request (2026-11-30), verbatim:

1. "Create a task for ai/suggestions/app-rating.md - implement the suggestion and alternative A"

Source: [ai/suggestions/app-rating.md](../../suggestions/app-rating.md) at `afa7302`. "The
suggestion" is its proposal (Apple's dialog when a list is finished). "Alternative A" is its first
alternative (a "Rate ShoppingLoop" link on Account). Its reasons, costs and its other two
alternatives (review gating, asking on launch, both refused) stand. This description is the spec
and wins wherever the two differ (next section). Prepared 2026-11-30, **not started**: the step
begins on the owner's go-ahead.

**Branch: `main`.** The feature ships in the next store release, 1.1.0: `main`'s `app.json`
version, and `backlog/new_release.txt` lists "Ratings" for it. Every path below is `main`'s.
`feat/ai-chat-voice` has moved most of these files into folders under the coding rules. Carrying
the task there is not part of it ("Carrying it to the chat branches" below).

Task 51 in two steps:

| step | delivers | who |
|---|---|---|
| 1 (this) | Account's mockup with the link, signed off; `expo-store-review`; the prompt; the link; jest; the new message extracted and compiled from English; privacy pages EN + PL. No build, no translation, no simulator | agent; the owner signs off the mockup |
| 2 | the new message in the 19 translated languages; a dev client carrying `expo-store-review`; on the iOS simulator, the dialog at the third finished list and the link opening the review page | owner translates and builds; agent checks on go-ahead |

The release is not a step: 1.1.0's production build is task 50 step 3, put off by the owner on
2026-11-30 ([description-step-2.md](description-step-2.md) § Release).

## Where this differs from the suggestion

- **1.1.0, not 1.0.2, and still a store release.** `main` has had `expo-updates` since task 50
  (`db7a175`), so "There is no `expo-updates`" no longer holds. It changes nothing: the runtime
  version is a fingerprint of the native layer (KB `ota-updates-publish-through-the-script`), so no
  update can bring a new native module to a build made without it. `main` has made no build with
  `expo-updates` yet, so 1.1.0's first build carries this from the start.
- **Alternative A is built now, beside the prompt** (request 1), not later. Both are iOS only (D3).
- **"Finished" has three more conditions** (D1): `itemsLoaded`, the role check `toggleItem` makes,
  and a live list. `nextLive` means nothing until `itemsLoaded` is true (its comment in
  `src/state/types.ts`), and a tick `toggleItem` refuses must not count.
- **TestFlight counts nothing** (D5): availability is checked before the counter is touched.
- **The counter is read, decided and written in one `inOrder` job** (D4), so two quick finishes
  cannot both read the old count.
- **A paragraph of its own on the privacy pages, not one more item in the existing list** (D9). That list follows
  "To work without an internet connection", and its bullets say signing out and deleting the
  account remove things. The counter survives both, as Expo's paragraph beneath already words it.
- **`jest.setup.ts` gets a default mock** (D7). `jest-expo`'s preset runs every suite as iOS, so
  `ListDetailScreen` tests that tick a list's last item would reach the prompt.
- **A mockup comes before the link's code** (D8), as task 32's links did (KB `phone-is-the-product`).

## Decisions — settled

D1–D3 and D9 come from the suggestion. D4–D8 and D10 add detail it left open, and are not
confirmed one by one.

| # | decision |
|---|---|
| D1 | **When a list counts as finished.** `finishesList(list, itemId)`, a pure function in a new `src/state/finishesList.ts`, judged on the list as it is just before the tick. True when all hold: <ul><li>`canEditItems(list.role)` (`src/state/roles.ts`), which `toggleItem` (`src/state/useListWrites.ts`) checks before writing, and `list.deletedAt === null`: nobody shops from a binned list;</li><li>`list.itemsLoaded && list.nextLive === null`: every live row is on the device. Paged items (`List.nextLive`) leave "every item done" unknowable otherwise;</li><li>the item is in `liveItems(list)` (`src/state/listsReducer.ts`) with `doneAt === null`: a tick, not an untick;</li><li>every other item of `liveItems(list)` has `doneAt !== null`. Binned rows count neither way.</li></ul> Only a tap on `ListDetailScreen` counts. A tick arriving from another member never does. Unticking and re-ticking the last item counts again; D2's limits absorb it. |
| D2 | **When to ask.** `nextRatingStep(record, now)`, pure, in a new `src/lib/ratingPrompt.ts`, returning `{ record, ask }`: <ul><li>`finished` goes up by 1 on every call;</li><li>`asks` keeps only those less than 365 days before `now`;</li><li>`ask` ⇔ `finished` (after the increment) ≥ 3, fewer than 3 asks kept, and either none kept or the newest at least 120 days before `now`;</li><li>on an ask, `now` joins `asks`.</li></ul> A day is 86,400,000 ms. Stored dates are compared as they are: a device clock moved back only delays the next ask. The limits are the app's own, under Apple's (at most 3 dialogs a year). |
| D3 | **iOS only**, `Platform.OS === 'ios'`, for the prompt and the link. Android has no Play listing, web cannot show the dialog, and the link rates the iOS app. The prompt also needs `StoreReview.isAvailableAsync()` to resolve `true`: Expo's v57 page says it is `false` on TestFlight and on web. |
| D4 | **The counter**, in `src/lib/ratingPrompt.ts`, modelled on `src/lib/themePreference.ts`: <ul><li>one AsyncStorage key, `rating-prompt`, per device. Never per account, never sent anywhere. Signing out and deleting the account leave it;</li><li>JSON `{ v: 1, finished: number, asks: string[] }`, `asks` as ISO timestamps, oldest first;</li><li>absent, unparseable, another `v`, or a field of the wrong shape: each reads as `{ finished: 0, asks: [] }`, "never asked";</li><li>the read, `nextRatingStep` and the write run as **one** `inOrder` job (`src/lib/storageQueue.ts`). `themePreference` reads outside the chain; this cannot, or two quick finishes both read the old count.</li></ul> |
| D5 | **The call.** `maybeAskForRating(now = new Date())` in `src/lib/ratingPrompt.ts`. It never rejects: any failure is swallowed, because a rating is not worth an error. In order: <ol><li>return unless `Platform.OS === 'ios'`;</li><li>return unless `await StoreReview.isAvailableAsync()`, so TestFlight stores nothing;</li><li>D4's job; return unless it says ask;</li><li>after a 1-second timer, so the tick is drawn first, `StoreReview.requestReview()`. The timer is not cancelled when the screen goes away, because the ask is already recorded.</li></ol> In `src/screens/ListDetailScreen.tsx`, `toggle` (the `useCallback` under "Ids in, so every row gets the same functions and `ItemRow`'s `memo` holds across renders") computes `finishesList` before calling `toggleItem`, and on `true` calls `void maybeAskForRating()`. It reads the list through a ref, so its dependencies stay `[toggleItem, listId]` and `ItemRow`'s memo holds. The reducer, the outbox and `useListWrites` do not change, and nothing in `src/state/` imports `expo-store-review`. |
| D6 | **The link.** On iOS only, Account's link row (`siteLinks` and the `links` view in `src/screens/AccountScreen.tsx`) gains a fourth link after Support, "Rate ShoppingLoop": <ul><li>it opens `APP_STORE_REVIEW_URL`, `https://apps.apple.com/app/id6818991409?action=write-review`, a new constant in `src/lib/siteLinks.ts`. The id is the one `scripts/site/render.mjs` holds as `APP_STORE_ID`. It opens with `Linking.openURL(url).catch(() => {})`, like the others. On an iPhone this opens the App Store's review form. The simulator has no App Store, so there Safari opens the page;</li><li>the same `Pressable` as the site links: `accessibilityRole="link"`, `accessibilityLabel` its text, `hitSlop` 12, the same styles;</li><li>never `StoreReview.requestReview()`: Expo's page says not to call it from a button, and iOS may show nothing;</li><li>no `ios.appStoreUrl` in `app.json`. `storeUrl()` and `hasAction()` stay unused, and `app.json` does not change;</li><li>one new Lingui message, written by KB `lingui-message-conventions`. Message `Rate ShoppingLoop`. Comment, in substance: "Link at the foot of the Account screen, shown on iPhone only: opens ShoppingLoop's page in the App Store at the form for rating and reviewing the app. Keep the name ShoppingLoop exactly as written. The links wrap onto another line when they don't fit." Run `npm run i18n:extract`, then `npm run i18n:compile`: every language shows the English until step 2. No translation here.</li></ul> |
| D7 | **jest.** `jest.setup.ts` mocks `expo-store-review` for every suite: `isAvailableAsync` resolves `false`, `requestReview` is a resolved `jest.fn()`. No existing suite then reaches the counter. Suites testing the prompt override it, and switch platforms with `Object.defineProperty(Platform, 'OS', …)`, as `src/screens/SignInScreen.test.tsx` does. |
| D8 | **Mockup first** (KB `phone-is-the-product`: the design is `ai/ux/primary/`, rendered by `ai/ux/source/`, never hand-drawn). In `ai/ux/source/mock.js`, beside `account-screen-links`: <ul><li>`account-screen-rate`: `account-screen-links` with `links: [...SITE_LINKS, 'Rate ShoppingLoop']`;</li><li>`check-account-rate-de` and `check-account-rate-ru`: `check-account-links-de`/`-ru` plus a guessed label (`ShoppingLoop bewerten`, `Оценить ShoppingLoop`), to see the row wrap.</li></ul> Render Day and moonlit and give the owner the PNGs. **The link's code waits for the owner's sign-off**; the prompt's does not. Then `account-screen-rate-quiet-horizon{,-moonlit}.png` go into `ai/ux/primary/`. `account-screen-links*` stay current, as the design for web and Android. If the owner wants the link somewhere else, the scene changes and the code follows it. Add the scenes to `ai/ux/source/README.md` beside task 32's. |
| D9 | **Privacy pages**, `site/free/privacy.md` and `site/free/pl/privacy.md`, Polish written to match the text around it. Under "Data stored on your device", a new paragraph after Expo's (which ends "Deleting the app does."), in substance: "On an iPhone, the app also keeps how many lists you have finished and when it last asked you to rate it, so that it asks rarely. Signing out and deleting your account don't remove these. Deleting the app does. The rating dialog is Apple's: a rating or review you give in it goes to Apple, and the app is never told whether you rated it or how." Nothing else changes: nothing leaves the device, so service providers, transfers and retention stay. The `[[TODO: publication date]]` lines stay; they are the owner's. `npm run site:build` must pass. Publishing is the owner's, before the 1.1.0 release (KB `site-pages-markdown-conventions`). |
| D10 | **`ai/suggestions/app-rating.md`:** one line under **Status**: "Became task 51 on 2026-11-30, with alternative A; `ai/tasks/51-app-rating/` supersedes this where they differ." No other edit. |

## Order

1. D8: render, and hand the PNGs to the owner.
2. `npx expo install expo-store-review`. SDK 57 bundles `~57.0.3`. Expo's v57 page names no config
   plugin (checked 2026-11-30). If the installed package ships an `app.plugin.js`, stop and ask
   before adding anything to `plugins`.
3. D1, D2, D4, D5, D7, D9 and D10, while the mockup waits.
4. D6, after the sign-off.

## Files

- `package.json`, lockfile: `expo-store-review`.
- `jest.setup.ts`: D7.
- `src/state/finishesList.ts`, `src/state/finishesList.test.ts`: D1.
- `src/lib/ratingPrompt.ts`, `src/lib/ratingPrompt.test.ts`: D2, D4, D5.
- `src/lib/siteLinks.ts`: D6's constant.
- `src/screens/ListDetailScreen.tsx`, `src/screens/ListDetailScreen.test.tsx`: D5.
- `src/screens/AccountScreen.tsx`, `src/screens/AccountScreen.test.tsx`: D6.
- `src/locales/*/messages.{po,ts}`: extract and compile.
- `ai/ux/source/mock.js`, `ai/ux/source/README.md`; `ai/ux/primary/account-screen-rate-quiet-horizon{,-moonlit}.png` after sign-off: D8.
- `site/free/privacy.md`, `site/free/pl/privacy.md`: D9.
- `ai/suggestions/app-rating.md`: D10.

## Verification

1. **jest:**
   - `nextRatingStep`: no ask at the 1st and 2nd finish; an ask at the 3rd; none at a 4th the same
     day; none 119 days after an ask, one at 120; with asks on days 0, 120 and 240, none on day 360
     (three in 365 days) and one on day 366 (day 0 has aged out); asks older than 365 days are
     dropped from the record it returns.
   - The stored record: absent, `not json`, `{ "v": 2 }` and `{ "v": 1, "finished": "x" }` each
     read as never asked; a written record reads back with both fields.
   - `finishesList`: `true` for a tick of the last undone live item. `false` for an untick, a tick
     of a non-last item, the last loaded item while `nextLive !== null`, `itemsLoaded` false, a
     reader, and a binned list. An undone binned item does not stop a list finishing.
   - `maybeAskForRating`, with `expo-store-review` mocked: `requestReview` is not called on `web`
     or `android`, nor when `isAvailableAsync` resolves `false`, and then nothing is stored. On
     `ios` with availability, it is called after the timer at the 3rd call and not at the 4th.
     Two calls started without awaiting between them store `finished: 2` (D4's single job).
   - `ListDetailScreen`, with `isAvailableAsync` resolving `true` and a stored `finished: 2`:
     ticking the last item of a fully loaded list calls `requestReview` after the timer; ticking
     any other item does not.
   - `AccountScreen`: on iOS, the link found by role `link` and name `Rate ShoppingLoop` opens
     `APP_STORE_REVIEW_URL`; on `android` and `web` it is absent; a rejected `openURL` does not
     throw. The three site links' tests pass unchanged.
2. `npm test`, `npm run typecheck`, `npm run i18n:check`, `npm run site:build` and
   `npm run kb:audit` all pass. A KB check that fails goes to the librarian, not into an `ai/kb/`
   edit.
3. **Web**, local stack, Playwright at 390×844 (read `.env`'s `EXPO_PUBLIC_SUPABASE_TARGET`
   first, KB `supabase-target-picked-at-runtime`): Account shows the three site links and no
   fourth; finishing a list works with no console error; `localStorage` holds no `rating-prompt`
   key. Neither the dialog nor the link can be seen on web: they are step 2's.
4. Not in this step: a build, the simulator, the translation.

## Carrying it to the chat branches

Not part of this task. When the owner carries it to `feat/ai-chat-voice`:

- the files go into that branch's folders (`src/screens/AccountScreen/`,
  `src/screens/ListDetailScreen/`, `src/state/listsReducer/`), and `npm run rules:check` must pass
  (KB `coding-rules`: a component's helpers live in `utils.ts` beside it);
- only a tap on the list screen counts. The assistant's ticks do not (D1);
- `expo-store-review` starts a new runtime there too. TestFlight build 11 never receives it by an
  update; a new TestFlight build does.

## Afterwards

Write `implementation-log-step-1.md`, ending in **KB candidates**: the table below, corrected to
what was done. The log also reports, without fixing it, that the privacy pages' bullet "Deleting
your account removes all of it" covers the sort and theme settings, which survive account deletion
on `main` (only the list cache, the name cache and the outbox are removed). That wording is the
owner's call.

| entry | change |
|---|---|
| scope-boundaries | in, task 51: Apple's rating dialog, iOS only, after a tap finishes a list, from the 3rd finished list, at most once in 120 days and 3 times in 365, counted per device; and a "Rate ShoppingLoop" link on Account, iOS only. Out: review gating, asking on launch or from a button, a rating screen of the app's own, Android and web |
| phone-is-the-product | on iOS the resting Account is `account-screen-rate*` scrolled to its end; `account-screen-links*` stays the web and Android design |
| native-build-toolchain | `expo-store-review` joins the native modules, so the dev client needs a rebuild (step 2) |
