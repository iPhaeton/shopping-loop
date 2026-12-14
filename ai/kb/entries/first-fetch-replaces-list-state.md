---
id: first-fetch-replaces-list-state
title: Hydration replaces list state, so nothing may write before status is 'ready' — and it runs more than once now
type: gotcha
status: current
tags: [state, persistence, testing]
sources: [ai/tasks/3/implementation-log-step-1.md, ai/tasks/4-offline-support/implementation-log-step-1.md, ai/tasks/7-list-sharing/implementation-log-step-2.md, ai/tasks/8-realtime/implementation-log-step-1.md, ai/tasks/9-deletion/implementation-log-step-1.md, ai/tasks/11-pagination/implementation-log-step-2.md, ai/tasks/11-pagination/implementation-log-step-3.md, ai/tasks/11-pagination/implementation-log-step-4.md, ai/tasks/16-sync-banner-flicker/implementation-log-step-1.md, ai/tasks/19-remove-oneself/implementation-log-step-2.md, ai/tasks/20-ux/implementation-log-step-3.md, ai/tasks/23-list-limits/implementation-log-step-1.md, ai/tasks/23-list-limits/implementation-log-step-2.md, ai/tasks/24-search-and-sort/implementation-log-step-2.md, src/state/listsReducer/index.ts, src/screens/ListsScreen/index.tsx, src/state/replay.ts, src/state/useHydration/index.ts, src/state/ListsContext/index.tsx, src/state/reloadPages/index.ts, src/state/usePaging/index.ts, ai/tasks/24-search-and-sort/implementation-log-step-3.md, src/state/useCompletion/index.ts, ai/tasks/28-invitations/implementation-log-step-3.md, d3e2d05, ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-1.md, 4b3eb39, ai/tasks/48-item-nudge-and-pull-to-refresh/implementation-log-step-2.md, bb2f99d, src/state/useReloadAll/index.ts]
last_verified: 2026-11-29
verify: grep -q 'lists: action.lists, listCursors: action.cursors' src/state/listsReducer/index.ts && grep -q 'reloadListPages(listsRef.current, fetchLists)' src/state/useHydration/index.ts && grep -q 'pages.lists === null) return { error: pages.error, lists: null };' src/state/useHydration/index.ts && grep -q "status === 'loading'" src/screens/ListsScreen/useListsScreen.ts && grep -q 'replay(' src/state/useHydration/index.ts && ! grep -q 'replay' src/state/listsReducer/index.ts && grep -q 'const hydrateLists = useCallback' src/state/useHydration/index.ts && grep -q 'const dirty = useRef<Dirty>(new Map());' src/state/useHydration/index.ts && grep -q 'const hydrateItems = useCallback' src/state/useHydration/index.ts && grep -A3 'const refresh = useCallback' src/state/useHydration/index.ts | grep -q 'if (flushing.current || retry.current) return { error: null };' && grep -A3 'const refresh = useCallback' src/state/useHydration/index.ts | grep -q 'dirty.current = new Map();' && grep -A3 'const drainDirty = useCallback' src/state/useHydration/index.ts | grep -q 'if (flushing.current || retry.current || fetching.current) return;' && grep -A15 'const refreshSoon = useCallback' src/state/useHydration/index.ts | grep -q '(listId?: string, itemId?: string)' && grep -A15 'const refreshSoon = useCallback' src/state/useHydration/index.ts | grep -q 'drainDirty();' && ! grep -A15 'const refreshSoon = useCallback' src/state/useHydration/index.ts | grep -q 'void refresh()' && grep -q 'await hydrate();' src/state/ListsContext/index.tsx && grep -q "addEventListener('visibilitychange'" src/state/ListsContext/index.tsx && test "$(grep -c 'listsRef.current = loaded;' src/state/useHydration/index.ts)" = 3 && test "$(grep -c 'listCursorsRef.current = ' src/state/useHydration/index.ts)" = 2 && grep -q 'listCursorsRef.current = cached.cursors;' src/state/ListsContext/index.tsx && grep -q 'listsRef.current = lists;' src/state/ListsContext/index.tsx && grep -q 'listsRef.current = replay(' src/state/usePaging/index.ts && test "$(grep -c 'if (!retry.current) void flushRef.current?.();' src/state/useHydration/index.ts)" = 2 && grep -q 'flushRef.current = flush;' src/state/ListsContext/index.tsx && grep -q 'const listCounts = action.counts ?? state.listCounts;' src/state/listsReducer/index.ts && grep -q 'if (read.counts === null) return { error: read.error, lists: null };' src/state/useHydration/index.ts && grep -q "dispatch({ type: 'lists/loaded', lists: loaded, cursors });" src/state/useHydration/index.ts && grep -q 'asks one page further once the database has it, which keeps every row shown before' src/state/reloadPages/index.test.ts && grep -q 'asks one bin page further for a list binned on this device and not yet sent' src/state/reloadPages/index.test.ts && test "$(grep -c 'foldPage(' src/state/usePaging/index.ts)" = 1 && grep -q 'listCursorsRef.current = next.listCursors;' src/state/usePaging/index.ts && test "$(grep -c 'after: page.after' src/state/usePaging/index.ts)" = 2 && grep -qF 'if (!continues(action, action.stream && state.listCursors[action.stream.name])) return state;' src/state/listsReducer/index.ts && grep -qF 'if (!continues(action, at)) return list;' src/state/listsReducer/index.ts && grep -qF 'return sameCursor(at, action.after);' src/state/listsReducer/index.ts && test "$(grep -c 'setReadEpoch((epoch) => epoch + 1)' src/state/useHydration/index.ts)" = 3 && grep -qF "if (status === 'failed') retry();" src/state/useCompletion/index.ts && grep -A30 'const runDirty = useCallback' src/state/useHydration/index.ts | grep -q 'if (rows.size > 0 && live.current) await hydrateItems(rows);' && grep -q 'void reloadAll();' src/state/ListsContext/index.tsx && grep -q "case 'items/rowsRefreshed'" src/state/listsReducer/index.ts && grep -q 'function rowWithinLoadedRange' src/state/listsReducer/index.ts
related: [writes-retry-from-an-outbox, list-cache-holds-acknowledged-rows, queries-go-through-a11y-labels, realtime-is-a-nudge-to-a-per-user-inbox, writes-can-land-on-a-tombstone, postgrest-reads-retry-on-network-errors]
---

`lists/loaded` **replaces** the whole array, and the list cursors with it — it does not merge.
Anything the reducer holds that a fetch does not include is silently discarded. The one exception
is deliberate: its `counts` (`listCounts`, what the list limits warn from) is optional, and when
omitted the reducer keeps the counts state already holds.

**The merge lives one level up, in the provider.** It dispatches `replay(fetched, outbox)` —
[src/state/replay.ts](../../../src/state/replay.ts) folds pending writes back over fetched rows with
the reducer itself — so a queued write survives a hydration. **Do not turn hydration into a merge.**
The race left: the hydration effect assigns `queue.current = ops` wholesale when `loadOutbox`
resolves, so a write dispatched before that is dropped from queue and state alike.

`useLists()` exposes `status: 'loading' | 'ready'`, and consumers must wait for `'ready'` before
writing. [ListsScreen](../../../src/screens/ListsScreen/index.tsx) renders a spinner instead of `AddBar`
until then — the race once bit a **test** whose harness created a list before the provider's effect
ran. **A cache hit reaches `'ready'` without the network**, and a fetch failing afterwards is
swallowed ([list-cache-holds-acknowledged-rows](list-cache-holds-acknowledged-rows.md)): `status`
means "there is something to show", not "the database has been heard from".

**The replace happens repeatedly** — whenever the app comes to the front (`AppState` going `active`,
and on web `visibilitychange` beside `online`), on a pull to refresh, after every membership change
on `SharingScreen`, and on realtime nudges. Foreground and pull are one callback, `reloadAll`
([src/state/useReloadAll](../../../src/state/useReloadAll/index.ts)): end the backoff, flush, then
`refresh`. `refresh` returns `{ error }`, `null` when it stood down; a pull shows it, the foreground
ignores it. Everything above applies to every re-read.

**So a replace must re-read as deep as the screen had scrolled, or it snaps back to page 1.**
`hydrate` re-reads the pages of lists first (`reloadListPages`: each stream from page 1 until it
holds as many database-stamped lists as before), then each open list's item pages (`reloadPages`).
**A failed list page fails the whole `hydrate` — nothing dispatched, state untouched** — unlike the
item re-read, which snaps just that list back: snapping list pages back would drop the list open on
List detail, or one with writes queued. `fetchListCounts()` runs beside the pages and **fails
`hydrate` the same way**: `replayState` counts pending creates and bins on top of the server's
numbers, so falling back to state's counts would count them twice.

**A row binned on this device counts toward the bin's depth, so a bin re-read can ask one page more
than was loaded — on purpose.** Only its `deletedAt` is the device's, so `stampedLists`/`loadedRows`
count it. Once the deletion lands, the row heads the newest-first bin and pushes the last row shown
onto the next page, which the extra page keeps; dropping pending deletions from the count loses it.

**A scroll page may land after a replace, and then it must be thrown away, not folded.** A page
action carries `after`, the cursor it was read from; the reducer (`continues()` → `sameCursor`)
ignores the page unless state's cursor for that stream still equals it — else a replace that
dropped the page before it would leave a gap with a cursor past it. `loadMore`/`loadMoreLists` pass
`after`; `reloadPages`/`reloadListPages` omit it. **Cursors move only through `hydrate`,
`hydrateLists`, the cold-start cache load, and page folds** — never through a write action.

**Three re-reads, and which one a caller reaches for is the part to get wrong.** In
[useHydration](../../../src/state/useHydration/index.ts): `hydrate` (every loaded page), `hydrateLists`
(named lists) and `hydrateItems` (named rows — both from nudges, see
[realtime-is-a-nudge-to-a-per-user-inbox](realtime-is-a-nudge-to-a-per-user-inbox.md)), with
`refresh`, `refreshSoon` and `drainDirty`. The three re-reads are **private and unguarded**.
`refresh` is the one the context exposes, wraps `hydrate` alone, and **stands down while `flushing`
or `retry` is set** — a read issued while a write is in the air can come back without that write
just as the loop dequeues it.

**`hydrateItems` folds `items/rowsRefreshed` over `listsRef` with the reducer, then `replay`, then
`lists/loaded` with the cursors unchanged; no cache, no counts.** Its rules are the reducer's: a row
asked for is **replaced** (unlike a page) if it is in range of its stream, else removed; a new row
joins only in range (`rowWithinLoadedRange`, the items twin of `withinLoadedRange`, the bin
descending); a row asked for and not returned is removed unless optimistic. So on a list whose live
stream has unloaded pages (`nextLive` set), a row this device just added is stamped past `nextLive`,
and its echo removes it until a scroll brings its page (task 48, D7).

**A realtime nudge does not go through `refresh`.** `refreshSoon(listId?, itemId?)` records what was
named in `dirty` (a `Dirty`: `'all'`, or per list a set of row ids or `'list'`) and, after its
debounce, calls `drainDirty`, which re-implements `refresh`'s guard (`flushing`, `retry`, and also
`fetching`, since nothing else stops two fetches racing) and hands off to `runDirty`: a loop
draining `dirty` — `hydrate` for `'all'`, else `hydrateLists` then `hydrateItems` — so a nudge
arriving mid-fetch is not lost. **`runDirty` holds the one `fetching` guard** around those two;
`hydrateLists` has none of its own. `dirty` is written before the guard is checked. Neither named
re-read dispatches **counts**, so a removal by somebody else moves the limit counts only at the next
full `hydrate` — approximate by design.

**Self-draining deliberately does not live in `hydrate`'s or `runDirty`'s `finally`.** That would
make a `useCallback` cycle (`drainDirty` → `runDirty` → `drainDirty`), and race
`discardBlocked`/`restoreBlocked`'s `hydrate().then(() => flush())`: a drain inside `finally` sets
`fetching.current` back to `true` before that `.then` resumes, and `flush` silently skips. **Those
two `finally` blocks call `flush` instead** — `if (!retry.current) void flushRef.current?.();` — or a
write enqueued during a nudge's fetch waited for an unrelated trigger. `flushRef` (since
`useHydration` runs before `useOutbox` builds `flush`) is neither closure nor cycle; guarded on
`retry` alone, like `enqueueOp`, so a fetch ending mid-backoff fires no early retry.

**The flush loop is the other door onto `hydrate`, and it is unguarded**: it runs *with*
`flushing.current` set, and never calls the named re-reads. **There the *timing* is load-bearing.**
On `target_deleted` it awaits `hydrate()` before announcing anything; announcing first reads the
pre-delete view and silently discards the write
([writes-can-land-on-a-tombstone](writes-can-land-on-a-tombstone.md)). `stuck` stops the loop while
a blocked write sits at its head. `refresh` deliberately skips the `fetching` check, or a pull would
do nothing during a nudge's fetch.

**`readEpoch` is how a screen learns the network is back** — there is no connectivity library. It
bumps after `hydrate`'s dispatch, and after a named re-read's when at least one read succeeded; an
outbox retry is not a read. `useCompletion` restarts only a `'failed'` completion run on a move.

**The same trap lives on the refs, and it has bitten four times.** `listsRef` and `listCursorsRef`
mirror state through `useEffect`s — safe for a scroll callback, not for anything running in the
commit of the dispatch, since React fires a child's effects before its parent's. So every dispatch
read back at once assigns the refs itself: the three re-reads right after dispatching; the
cold-start cache dispatch in `ListsContext` (else a cold start re-read one page of lists, not the
cached depth); and **every page fold in `usePaging`**, through `fold()` — `items/firstPageLoaded`
and `loadList` included. A stale ref in List detail's completion effect read `nextLive: null` and
would have returned `'complete'` at once.

**What to do:** wait for `status === 'ready'` before creating a list or item — in a test, await
something the loaded screen renders. A new dispatch a same-commit effect or a not-yet-awaited read
depends on assigns the refs synchronously. A new page read passes `after`. A caller that knows which
list changed reaches for `refreshSoon(listId)`, not `refresh`. The `verify:` counts the literal
`listsRef.current = loaded;`, so renaming that variable fails it with the fact intact.
