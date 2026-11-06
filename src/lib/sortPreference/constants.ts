import type { StoredSorts } from './types';

export const VERSION = 1;

/**
 * One key per device, not per account, and not cleared on sign-out — as the theme is. List ids are
 * globally unique, so two accounts on one device never collide; a list both of them are on shares
 * its sort, which is accepted. Never sent to the server.
 */
export const KEY = 'sort-preference';

export const NO_STORED_SORTS: StoredSorts = {};
