import { MAX_ROWS, PAGE } from '../db/constants.ts';
import type { CursorStream, DbResult, Keyset, Part } from '../db/types.ts';
import type { HandleStore, Page } from '../handles/types.ts';
import type { Failed, Matches, SearchPage } from './types.ts';

/**
 * What the searches by name share (task 56 step 1, the owner, 2026-12-11). Until then each took an
 * `exact` argument, which the model sent as false in 1,363 of the 1,870 searches that had an exact
 * match to find. Now every search looks for exact matches first:
 *
 * - **`list_lists`, `list_items` and `list_notifications`** return both, `exactMatches` and
 *   `otherMatches`, since names repeat and a request may cover several rows. They page as one
 *   sequence: the exact matches, then the loose ones (`searchPage`).
 * - **`list_members`, `find_people` and `list_blocked_people`** return the exact matches if there are
 *   any, otherwise the loose ones, and `exact` says which: people's names are unique, so an exact
 *   match settles who is meant.
 *
 * **A loose match is marked**, so a call on it can wait for a card: someone else's row may hold the
 * user's word. Only that row's own handles are marked, never the list searched nor the `next`, which
 * `runTool` would spread to every row read from them.
 */

/**
 * One page of a search: exact matches after the cursor, then loose ones, `PAGE` rows in all. A cursor
 * among the loose matches reads those alone. A page that exact matches fill stops there, and the next
 * one goes on from them.
 */
export async function searchPage<Row>(
  read: (part: Part, after: Keyset | null, limit: number) => PromiseLike<DbResult>,
  after: Page | null
): Promise<SearchPage<Row> | Failed> {
  const keyset = after && { at: after.at, id: after.id };
  let exact: Row[] = [];
  if (after?.part !== 'loose') {
    const found = await read('exact', keyset, PAGE);
    if (found.error) return { failed: found };
    exact = found.data as Row[];
    if (exact.length >= PAGE) return { rows: exact, more: 'exact' };
  }

  const room = PAGE - exact.length;
  const found = await read('loose', after?.part === 'loose' ? keyset : null, room);
  if (found.error) return { failed: found };
  const loose = found.data as Row[];
  return { rows: [...exact, ...loose], more: loose.length < room ? null : 'loose' };
}

/** A search page's `next`: a handle that keeps the last row's keyset and its half, or `null` when no more rows are left. */
export function searchNext<Row>(
  { rows, more }: SearchPage<Row>,
  stream: CursorStream,
  keyOf: (row: Row) => Keyset,
  handles: HandleStore
): string | null {
  return more === null ? null : handles.page(stream, keyOf(rows[rows.length - 1]), more);
}

/**
 * A page's rows as the model gets them, `mark` marking what each loose one shows. `isExact` judges
 * every row, whichever half read it: PostgREST takes a `*` for a wildcard, so the database can call a
 * row exact that isn't (`likePattern` in `db/index.ts`).
 */
export function byMatch<Row, Shown>(
  rows: Row[],
  isExact: (row: Row) => boolean,
  show: (row: Row) => Shown,
  mark: (shown: Shown, row: Row) => void
): Matches<Shown> {
  const matches: Matches<Shown> = { exactMatches: [], otherMatches: [] };
  for (const row of rows) {
    const shown = show(row);
    if (isExact(row)) {
      matches.exactMatches.push(shown);
    } else {
      mark(shown, row);
      matches.otherMatches.push(shown);
    }
  }
  return matches;
}

/**
 * Every row of a newest-first read whose database function takes no search, `MAX_ROWS` at a time until
 * a short read, so that it is matched whole: matched a page at a time, page two could report no exact
 * match after page one had one.
 */
export async function readWhole<Row>(
  read: (before: Keyset | null) => PromiseLike<DbResult>,
  keyOf: (row: Row) => Keyset
): Promise<{ rows: Row[] } | Failed> {
  const rows: Row[] = [];
  for (;;) {
    const page = await read(rows.length === 0 ? null : keyOf(rows[rows.length - 1]));
    if (page.error) return { failed: page };
    const found = (page.data ?? []) as Row[];
    rows.push(...found);
    if (found.length < MAX_ROWS) return { rows };
  }
}

/**
 * The rows of a newest-first read, already in memory, that come after a cursor. Compared as text, as
 * the database orders them: its timestamps all come in UTC, so one that sorts first is the earlier,
 * and a UUID sorts by its letters.
 */
export function rowsAfter<Row>(rows: Row[], after: Keyset | null, keyOf: (row: Row) => Keyset): Row[] {
  if (after === null) return rows;
  return rows.filter((row) => {
    const { at, id } = keyOf(row);
    return at < after.at || (at === after.at && id < after.id);
  });
}

/**
 * Whether an `after` is not this read's: another stream's, a search's page for a read without a query,
 * or the reverse.
 */
export function strayPage(after: Page | null, stream: CursorStream, searching: boolean): boolean {
  return after !== null && (after.stream !== stream || (after.part !== undefined) !== searching);
}
