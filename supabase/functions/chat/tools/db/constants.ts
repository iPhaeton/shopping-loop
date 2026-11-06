/** Rows per page, of lists and of items alike: plenty to answer from, small enough to read whole. */
export const PAGE = 100;

/** `listsApi`'s `MEMBERSHIP_COLUMNS` and `ITEM_COLUMNS`, verbatim. */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at';
