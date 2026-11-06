import type { ListCounts, ListCursors, State } from '../types';

/** Before the first fetch: no lists, and no list cursors — "nothing asked yet", not "ended". */
export const NO_LIST_CURSORS: ListCursors = { live: null, bin: null };

/**
 * Before the first count arrives. Zero rather than "unknown": the counts only decide whether the
 * app warns before the tap, and below every limit is the direction that fails safe — the database
 * still refuses what it must.
 */
export const NO_LIST_COUNTS: ListCounts = { owned: 0, total: 0 };

export const initialState: State = {
  lists: [],
  listCursors: NO_LIST_CURSORS,
  listCounts: NO_LIST_COUNTS,
};
