import type { ReactNode } from 'react';

import type { Blocked } from '../restorePlan/types';
import type { List, ListCounts, ListCursors, Stream } from '../types';
import type { Completion, PageOutcome } from '../usePaging/types';

export type ListsContextValue = {
  lists: List[];
  /**
   * Where the next page of each stream of lists starts, `null` once that stream has ended. The Lists
   * screen reads them to know whether a scroll has more to fetch, and whether the bin count is only
   * what is loaded so far.
   */
  listCursors: ListCursors;
  /**
   * How many live lists you own and are on in total — the database's last word plus this device's
   * own writes since. Approximate, and only for warning before the tap: the Lists screen swaps its
   * Create bar for a sentence at either limit. The database is what enforces them.
   */
  listCounts: ListCounts;
  /** Whose lists these are. The sharing screen needs it to tell your own roster row from the rest. */
  userId: string;
  /** `loading` until there is something to show — a cached copy, or the first fetch settling. */
  status: 'loading' | 'ready';
  /** The last write the database *refused*, for the screen to render. Cleared by the next success. */
  error: string | null;
  /** Writes the database has not acknowledged yet. `0` means everything is saved. */
  pending: number;
  /**
   * A queued write that landed on something in the bin, waiting for the user to say what to do.
   *
   * Distinct from `error` because nothing went wrong and nothing has been thrown away: the write is
   * still at the head of the outbox, still on disk, and either `restoreBlocked` or `discardBlocked`
   * will move it. The flush loop is stopped while this is set.
   */
  blocked: Blocked | null;
  /** The most recent realtime nudge, for a screen with its own un-cached state (only
   * `SharingScreen`'s roster, today) to know when to re-read. `listId` is undefined for a
   * resubscribe or malformed payload — the same "might have missed something, re-check everything"
   * signal `refreshSoon()` already treats as `dirty = 'all'`. `itemId` is set when the change was to
   * one of the list's rows (task 48), which says nothing about who is on it. A fresh object every
   * time, even for the same listId twice in a row, so an effect keyed on it always re-fires. */
  lastNudge: Nudge | null;
  /**
   * The most recent `notifications/changed` nudge — one of this account's notifications was added,
   * answered, read or withdrawn — for `NotificationsContext`'s unread count and the Notifications
   * screen, which hold their state outside this reducer. Like `lastNudge`, a fresh object every time,
   * and bumped on a resubscribe too, since anything sent while the socket was down is gone.
   */
  lastNotificationsNudge: object | null;
  /**
   * How many reads of the database have succeeded since mount. There is no connectivity library, so
   * a read that succeeds is how the app learns it is back online: a screen whose completion of a
   * stream failed restarts it when this moves. Bumped by every full re-read that dispatched, and by
   * every re-read of named lists in which at least one read succeeded — not by an outbox retry.
   */
  readEpoch: number;
  /** Returns the id of the new list, or null when `name` was blank. */
  createList: (name: string) => string | null;
  renameList: (listId: string, name: string) => void;
  addItem: (listId: string, title: string) => void;
  renameItem: (listId: string, itemId: string, title: string) => void;
  /** The note under an item's title; blank or `null` clears it. */
  setItemNote: (listId: string, itemId: string, note: string | null) => void;
  toggleItem: (listId: string, itemId: string) => void;
  setListDeleted: (listId: string, deleted: boolean) => void;
  setItemDeleted: (listId: string, itemId: string, deleted: boolean) => void;
  /** Lifts every tombstone in the blocked write's way, then lets it through. */
  restoreBlocked: () => void;
  /** Gives up on the blocked write and drops it. */
  discardBlocked: () => void;
  /**
   * Server truth again, on demand. A read, so it is safe to call at any time after mount. Resolves
   * to the read's error, `null` when it stood down because a write was in the air or backing off.
   */
  refresh: () => Promise<{ error: string | null }>;
  /**
   * What coming back to the app does: end the outbox's backoff, send what is queued, then `refresh`.
   * A pull to refresh calls it too (task 48 step 2), and shows what it resolves to — the re-read's
   * error, or `null` when it succeeded or had to stand down.
   */
  reloadAll: () => Promise<string | null>;
  /**
   * The next page of one stream of a list's rows — whichever the screen is showing, the live rows or
   * the bin. Resolves once the page is in state (`loaded`), when it failed (`failed`, cursor
   * untouched), or at once when there is nothing to load (`skipped`: no cursor, or a page for that
   * list already in flight). A read, so it is safe to call at any time after mount.
   */
  loadMore: (listId: string, stream: Stream) => Promise<PageOutcome>;
  /**
   * A list's first page of both streams — call this on entering it. A no-op once `itemsLoaded` is
   * already true, or while a fetch for that list is already in flight. A read, so it is safe to
   * call at any time after mount.
   */
  loadListItems: (listId: string) => Promise<void>;
  /**
   * The next page of one stream of lists — live, or the bin while the screen is showing it. Resolves
   * as `loadMore` does. A read, so it is safe to call at any time after mount.
   */
  loadMoreLists: (stream: Stream) => Promise<PageOutcome>;
  /**
   * Every remaining page of one list's live rows, one at a time, for a search or a sort that is only
   * right over all of them: until the cursor is `null` (`complete`), the first page that fails
   * (`failed`), 2,000 live rows held (`capped`), or `signal` aborts (`stopped`). See `usePaging`.
   */
  loadAllItems: (listId: string, signal: AbortSignal) => Promise<Completion>;
  /** `loadAllItems` for the live lists. */
  loadAllLists: (signal: AbortSignal) => Promise<Completion>;
  /**
   * One list by id, for a screen whose list is not in state — it can sort past the pages loaded so
   * far once somebody else bins it. Resolves to the list, or `null` when this account cannot see it.
   * A read, so it is safe to call at any time after mount.
   */
  loadList: (listId: string) => Promise<List | null>;
};

/** What one `list/changed` nudge named, as `subscribeToChanges` decoded it. */
export type Nudge = { listId: string | undefined; itemId: string | undefined };

export type Props = {
  userId: string;
  /** A write was refused because this device's session was revoked elsewhere — hand off to the
   * caller, which owns `useSession()`; this provider stays session-agnostic (see `ListsProvider`). */
  onSessionRevoked: () => void;
  children: ReactNode;
};
