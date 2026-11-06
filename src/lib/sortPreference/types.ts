import type { ItemSort, ListSort } from '../../state/arrange/types';

/**
 * The sorts somebody changed, and nothing else: the Lists screen's, and one item sort per list.
 * **Only non-default keys are stored** (the user's words) — `az` and `todo` only while on, `date`
 * only as `'desc'` — so a key set back to its default is deleted, a list left with nothing is
 * deleted, and with nothing left anywhere the storage key itself is removed.
 *
 * **Never pruned.** The client cannot tell a list that is gone from one past the pages it loaded,
 * an entry is ~50 bytes, and only lists somebody re-sorted have one.
 */
export type StoredSorts = {
  lists?: Partial<ListSort>;
  items?: Record<string, Partial<ItemSort>>;
};
