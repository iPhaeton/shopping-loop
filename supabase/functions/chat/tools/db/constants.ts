/** Rows per page, of lists and of items alike: plenty to answer from, small enough to read whole. */
export const PAGE = 100;

/**
 * The most rows one read can return: `max_rows` in `supabase/config.toml`, and the ceiling
 * `my_notifications` and `my_blocked_users` put on `p_limit`. A search of either reads this many at a
 * time (task 56 step 1).
 */
export const MAX_ROWS = 1000;

/**
 * `listsApi`'s `MEMBERSHIP_COLUMNS` and `ITEM_COLUMNS`, verbatim. `note` came with the app's (task 49
 * step 3); `item()` builds its own fields and leaves the note's text out of every result (D6).
 */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at, note';
