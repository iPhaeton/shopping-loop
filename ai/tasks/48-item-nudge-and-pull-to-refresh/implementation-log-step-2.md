# Step 2 — implementation log: pull to refresh on five screens

2026-11-26, worktree `.claude/worktrees/48`, branch `worktree-48`, on top of step 1 (commit `4b3eb39`).
Not committed.

## Owner's decisions, in conversation

- **Looks approved** from a mock drawn before the step: https://claude.ai/artifact/ChNP6fYcrXPGWrAUhC7GAg
  (scratch copy of `ai/ux/source`, nothing written to `ai/ux/primary`).
- **Sky behind the spinner on a list and on Sharing**, so the tint is `colors.text` on all five screens. This
  replaces the spec's `last.ink` for List detail. The mock was wrong to show a band there: both screens already draw
  `overscrollSky` (`skyTop`, 1000 pt above the header), so a pull already shows sky.
- **No simulator. Check on web only.** The owner chose this when asked. Nothing on the phone was checked, and
  `screenshots/` stays empty. See "Not verified".

## What changed

| file | change |
|---|---|
| `src/state/useHydration/index.ts` | `refresh` returns `{ error }`: `{ error: null }` when it stands down, `hydrate`'s error otherwise |
| `src/state/useReloadAll/index.ts` (new) | `useReloadAll({ retry, attempt, flush, refresh })`: clear backoff, `await flush()`, `await refresh()`, return its error. Carries the old `resume` comment |
| `src/state/ListsContext/index.tsx` | `const reloadAll = useReloadAll(…)`; the `AppState`/web effect's `resume` is now `void reloadAll()`, deps `[reloadAll]`; `reloadAll` on the context value |
| `src/state/ListsContext/types.ts` | `refresh: () => Promise<{ error: string \| null }>`; new documented `reloadAll: () => Promise<string \| null>` |
| `src/components/usePullToRefresh/index.ts` (new) | `usePullToRefresh(read)` → `{ refreshing, onRefresh }`; `running` ref guards a second pull; `refreshing` false in `finally`, skipped after unmount |
| `src/components/PullRefresh/` (new: `index.tsx`, `types.ts`, `styles.ts`) | the `RefreshControl`; see D1–D3 |
| `src/screens/ListsScreen/` | `pullError` state; `pull()` = `reloadAll()`, failure → `pullError`; cleared on `readEpoch` change and on `blur`; hook returns `error: error ?? pullError`; `refreshControl` offset `insets.top` |
| `src/screens/ListDetailScreen/` | same as Lists; `shownError = error ?? pullError` feeds `pinned`; offset `pinned ? 0 : insets.top` |
| `src/screens/NotificationsScreen/` | `reload(asked = false)`: an asked reload's failure sets `loadError` even over rows; `pull()` = `Promise.all([reload(true), refreshUnread()])`; offset `insets.top`; screen doc comment |
| `src/screens/BlockedPeopleScreen/` | `load` gains `loadSeq` (newest wins) and `setLoadError(null)` on success; `loadMore` drops a page whose cursor was replaced (`\|\| cursorRef.current !== asked`); pull = `load`; offset `insets.top`; "Nothing reloads it" → "Nothing reloads it but a pull" |
| `src/screens/SharingScreen/` | `error` split into `actionError` (`run`'s refusals) and `loadError` (`load`: set on a failed roster/invitations read, cleared when both land); returns `error: actionError ?? loadError`; `pull()` = `Promise.all([load(), reloadAll()])`, the lists' failure → `loadError`; `reloadAll` from a second `useLists()` line so the KB-grepped destructure stays; offset `error \|\| capNote ? 0 : insets.top` |
| tests | see Verification; `addListener` added to the navigation stubs of the Lists suite (5), List detail (1), `src/i18n/catalogs.test.tsx` (Lists) |

## Decisions

- **D1, where the spinner sits (iOS): `progressViewOffset` + `zIndex`, nothing moved.**
  - Each scroll view starts at the display's top, under the status bar. iOS draws the refreshing spinner centred
    in the top 60 pt of the scroll view: behind the Dynamic Island, and under the sky drawn over the status bar
    (`statusBarSky` on List detail and Sharing, `Backdrop`'s slice on Notifications and Blocked people).
  - RN 0.86 new architecture, `RCTPullToRefreshViewComponentView.mm`: `progressViewOffset` sets
    `_refreshControl.bounds.origin.y = -offset`, which moves the drawing down on iOS too. The spec thought it was
    Android-only. The control's `zIndex` style becomes `_refreshControl.layer.zPosition`.
  - The offset is the header's own status-bar padding, so the refreshing spinner turns at inset + 30, on the
    header's sky, with the header 60 pt lower: the approved mock.
  - The headers are opaque and pinned (KB `list-headers-are-pinned-and-opaque`), and UIKit inserts the control
    behind the scroll view's content. Hence `zIndex: 1`, so the spinner draws over them. **This is the step's
    unverified assumption.**
  - Rejected: moving each scroll view below the status bar and dropping the header's inset padding. It is a bigger
    change, and it risks iOS 26's light blur, which `statusBarSky` hides today. It is the fallback if the phone
    shows the spinner hidden or misplaced, to agree with the owner first.
- **D2, `zIndex` on iOS only.** On Android the scroll view wraps itself in the control, which takes the list's
  outer `style`. A `zIndex` there would lift the whole list over `statusBarSky` and the chat button. Android's
  circle draws over its children anyway.
- **D3, nothing on the web.**
  - react-native-web's `RefreshControl` (`node_modules/react-native-web/dist/exports/RefreshControl/index.js`) is a
    plain `View` that drops `onRefresh`, `refreshing` and the colours. It never pulls, which confirms the spec's
    expectation from the source.
  - Its `ScrollView` wraps the scroll view in that control, with only `props.style`
    (`cloneElement(refreshControl, { style: props.style }, scrollView)`). These lists pass no `style`, so the
    wrapper would have RNW's View defaults (no grow), and the list would lose its height.
  - `PullRefresh` returns `<>{children}</>` on the web, so the DOM is the same as before the step.
- **D4, offsets per screen:**
  - Lists, Notifications and Blocked people: `insets.top`. Their headers pad it even with a banner above the list.
  - List detail: `pinned ? 0 : insets.top`. Sharing: `error || capNote ? 0 : insets.top`. A pinned banner takes the
    inset, and the header drops it.
- **D5, errors.** Each screen shows a pull's failure in its existing banner, with no new string.
  - Lists and List detail had no read-error state: the provider's `error` is for refused writes. A local
    `pullError` is cleared by a later successful lists read (`readEpoch`) or by leaving the screen (`blur`). A
    refused write wins the banner.
  - Notifications reuses `loadError` ("cleared by any load that lands"), set by an asked reload even over rows.
  - Blocked people reuses `loadError`, which had never been cleared on success (only the mount loaded).
  - On Sharing, `load` had never cleared its error, and `run` shared the same state. Clearing it on success
    would have wiped a refusal, so the state was split.
  - The texts are the reads' own: `serverMessage` for lists and the roster; for Notifications and Blocked people,
    their existing "You need a connection…" sentence when `retryable`.
- **D6, `reloadAll` lives in a hook.** `ListsProvider` may not gain a `useCallback` (rule1-state, baseline
  allow-list only). `resume` keeps its name because `ListsProvider.resume` is an allow-list entry.
- **D7, a pull during a flush or a backoff reads nothing and reports nothing,** as the spec says: `refresh`
  stands down and returns `{ error: null }`. `reloadAll` ends the backoff first, so only an offline flush that
  fails again re-arms it.
- **Not on** Account, Chat, Set name or Sign in, per the spec.
- **No `accessibilityLabel`.** Whether iOS reads the unlabelled control was not checked (no simulator). A label
  would be a new string and needs the owner's yes.

## Problems hit

- **The jest mock of `RefreshControl`** (`@react-native/jest-preset/jest/mocks/RefreshControl.js`) renders
  `<RCTRefreshControl />` with no props. With a custom `refreshControl` element, the scroll view host has no
  `onRefresh`, so the spec's `fireEvent(view, 'refresh')` does nothing, and a `testID` never reaches a host.
  - Each suite instead walks up from the screen's `header` role to the host holding `refreshControl`, and fires
    `refresh` on its `RCTRefreshControl` child. RNTL 14 finds the handler on the composite above it.
  - `refreshing` is read from `view.props.refreshControl.props.refreshing`.
- **`fireEvent` resolves to the handler's return value,** here the pull's whole read, so awaiting it hung on a
  held read. Also, updates after the read landed outside `act` never rendered, even under `waitFor`. Each suite's
  `pull()` starts the pull inside one `act` and returns `finish(release)`, which releases the held read and awaits
  the handler in a second `act`.
- **The Lists and List detail suites never clear mock calls between tests,** so read counts drifted. The new
  `describe`s `mockClear` `fetchLists` first.

## Verification

- **Results:**
  - jest: 94 suites, **2,563 tests**, all pass.
  - `npm run typecheck`: clean.
  - `npm run rules:check`: 0 to fix (147 baseline).
  - `npm run kb:check`: 0 errors, 6 warnings, all there before this step.
- **New tests:**
  - `ListsContext` "reloading everything":
    - a write held in backoff is sent at once, then the lists are re-read;
    - `AppState` `active` runs the same thing;
    - a failed re-read resolves to its error, and the provider's `error` stays `none`;
    - with a write in flight, no read and `null`.
  - Every screen suite ("pull to refresh") covers the read in the spec's table, `refreshing` true until the read
    settles then false, a second pull starting nothing, and a failure shown in the banner and cleared by a read
    that lands. Per screen, beyond that:
    - Lists and List detail: the failure cleared on `blur`; on List detail the rows stay.
    - Notifications: `{ limit: 3 }` from the top and `fetchUnreadCount`; the failure is shown even over rows.
    - Blocked people: page 1 again replaces the scrolled pages; a late page from the old cursor is dropped.
    - Sharing: roster, invitations and a full lists re-read; the lists' failure has its own test; a refusal
      survives a pull that lands.
  - `usePullToRefresh`:
    - spins from the pull until the read settles;
    - starts nothing while a pull runs;
    - a throwing read still stops the spinner, and the next pull reads.
- **`npm run kb:audit`** fails on the same 4 entries step 1 left for the owner's `/librarian deposit`, and no
  others. This step adds one more broken grep to `first-fetch-replaces-list-state` (below). With step 1's
  replacements and this one applied, all 4 pass. The script was
  `<session scratchpad>/t48-kb-verify.py`.
- **Web, local, 390×844**, Playwright, signed in as `maya3@example.com`, `.env` target `local`, Metro from the
  worktree. Console: 0 errors on every screen; the 2 warnings were there before (Google sign-in on web, the
  `pointerEvents` prop).
  - Lists: scroll view 844 tall over 1,187 of content; it scrolls to the end, and the title stays pinned at 16.
  - List detail: 420 temporary rows were inserted into maya3's "Hardware" with `session_replication_role = replica`
    (no realtime messages) and deleted the same way afterwards; the list holds 0 again. Page 1 was 400 rows.
    Scrolling to the end fetched page 2 (`created_at=gte.…`), rows 418–420 showed, and the header stayed at 59.
  - Sharing (Hardware): roster and Invited render; a screenshot showed no visual change; scroll view 844.
  - Notifications: 8 cards, scroll view 844 over 2,221, scrolls to the end; the header scrolls away, as designed.
  - Blocked people: Dan and Cara render.
  - Metro stopped and the browser closed.

## Not verified — for the owner, on the phone (iOS)

1. On all five screens, Day and Night, pull down past the top. The spinner should turn below the status bar and
   the Dynamic Island, on sky, in front of the header, with the header moved down about 60 pt, as in the mock.
   - If it is hidden behind the header, D1's `zIndex` did not reach the layer.
   - If it is behind the island or the status-bar sky, the offset did not apply.
   - Either way, the fallback in D1 needs agreeing first.
2. The same with a banner pinned: on a list or Sharing, a failed pull in airplane mode pins the error. The spinner
   should then sit just under the banner.
3. VoiceOver on the control: does iOS read anything unlabelled? If not, a label is a new string (ask).
4. A pull brings in a change that sent no message: with the app in front, change an item from the web with the
   phone's socket down (airplane mode, then back), or by `psql` with `session_replication_role = replica`; then pull.
5. The spinner while pulling (spokes appearing) and after release, and that it never outlasts the read.
6. Android: none of it was seen, which is consistent with KB `phone-is-the-product`.
7. The step's screenshots (five screens, mid-pull, Day and Night) for `screenshots/`. None were taken.

## KB entries written or changed

None. The candidates are below, for the owner's `/librarian deposit`.

## `site/free`

No change: nothing users read about data handling moved. A pull re-reads what the app already reads.

## Release

App only: no migration, no function and no config change. Step 1's release checklist still stands for its
migration.

## KB candidates

| entry | change |
|---|---|
| scope-boundaries | task 48: item-scoped re-reads (step 1); pull to refresh on Lists, a list, Notifications, Sharing and Blocked people, and not on Account, Chat, Set name or Sign in, nor on the web, where react-native-web's control never pulls |
| realtime-is-a-nudge-to-a-per-user-inbox | the repairs for a lost message are now the foreground, the resubscribe and a pull. A pull on Lists, a list or Sharing is the foreground's `reloadAll`; on Notifications it is a nudge's `reload` plus `refreshUnread`; on Blocked people page 1 again. Plus step 1's row |
| first-fetch-replaces-list-state | the replace also runs on a pull: `reloadAll` (`src/state/useReloadAll`) is the one callback behind the `AppState`/web foreground effect and a pull. It ends the backoff, flushes, then `refresh`. `refresh` returns `{ error }`, `null` when it stood down, and a pull shows it; the foreground ignores it. **`verify:`**, on top of step 1's replacements: `grep -A3 'const refresh = useCallback' src/state/useHydration/index.ts \| grep -q 'if (flushing.current \|\| retry.current) return;'` becomes `… \| grep -q 'if (flushing.current \|\| retry.current) return { error: null };'`. `grep -q 'await hydrate();' src/state/ListsContext/index.tsx` and the `visibilitychange` grep still hold |
| list-headers-are-pinned-and-opaque | a refresh control on these lists draws over the opaque headers only through its `zIndex` (iOS `zPosition`, `PullRefresh`), and below the status-bar strip only through `progressViewOffset` = the header's inset padding (0 when a banner is pinned). Never `zIndex` on Android, where it lands on the list's outer layout. Unverified on the phone as of this step |
| screens-take-navigation-props | Lists and List detail now subscribe to `blur`, so their suites' navigation stubs carry `addListener`, as Notifications' does |
| realtime-channel-shared-per-topic, writes-retry-from-an-outbox | unchanged by this step; step 1's candidates stand |

Every replacement fragment above was run against this step's code, with step 1's, and passes.
