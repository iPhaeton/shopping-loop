import { MAX_ROWS } from '../listsApi/constants';

/**
 * Notifications per page — the user's number (task 28, request 7), as `LIST_PAGE_SIZE` is. Bounded
 * above by `MAX_ROWS`, and asserted.
 */
export const NOTIFICATION_PAGE_SIZE = 100;

/**
 * The most a single read may ask for: PostgREST's `max_rows`, which the database clamps to as well.
 * The screen asks for more than a page only to re-read what it already shows, and past this it
 * re-reads this many and pages on from there. Exported here because a screen may not import values
 * from `listsApi`, whose suites mock it whole.
 */
export const NOTIFICATION_RELOAD_MAX = MAX_ROWS;

/** Blocked people per page, as `NOTIFICATION_PAGE_SIZE` (D8). */
export const BLOCKED_PAGE_SIZE = 100;
