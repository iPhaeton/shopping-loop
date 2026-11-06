/**
 * Where completing a stream stops: 2,000 live rows held — 20 pages of lists, 5 of items. Not
 * "bounded by the limits": the database accepts overshoot, and an account already past a limit keeps
 * everything, so the loop needs its own stop.
 */
export const COMPLETION_CAP = 2000;

/** The lists have one guard for both streams, kept in a map of its own under this key. */
export const LISTS = 'lists';
