/** Rows per page, of lists and of items alike: plenty to answer from, small enough to read whole. */
export const PAGE = 100;

/**
 * `listsApi`'s `MEMBERSHIP_COLUMNS` and `ITEM_COLUMNS`, verbatim. `note` came with the app's (task 49
 * step 3); `item()` builds its own fields and leaves the note's text out of every result (D6).
 */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at, note';
