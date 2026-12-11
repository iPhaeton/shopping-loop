import { PAGE } from '../db/constants.ts';
import type { CursorStream, DbResult, ItemRow, MembershipRow } from '../db/types.ts';
import type { HandleStore } from '../handles/types.ts';
import { writeStatus } from '../outcome/index.ts';
import { MAX_NAME } from './constants.ts';
import type { ToolOutput } from './types.ts';

/** A single write's `{ status, code, message }`, and `wrote` when it was applied. */
export async function written(result: PromiseLike<DbResult>): Promise<ToolOutput> {
  const outcome = writeStatus(await result);
  return { content: outcome, wrote: outcome.status === 'applied' };
}

/** A read the database refused or could not answer: the model sees the code and the words. */
export function readFailed({ error, status }: DbResult): ToolOutput {
  return {
    content: { error: 'read_failed', code: error?.code || null, message: error?.message ?? `status ${status}` },
    isError: true,
    wrote: false,
  };
}

/**
 * A handle under two labels, `id` and `name`, each holding it. Labelled only an id, Haiku acted as if
 * a row had no name: it re-read the list and asked the quarantined model for the titles (issue 14 in
 * docs/chat-known-issues.md, `list_items`' note in `items/index.ts`). Task 42 step 1 (the owner,
 * 2026-11-18) gave eleven results three labels, `handle` the third, as `list_items` was measured with;
 * step 2 (the owner, the same day) took `handle` out of every result. The labels, with the owner's
 * names: `{ id, name }` for `list_lists`' rows and `list_notifications`' `actor` and `list`,
 * `listFields` and `userFields` below, and `list_items`', `add_items`' and `eachItem`'s results in
 * `items/index.ts`. Two labels are not measured yet.
 */
export function handleFields(handle: string) {
  return { id: handle, name: handle };
}

/** A list's handle as `create_list` and `answer_invitation` return it (`handleFields`), null in both when none. */
export function listFields(handle: string | null) {
  return { listId: handle, listName: handle };
}

/** A person's handle as `list_members`, `find_people` and `list_blocked_people` return it (`handleFields`). */
export function userFields(handle: string) {
  return { userId: handle, userName: handle };
}

/**
 * A list as the model sees it: its handle, never its name or its id, labelled `id` and `name`
 * (`handleFields`). `list_items` picks the handle out and keeps its own order.
 */
export function list(row: MembershipRow, handles: HandleStore) {
  return {
    ...handleFields(handles.handle('list', row.lists.id, row.lists.name)),
    role: row.role,
    deletedAt: row.lists.deleted_at ?? null,
  };
}

/**
 * An item as the model sees it: its handle, never its title or its database id. Its entry keeps
 * `listId` (step 7c). `name` and `id` both hold the handle (issue 14; `list_items`' note in
 * `items/index.ts`).
 */
export function item(row: ItemRow, listId: string, handles: HandleStore) {
  const handle = handles.item(row.id, row.title, listId);
  return {
    name: handle,
    id: handle,
    done: row.done_at !== null && row.done_at !== undefined,
    createdAt: row.created_at,
    deletedAt: row.deleted_at ?? null,
  };
}

/**
 * `fetchLists`' rule: a full page has a next one, a short page is the last. The next one is a page
 * handle, whose entry keeps the keyset of the last row read (design point 1).
 */
export function nextOf<Row>(
  rows: Row[],
  stream: CursorStream,
  keyOf: (row: Row) => { at: string; id: string },
  handles: HandleStore
): string | null {
  return rows.length < PAGE ? null : handles.page(stream, keyOf(rows[rows.length - 1]));
}

/** A name or a title as the app sends it: trimmed, and never empty. */
export function trimmed(value: string): string | null {
  const text = value.trim();
  return text === '' ? null : text;
}

/**
 * Whether `name` holds `search`, as `ilike` with `likePattern` (`db/index.ts`) judges it: case folded,
 * accents kept. For reads whose database call takes no search, so the rows are matched after the
 * read: a roster, read whole, and a notification page, whose `next` comes from every row read.
 */
export function holds(name: string | null, search: string): boolean {
  return name !== null && name.toLowerCase().includes(search.toLowerCase());
}

/**
 * Whether `name` is the whole of `search`, `search` already trimmed: case folded, accents kept, as
 * `holds` judges a part. A search's `exact` (issue 12): a row found by part of its name may not be the
 * one meant. `find_people` makes the same comparison with its own `nameKey`.
 */
export function wholeMatch(name: string, search: string): boolean {
  return name.trim().toLowerCase() === search.toLowerCase();
}

/**
 * What a search that matches in code keeps (`list_members`, `list_notifications`,
 * `list_blocked_people`): `holds`, or with the search's `exact` (task 53 step 10) `wholeMatch`, as
 * `likePattern` makes the database judge it for lists and items.
 */
export function matches(name: string | null, search: string, exact: boolean): boolean {
  if (name === null) return false;
  return exact ? wholeMatch(name, search) : holds(name, search);
}

/**
 * Why a name or a title cannot be written, judged after the swap (design points 8 and 10): empty,
 * or longer than the database takes once its handles are the names they stand for.
 */
export function nameProblem(field: string, value: string): string | null {
  const text = trimmed(value);
  if (text === null) return `${field} must not be empty`;
  return Array.from(text).length > MAX_NAME
    ? `${field} must be at most ${MAX_NAME} characters, counting each handle in it as the name it stands for`
    : null;
}
