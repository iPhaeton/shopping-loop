# Suggestion — ask for an App Store rating

**Status:** proposal, not an approved step. Kept at the owner's request on 2026-11-14.

**Date:** 2026-11-14, written against commit `3178f39` on `main`. The store has 1.0.1, live since
2026-11-10.

**Why.** 1.0.0 went live on 2026-11-05. 1.0.1 renamed the listing to "ShoppingLoop: Grocery List".
On 2026-11-14 the app still had **0 ratings** in every storefront checked (US, PL, GB, DE).
Search positions from the iTunes Search API, top 200, the same day:

| storefront | search | position |
|---|---|---|
| US | `shoppingloop` | 1 |
| US | `grocery list` | not in the top 186 |
| US | `shared shopping list` | not in the top 186 |
| PL | `lista zakupów` | 76 |
| DE | `einkaufsliste` | not in the top 167 |

Rating count and average feed both App Store ranking and how many page visitors install. Nothing
in the app asks for a rating.

**Available today, with no code.** Anyone who has downloaded the app can rate it from its store
page. `https://apps.apple.com/app/id6818991409?action=write-review` opens the review form directly
on an iPhone; the owner can send it to people who use the app.

## Proposal: Apple's rating dialog when a list is finished

Use Expo's `expo-store-review`. `StoreReview.requestReview()` asks iOS to show the system dialog:
five stars, rated without leaving the app.

iOS decides whether the dialog appears:
- at most 3 times per person per 365 days;
- never in a TestFlight build, where `isAvailableAsync()` resolves `false`;
- always in a development build, where submitting does nothing.

The app is never told whether the dialog appeared or whether the person rated.

**Moment.** Ticking off the last live item of a list means the shopping is done, a good moment by
Apple's and Expo's guidance. Don't ask on launch, while adding items, or behind a button.

**Rules:**

1. **When a list counts as finished.** A tick from a writer or owner (`toggleItem` in
   `src/state/useListWrites.ts`) that sets `doneAt` counts when, after it, the list meets both
   conditions:
   - every item in `liveItems(list)` (`src/state/listsReducer.ts`) has `doneAt !== null`;
   - `list.nextLive === null`.

   Items are paged (`List.nextLive` in `src/state/types.ts`). If live pages remain unloaded,
   "every item done" can't be known, so it doesn't count. Unticking and re-ticking the last item
   counts again; the limits in rule 2 absorb that.
2. **When to ask.** Ask at the 3rd finished list, then at most once every 120 days, and at most 3
   asks in any 365 days, which is Apple's own cap.
   - The counter lives on the device under one AsyncStorage key, like
     `src/lib/themePreference.ts`: versioned JSON, every write through `inOrder`
     (`src/lib/storageQueue.ts`), and an unreadable value read as "never asked". Holding a count
     and the last asks' dates is enough.
   - It is per device, not per account, and never sent to the server.
3. **Where to ask.** iOS only (`Platform.OS === 'ios'`), and only when `isAvailableAsync()`
   resolves `true`.
   - Android has no Play listing, and web can't show the dialog.
   - The decision whether to ask is a pure function of the stored counter and the time, so jest
     can test it. Put it in a new `src/lib/` module, not in the reducer.
   - The call to `requestReview()` belongs at screen level, around `toggle` in
     `src/screens/ListDetailScreen.tsx`, not in the state layer.
   - A short delay, so the tick is drawn before the dialog, is optional and untested.
4. **No new text.** The dialog is Apple's, in the phone's language. There is no Lingui message,
   and so no paid translation run.

## What it needs

- `npx expo install expo-store-review`. It is a native module, so it needs:
  - a new dev client, built by the owner (agents never build the iOS dev client on this Mac,
    [native-build-toolchain](../kb/entries/native-build-toolchain.md));
  - a new store version, 1.0.2. There is no `expo-updates`, so every change ships through App
    Store review.

  Expo's v57 page doesn't say whether a config plugin is needed. Check before building.
- `ios.appStoreUrl` in `app.json` only if `storeUrl()` or `hasAction()` are used. The proposal
  uses neither.
- **Privacy pages.** `site/free/privacy.md`, "Data stored on your device", and its Polish twin
  list what the app keeps on the phone. The rating counter is one more such item. Add it to both,
  e.g. "…your sort and theme settings, and when the app last asked you to rate it."

## Costs and risks

- Apple may never show the dialog, so its effect shows only as a rating count in App Store
  Connect.
- One more native dependency.
- Someone who finishes lists rarely is asked late or never. That is accepted: the people asked
  are the ones using the app.

## Alternatives

- **A "Rate ShoppingLoop" link on the Account screen.** It would sit beside the site links
  (`siteLinks` and the `links` view in `src/screens/AccountScreen.tsx`) and open the
  `action=write-review` link above with `Linking.openURL`. It always works and needs no native
  module, but few people look for it.

  It adds one Lingui message, which needs translating into the 20 languages, a paid run on the
  owner's go-ahead ([lingui-message-conventions](../kb/entries/lingui-message-conventions.md)).
  Offered on 2026-11-14 as a later addition, not instead.
- **Asking "Do you like ShoppingLoop?" first and sending only the happy ones to rate.** This is
  review gating. Apple's guideline 5.6.1 requires the system API for prompts, and Expo's page says
  to ask no question before it. Not taken.
- **Asking on launch, or after N launches.** It interrupts someone who opened the app to shop.
  Not taken.

## Checks, if it is built

- **jest:**
  - The decision function: no ask before the 3rd finished list; an ask at the 3rd; none within
    120 days of the last; none past 3 in 365 days; an unreadable stored value counts as "never
    asked".
  - The predicate: unticking doesn't count; neither does ticking a non-last item, nor ticking
    the last loaded item while `nextLive !== null`.
  - With `expo-store-review` mocked, `requestReview` is not called on web or Android, nor when
    `isAvailableAsync` resolves `false`.
- **Dev build on the iOS simulator** (ask the owner before booting it): finish three lists, and the
  dialog appears on the third.
- **TestFlight:** finish three lists, and no dialog appears, as Apple intends. Not a failure.
- **After release:** the rating count in App Store Connect is the only measure.
