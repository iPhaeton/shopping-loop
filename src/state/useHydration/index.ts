import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject } from 'react';

import { fetchItems, fetchItemsByIds, fetchList, fetchListCounts, fetchLists } from '../../lib/listsApi';
import { MAX_NUDGED_ITEMS } from '../../lib/listsApi/constants';
import { writeCachedLists } from '../../lib/listCache';
import { listsReducer } from '../listsReducer';
import { initialState } from '../listsReducer/constants';
import { reloadListPages, reloadPages } from '../reloadPages';
import { replay, replayState } from '../replay';
import type { Action, List, ListCursors, WriteAction } from '../types';
import { NUDGE_DEBOUNCE_MS } from './constants';
import type { Dirty } from './types';

/**
 * Server truth, and the three ways the provider asks for it: `hydrate` (everything), `hydrateLists`
 * (one or more named lists, for a realtime nudge that says which) and `hydrateItems` (some rows of a
 * list, for a nudge that names those too — task 48). Split out of `ListsContext`
 * because this cluster shares one set of guards and one job — deciding when a re-read is safe and
 * folding its answer into state — while `flush` (now in `useOutbox`) is a different job that merely
 * calls into this one. `fetching`/`flushing`/`retry` are passed in rather than owned here: `fetching`
 * is written in this hook but read by `useOutbox`'s flush guard, and `flushing`/`retry` are written
 * there but read here by `refresh`'s and `drainDirty`'s guards — shared bidirectionally, so both
 * hooks receive them from `ListsContext` rather than either owning them.
 *
 * `flushRef` is the same shape as `listsRef` below — a ref `ListsContext` keeps current with a
 * mirroring `useEffect` — for a reason specific to hook order: `useOutbox` builds `flush` from
 * `hydrate`, one hook after this one runs, so `hydrate` cannot close over `flush` directly without a
 * dependency cycle (`hydrate` → `flush` → `hydrate`). Reading it through a ref sidesteps that the
 * same way `listsRef` already sidesteps depending on `state.lists` directly. It exists so
 * `hydrate`'s and `runDirty`'s own `finally` can retrigger the send `fetching.current` turned away:
 * unlike `flushing`/`stuck`, which are self-healing (something already running picks a turned-away
 * write back up), nothing previously called `flush` again once a fetch that was in flight when a
 * write got enqueued finished — the write sat in the outbox until an unrelated event did.
 */
export function useHydration({
  userId,
  dispatch,
  queue,
  live,
  listsRef,
  listCursorsRef,
  fetching,
  flushing,
  retry,
  flushRef,
}: {
  userId: string;
  dispatch: Dispatch<Action>;
  queue: MutableRefObject<WriteAction[]>;
  live: MutableRefObject<boolean>;
  listsRef: MutableRefObject<List[]>;
  listCursorsRef: MutableRefObject<ListCursors>;
  fetching: MutableRefObject<boolean>;
  flushing: MutableRefObject<boolean>;
  retry: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  flushRef: MutableRefObject<(() => Promise<void>) | null>;
}) {
  // Realtime's two. `nudge` is the debounce timer collapsing a burst of somebody else's writes into
  // one fetch; `dirty` is what that burst named — per list, the rows it named or the whole list, or
  // `'all'` once any nudge (or a resubscribe) arrives with no list id, since then nothing narrower is
  // safe and `'all'` absorbs everything after it (see `Dirty` and `markDirty`). Mutated on every
  // nudge regardless of whether the guards below let a fetch start, so nothing a burst names is lost
  // while a write or another fetch is in the way — `drainDirty` is what acts on it once they clear.
  const nudge = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef<Dirty>(new Map());

  // How many reads have succeeded — the only way this app learns it is back online, since it has no
  // connectivity library. A screen whose completion of a stream failed restarts it when this moves.
  // Bumped by a `hydrate` that dispatched, and by a `hydrateLists` or `hydrateItems` in which at
  // least one read succeeded; a successful outbox retry is not one, since `flush` re-reads only after
  // a refusal.
  const [readEpoch, setReadEpoch] = useState(0);

  useEffect(() => {
    return () => {
      if (nudge.current) clearTimeout(nudge.current);
      nudge.current = null;
    };
  }, []);

  /**
   * Server truth, with everything still unsent folded back on top.
   *
   * Unguarded on purpose — the flush loop calls it to roll a refused write back, and that happens
   * with `flushing` set. `refresh` below is the guarded door everyone else comes through.
   *
   * `lists/loaded` replaces state wholesale, so this re-reads as many pages as were loaded before,
   * inside the same `fetching` guard, one page per request: the pages of lists first
   * (`reloadListPages`), then the pages of each list that was open (`reloadPages`). "Loaded before"
   * is read from `listsRef`, a mirror of state, rather than from a dependency: `hydrate` is a
   * dependency of `flush`, which is a dependency of everything, and re-creating that chain on every
   * render is how the effects above it start re-subscribing.
   *
   * A list page that fails fails the whole call — nothing dispatched, state untouched — exactly as
   * a failed read of every list did before lists were paged. An item page that fails only snaps its
   * own list back; see `reloadPages`.
   *
   * The list counts the limits are warned from are read here too, beside page 1, and fail the call
   * the same way: they are the server's numbers, and the pending writes are counted on top of them
   * by `replayState`, so there is no older copy to fall back to that would not count those twice.
   *
   * Returns the array it dispatched, so a caller that needs to know what state holds *now* — the
   * blocked-write path — does not have to wait for React to commit it.
   *
   * The `finally` also retriggers `flush` once `fetching` clears, guarded the same way `enqueueOp`
   * guards its own call: skip when `retry` already has a timer pending, since another write is not
   * evidence the network came back. A write enqueued while this fetch was in flight persisted to the
   * outbox and found `fetching.current` still true, so its own call to `flush` bailed with nothing
   * scheduled — this is what redelivers it. A no-op when there is nothing queued, and a no-op when
   * `flush` is already running (its own `flushing` guard covers that, including the two places below
   * where `flush` calls `hydrate` from *inside* an already-running flush).
   */
  const hydrate = useCallback(async (): Promise<{ error: string | null; lists: List[] | null }> => {
    fetching.current = true;

    try {
      const [pages, read] = await Promise.all([
        reloadListPages(listsRef.current, fetchLists),
        fetchListCounts(),
      ]);
      if (!live.current || pages.lists === null) return { error: pages.error, lists: null };
      if (read.counts === null) return { error: read.error, lists: null };

      const lists = await reloadPages(pages.lists, listsRef.current, fetchItems);
      if (!live.current) return { error: null, lists: null };

      const replayed = replayState(
        { lists, listCursors: pages.cursors, listCounts: read.counts },
        queue.current
      );
      const loaded = replayed.lists;
      dispatch({
        type: 'lists/loaded',
        lists: loaded,
        cursors: pages.cursors,
        counts: replayed.listCounts,
      });
      // Set here too, not only by the mirroring effects: a screen's own mount effect can run in the
      // same commit as this dispatch, and children's effects fire before their parent's — reading
      // a ref there would see it one commit behind, the same trap `hydrate`'s return value exists
      // to avoid for the blocked-write path.
      listsRef.current = loaded;
      listCursorsRef.current = pages.cursors;
      setReadEpoch((epoch) => epoch + 1);
      // The fetched rows and counts, never the replayed view — see `writeCachedLists`.
      void writeCachedLists(userId, lists, pages.cursors, read.counts);
      return { error: null, lists: loaded };
    } finally {
      fetching.current = false;
      if (!retry.current) void flushRef.current?.();
    }
  }, [userId]);

  /**
   * `hydrate`, scoped to `listIds`. Fetches fresh metadata for just those lists; everything else in
   * state passes through `listsRef.current` unchanged. `reloadPages` only reloads a list whose
   * "fetched" copy holds fewer rows than its "previous" copy — for an object compared against
   * itself that is never true, so nothing outside `listIds` triggers a single item request.
   *
   * Deliberately does not cache. The untouched lists it hands `reloadPages` are `listsRef.current`'s
   * own objects — the *replayed* view, which may hold a write the database has not acknowledged
   * yet. Caching that would persist an unsent write as server truth, the mistake `writeCachedLists`
   * exists to avoid. `hydrate` may cache because everything it hands over came from a fetch; this
   * does not, so it does not — the existing `pending === 0` effect below catches this dispatch once
   * the outbox actually empties.
   *
   * A list `fetchList` reports as no longer visible (unshared, purged) is dropped from state. One it
   * has never seen before (freshly shared) is appended **only if it falls inside the loaded range of
   * its stream** — see `withinLoadedRange` — and otherwise dropped, to arrive with its page, the
   * way an item added past a loaded page does. The screen sorts by `joinedAt`, so where in the array
   * it lands does not matter. A per-id fetch that errors leaves that id's local copy untouched,
   * matching a failed nudge-triggered `hydrate`: silent.
   *
   * No counts are read, and none are dispatched, so the ones in state stand: a few named lists say
   * nothing about the rest, and the counts already carry this device's own writes. A removal by
   * somebody else, or an invitation accepted on another device, reaches them at the next full
   * `hydrate` — approximate, by design.
   *
   * The list cursors are read **at the same moment as `previous`** and dispatched unchanged. Read
   * later, a scroll page that landed mid-fetch would be dropped from `lists` by the replace while
   * its cursor advanced, and the lists on it would be skipped for good; read together, the page is
   * dropped with its cursor and the next scroll asks for it again.
   *
   * Runs inside `runDirty`'s `fetching` guard, its only caller, which also retriggers `flush` once
   * the guard clears — see there.
   */
  const hydrateLists = useCallback(async (listIds: Set<string>): Promise<void> => {
    const results = await Promise.all(
      [...listIds].map(async (id) => [id, await fetchList(id)] as const)
    );
    if (!live.current) return;

    const removed = new Set<string>();
    const fetchedById = new Map<string, List>();
    for (const [id, { list, error }] of results) {
      if (error) continue;
      if (list === null) removed.add(id);
      else fetchedById.set(id, list);
    }

    const previous = listsRef.current;
    const cursors = listCursorsRef.current;
    const fetched = previous
      .filter((list) => !removed.has(list.id))
      .map((list) => fetchedById.get(list.id) ?? list);
    for (const [id, list] of fetchedById) {
      if (previous.some((candidate) => candidate.id === id)) continue;
      if (withinLoadedRange(list, cursors)) fetched.push(list);
    }

    const lists = await reloadPages(fetched, previous, fetchItems);
    if (!live.current) return;

    const loaded = replay(lists, queue.current);
    dispatch({ type: 'lists/loaded', lists: loaded, cursors });
    listsRef.current = loaded;
    listCursorsRef.current = cursors;
    if (results.some(([, { error }]) => !error)) setReadEpoch((epoch) => epoch + 1);
  }, []);

  /**
   * `hydrateLists`, narrower still: the rows a burst of nudges named, per list, read by id with one
   * `fetchItemsByIds` per list, in parallel (task 48). One tick on a 400-row list used to re-read
   * every loaded page of it, on every member's device; this reads one row.
   *
   * A list not in state, or never opened (`itemsLoaded` false), is skipped before any request: an
   * item change alters nothing a list row shows, and its rows arrive whole when the list is entered.
   *
   * Each list read is folded in with the reducer's own `items/rowsRefreshed`, which holds the rules
   * for where a row lands — replaced, inserted, removed or dropped, by where it sorts now — over
   * `listsRef.current` and the list cursors read **at the same moment**, for `hydrateLists`' reason.
   * Then the outbox goes back on top with `replay`, so a queued write on a refreshed row survives, and
   * the result is dispatched as `lists/loaded` with the cursors unchanged — the way `reloadPages`
   * folds pages and `hydrateLists` dispatches them.
   *
   * A read that fails leaves its list untouched, silently, as a failed `hydrateLists` read does; the
   * next full re-read repairs it. Does not cache, for `hydrateLists`' reason. Runs inside
   * `runDirty`'s `fetching` guard, its only caller.
   */
  const hydrateItems = useCallback(async (byList: Map<string, Set<string>>): Promise<void> => {
    const opened = [...byList].filter(([listId]) =>
      listsRef.current.some((list) => list.id === listId && list.itemsLoaded)
    );
    if (opened.length === 0) return;

    const results = await Promise.all(
      opened.map(async ([listId, named]) => {
        const ids = [...named];
        return { listId, ids, ...(await fetchItemsByIds(listId, ids)) };
      })
    );
    if (!live.current) return;

    const cursors = listCursorsRef.current;
    let next = { ...initialState, lists: listsRef.current, listCursors: cursors };
    let read = false;
    for (const { listId, ids, items } of results) {
      if (items === null) continue;
      next = listsReducer(next, { type: 'items/rowsRefreshed', listId, ids, items });
      read = true;
    }
    if (!read) return;

    const loaded = replay(next.lists, queue.current);
    dispatch({ type: 'lists/loaded', lists: loaded, cursors });
    listsRef.current = loaded;
    setReadEpoch((epoch) => epoch + 1);
  }, []);

  /**
   * Acts on whatever `dirty` holds, and loops if a nudge names something else while it is working —
   * `hydrate` holds `fetching.current` for its own duration, and this holds it around the named
   * re-reads, so nothing else can start a fetch meanwhile, and this loop is the one place that
   * notices when it is safe to.
   *
   * A burst that named lists is split by what each list needs: the whole list (`hydrateLists`), or
   * only the rows named (`hydrateItems`). One burst may need both, and both run inside **one**
   * `fetching` guard, lists first — so a flush cannot start between them, and the row read folds
   * over what the list read just dispatched. The guard's `finally` retriggers `flush`, for the same
   * reason and under the same guard as `hydrate`'s — see there.
   */
  const runDirty = useCallback(async () => {
    while (live.current && (dirty.current === 'all' || dirty.current.size > 0)) {
      const targets = dirty.current;
      dirty.current = new Map();
      if (targets === 'all') {
        await hydrate();
        continue;
      }

      const lists = new Set<string>();
      const rows = new Map<string, Set<string>>();
      for (const [listId, named] of targets) {
        if (named === 'list') lists.add(listId);
        else rows.set(listId, named);
      }

      fetching.current = true;
      try {
        if (lists.size > 0) await hydrateLists(lists);
        if (rows.size > 0 && live.current) await hydrateItems(rows);
      } finally {
        fetching.current = false;
        if (!retry.current) void flushRef.current?.();
      }
    }
  }, [hydrate, hydrateLists, hydrateItems]);

  /**
   * The nudges a write, or another fetch, turned away — remembered in `dirty` rather than dropped,
   * since nothing redelivers one. Called from the debounce timer once it fires, and from `flush`'s
   * own `finally` once a write stops holding the door.
   *
   * Not called from `hydrate`'s or `runDirty`'s own `finally`: doing so would make a
   * `useCallback` cycle (`drainDirty` → `runDirty` → `drainDirty`) and would race
   * `discardBlocked`/`restoreBlocked`'s `hydrate().then(flush())` chains — a drain fired
   * synchronously inside `hydrate`'s `finally` sets `fetching.current` back to `true` before that
   * `.then` resumes, so `flush` would see it set and bail with the write still queued.
   * `runDirty`'s own loop already covers "something else was named while I was working" without
   * either hazard: a nudge that arrives mid-fetch is picked up by the same `runDirty` call the
   * moment `fetching.current` clears, since its loop is still running.
   */
  const drainDirty = useCallback(() => {
    if (flushing.current || retry.current || fetching.current) return;
    if (dirty.current === 'all' || dirty.current.size > 0) void runDirty();
  }, [runDirty]);

  /**
   * A re-read on demand, for the sharing screen, the chat, and `reloadAll` (coming back to the app,
   * and a pull to refresh).
   *
   * `flush` guards itself against a fetch; nothing guards a fetch against a flush. A read issued
   * while a write is in the air can come back without that write just as the loop removes it from
   * the queue — and the row disappears from the screen until the next fetch. A set `retry` means
   * backoff took over, so we are offline and a fetch would fail anyway.
   *
   * Unlike a nudge, this carries no information about which list changed — "I want the truth" or
   * "the app just came to the foreground" say nothing narrower — so it is always a full `hydrate`,
   * never `hydrateLists` or `hydrateItems`. It also does not check `fetching.current`, so it can in
   * principle start alongside a nudge-driven `runDirty` already in flight; whichever dispatch lands
   * last wins. That gap already exists between any two independent triggers of `hydrate` today, this
   * does not widen it, and the outcome is bounded — one list's view rolls back one cycle, repaired by
   * the next nudge or foreground event — so it is not worth a larger guard here.
   *
   * Clears `dirty`, `'all'` or not: a full re-read covers whatever a burst named.
   *
   * Resolves to the read's error, for a pull to refresh to show (task 48 step 2). Standing down is
   * not a failure: no read ran, so there is nothing to report.
   */
  const refresh = useCallback(async (): Promise<{ error: string | null }> => {
    if (flushing.current || retry.current) return { error: null };
    dirty.current = new Map();
    const { error } = await hydrate();
    return { error };
  }, [hydrate]);

  /**
   * Somebody else changed a list you are in — `listId` when the nudge named one, `undefined` when
   * it did not (a malformed payload, or a resubscribe, which can never know what it missed), and
   * `itemId` when the change was to one of the list's rows (task 48). Trailing debounce, so a burst
   * of their writes is one fetch rather than one each, scoped to whatever the burst actually named:
   * only those rows when it named nothing but rows of a list, that whole list otherwise, everything
   * once it named no list. `markDirty` holds the rules.
   *
   * `dirty` is updated before the early return below, on *every* call: a nudge that arrives while a
   * timer is already pending must still be counted, or a burst naming two lists would silently drop
   * the second one's id. Once `dirty` is `'all'` it stays that way regardless of what arrives after,
   * until something drains it; once a list in it is whole, a row of it named after changes nothing.
   *
   * The nudge itself is never applied to state — it says *that* a list or a row changed, not what,
   * and a fetch of it is the mechanism. That is deliberate: `replay` is the only place that knows
   * how server truth and pending writes combine, a dropped message costs staleness while a
   * mis-applied delta costs divergence, and server-stamped values like `done_at` arrive correct only
   * by being read. A dropped row nudge leaves that row stale until the next full re-read — accepted
   * (task 48, D5).
   *
   * When the guards `drainDirty` carries turn the fetch away, `dirty` already holds what was
   * turned away — nothing extra to remember, unlike the old boolean `owed` this replaced.
   */
  const refreshSoon = useCallback(
    (listId?: string, itemId?: string) => {
      dirty.current = markDirty(dirty.current, listId, itemId);

      if (nudge.current) return;

      nudge.current = setTimeout(() => {
        nudge.current = null;
        drainDirty();
      }, NUDGE_DEBOUNCE_MS);
    },
    [drainDirty]
  );

  return { hydrate, refresh, refreshSoon, drainDirty, readEpoch };
}

/**
 * `dirty` with one more nudge counted — the rules of task 48's D2 and D3. Mutates the map it is
 * handed, as `refreshSoon` always has, and returns what `dirty` should hold now.
 *
 * - `'all'` absorbs everything, and a nudge with no list id makes it `'all'`.
 * - A nudge for a list that names no row makes that list whole, before or after any of its rows;
 *   a whole list stays whole.
 * - Otherwise the row joins that list's set — unless that takes the set past `MAX_NUDGED_ITEMS`, and
 *   then the whole list is read instead: one read of every loaded page beats a request line that
 *   long, and `fetchItemsByIds` refuses one.
 */
export function markDirty(dirty: Dirty, listId?: string, itemId?: string): Dirty {
  if (dirty === 'all' || listId === undefined) return 'all';

  const named = dirty.get(listId);
  if (named === 'list') return dirty;
  if (itemId === undefined) {
    dirty.set(listId, 'list');
    return dirty;
  }

  const rows = named ?? new Set<string>();
  rows.add(itemId);
  dirty.set(listId, rows.size > MAX_NUDGED_ITEMS ? 'list' : rows);
  return dirty;
}

/**
 * Whether a list sorts inside the pages of its stream loaded so far: the stream has ended (its
 * cursor is `null`, so every list of it is loaded), or the list sorts at or before the cursor in
 * that stream's own order. A list past the cursor is left for the page that brings it, so nothing is
 * shown out of place ahead of lists not yet loaded.
 *
 * Each stream has its own order. The live one is `(joinedAt, id)` ascending. The bin is
 * `(deletedAt, id)` descending, so a list binned since the bin was read sorts first, and is in range.
 * Get the bin's direction wrong and the only symptom is a newly binned list missing until a scroll
 * brings it, so it has its own test.
 *
 * Timestamps compare as strings, as `inCreationOrder` compares them: both sides come from the same
 * database in the same format.
 */
export function withinLoadedRange(list: List, cursors: ListCursors): boolean {
  if (list.deletedAt === null) {
    const cursor = cursors.live;
    if (cursor === null || list.joinedAt === null) return true;
    if (list.joinedAt !== cursor.createdAt) return list.joinedAt < cursor.createdAt;
    return list.id <= cursor.id;
  }

  const cursor = cursors.bin;
  if (cursor === null) return true;
  if (list.deletedAt !== cursor.deletedAt) return list.deletedAt > cursor.deletedAt;
  return list.id >= cursor.id;
}
