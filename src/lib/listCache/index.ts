import AsyncStorage from '@react-native-async-storage/async-storage';

import type { List, ListCounts, ListCursors } from '../../state/types';
import { inOrder } from '../storageQueue';
import { VERSION } from './constants';

/**
 * The last rows the database handed over, so a cold start with no signal shows the lists instead of
 * claiming the account has none.
 *
 * Disposable by design — anything unreadable is dropped and re-fetched, which is the whole
 * difference between this and `src/lib/outbox/index.ts`. Losing the cache costs a round trip; losing the
 * outbox loses the user's writes.
 */

const keyFor = (userId: string) => `lists:${userId}`;

export async function readCachedLists(
  userId: string
): Promise<{ lists: List[]; cursors: ListCursors; counts: ListCounts } | null> {
  const raw = await AsyncStorage.getItem(keyFor(userId));
  if (!raw) return null;

  try {
    const stored = JSON.parse(raw) as {
      v?: unknown;
      lists?: unknown;
      cursors?: unknown;
      counts?: unknown;
    };
    if (
      stored.v !== VERSION ||
      !Array.isArray(stored.lists) ||
      !isCursors(stored.cursors) ||
      !isCounts(stored.counts)
    ) {
      return null;
    }
    return { lists: stored.lists as List[], cursors: stored.cursors, counts: stored.counts };
  } catch {
    return null;
  }
}

/**
 * Only ever the rows a fetch returned, never the view on screen. The screen is server truth with
 * the outbox replayed on top; cache that, and the next load replays those same writes onto rows
 * that already contain them — a `list/created` appends by id, and the list appears twice. The same
 * goes for `counts`: the ones the fetch read, before a pending create is counted on top.
 */
export function writeCachedLists(
  userId: string,
  lists: List[],
  cursors: ListCursors,
  counts: ListCounts
): Promise<void> {
  const stored = JSON.stringify({
    v: VERSION,
    lists,
    cursors,
    counts,
    fetchedAt: new Date().toISOString(),
  });
  return inOrder(() => AsyncStorage.setItem(keyFor(userId), stored));
}

function cursor(c: unknown) {
  return c === null || typeof c === 'object';
}

/** Both keys present — `null` or an object each — since `undefined` would read as "there is more". */
function isCursors(value: unknown): value is ListCursors {
  if (typeof value !== 'object' || value === null) return false;
  const { live, bin } = value as { live?: unknown; bin?: unknown };
  return cursor(live) && cursor(bin);
}

/** Both numbers present, since `undefined` would compare below every limit. */
function isCounts(value: unknown): value is ListCounts {
  if (typeof value !== 'object' || value === null) return false;
  const { owned, total } = value as { owned?: unknown; total?: unknown };
  return typeof owned === 'number' && typeof total === 'number';
}

export function clearCachedLists(userId: string): Promise<void> {
  return inOrder(() => AsyncStorage.removeItem(keyFor(userId)));
}
