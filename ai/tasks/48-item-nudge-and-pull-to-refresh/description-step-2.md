# Step 2 — Pull to refresh on every scrolling screen

The user's requests and D1–D6 are in [description-step-1.md](description-step-1.md). Read that
first. This step needs nothing from step 1, and may land first.

## What the user sees

On five screens, pulling the content down past its top shows the platform's spinner (iOS
`UIRefreshControl`, Android's circle) while that screen's data is read again. The spinner goes away
when the read ends. The gesture and spinner are React Native's `RefreshControl`, on the screen's own
`FlatList` or `ScrollView` (`refreshControl` prop). There is no custom gesture or animation.

| screen | scroll view | the pull reads |
|---|---|---|
| Lists ([ListsScreen](../../../src/screens/ListsScreen/index.tsx)) | `FlatList` | everything: the provider's full re-read (below) |
| a list ([ListDetailScreen](../../../src/screens/ListDetailScreen/index.tsx)) | `FlatList` | the same full re-read, not only this list |
| Notifications ([NotificationsScreen](../../../src/screens/NotificationsScreen/index.tsx)) | `FlatList` | `reload()` from page 1 and `refreshUnread()`, as a nudge does |
| Sharing ([SharingScreen](../../../src/screens/SharingScreen/index.tsx)) | `ScrollView` | the roster (`load`) and the lists' full re-read, in parallel |
| Blocked people ([BlockedPeopleScreen](../../../src/screens/BlockedPeopleScreen/index.tsx)) | `FlatList` | `load()` from page 1. Its comment "Nothing reloads it" gains this exception |

**Not on:** Account, Chat, Set name, Sign in. None of them shows a read that could have gone stale,
and on Chat the gesture would fight the conversation's scrolling.

## The full re-read

What coming back to the front does today, in `ListsContext`'s `AppState` effect
([src/state/ListsContext/index.tsx](../../../src/state/ListsContext/index.tsx)), named `resume`:
clear the backoff timer, reset `attempt`, `flush()`, then `refresh()`. Lift it into one callback,
for example `reloadAll`, which the effect and the pull both call, and expose it on the context. It
returns the read's error, or `null`. `refresh` itself returns nothing today, so thread `hydrate`'s
`{ error }` through. `refresh` stands down while a flush is running. A pull in that window ends with
no read and no error, the same as a foreground event does today.

## Behaviour

- **The spinner** shows from the release until the screen's read settles, and never longer than the
  read. Each screen keeps its own `refreshing` state. A pull is ignored while one is already
  running.
- **A failed pull says so.** A foreground re-read that fails is silent, but a pull is the user
  asking. The screen shows the read's error in its existing `ErrorBanner`, as the message the read
  already returns (`serverMessage`). The banner goes at the next successful read or on leaving the
  screen. **No new visible string.** If a screen has no error path a pull can use, stop and ask the
  owner: a new string means a paid translation run
  ([lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)).
- **Colours** come from theme tokens only ([theme-tokens-only](../../kb/entries/theme-tokens-only.md)):
  `tintColor` on iOS, and `colors` and `progressBackgroundColor` on Android, in Day and Night. On a
  list, the spinner sits over the band colours, so pick the token the screen's other spinners use
  (`last.ink` for the "Loading more items" spinner).
- **Where the spinner appears.** `ListDetailScreen` draws `statusBarSky` above its list, the height
  of the top inset. The spinner must show below it, not under it. Check every screen in this table
  for the same problem, including those with a sticky header (`stickyHeaderIndices={[0]}` on Lists
  and a list). If the spinner is hidden, `progressViewOffset` (Android) and the list's top inset are
  the levers. Never move the header.
- **Accessibility:** `RefreshControl` gets an `accessibilityLabel` only if the platform reads
  nothing by default. If one is needed, it is a new string; ask first, as above.
- **Web:** react-native-web's `RefreshControl` is not expected to pull. Confirm it, and record the
  result in the log. Web keeps reloading the tab and its foreground re-read; check that nothing
  breaks there
  ([phone-is-the-product](../../kb/entries/phone-is-the-product.md): web only has to work).

## Tests (jest)

For each of the five screens, fire the refresh on its scroll view (`fireEvent(view, 'refresh')`;
reach the view through a labelled element's parent, or a `testID` if none fits, per
[queries-go-through-a11y-labels](../../kb/entries/queries-go-through-a11y-labels.md)). Assert that:

- the read named in the table runs;
- `refreshing` is true until the read settles and false after;
- a failed read shows the banner;
- a second pull while the first is running starts nothing.

`ListsContext`: the `AppState` effect and the pull call the same `reloadAll`; a pull during a flush
reads nothing.

## Verification

- `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`.
- Web at 390×844: the five screens still scroll, load and page as before.
- The gesture exists only on the phone. **Ask the owner before booting the simulator**, and never
  build the dev client (the owner does: [native-build-toolchain](../../kb/entries/native-build-toolchain.md)).
  On the owner's yes, use the iPhone 18 Pro simulator with Maestro (`swipe` down from the top,
  [maestro-drives-the-native-ui](../../kb/entries/maestro-drives-the-native-ui.md)). Capture each
  of the five screens mid-pull, in Day and Night, into `ai/tasks/48-item-nudge-and-pull-to-refresh/screenshots/`,
  and nothing else. The owner signs these off; no mockup is drawn for a native control.
- On a list shared between two accounts: change an item in one browser with the second phone's
  socket down (airplane mode, or the app in the background past the socket's timeout), then pull on
  the phone. The change appears.

## After this step

Write `implementation-log-step-2.md`, ending in **KB candidates**: the table below, corrected to
what was done.

## KB impact

| entry | change |
|---|---|
| scope-boundaries | task 48: item-scoped re-reads; pull-to-refresh on Lists, a list, Notifications, Sharing and Blocked people; not on Account, Chat, Set name, Sign in, or web |
| realtime-is-a-nudge-to-a-per-user-inbox | the repairs for a lost message are now the foreground, the resubscribe and a pull |
| first-fetch-replaces-list-state | the replace also runs on a pull (`reloadAll`) |
