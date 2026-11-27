export type Direction = 'asc' | 'desc';

/**
 * The sort as a set of keys, each its own toggle button, compared in a fixed priority: `todo` (if
 * on), then `az` (if on), then `date`. `date` is never off: it is the last key, so it breaks every
 * tie the others leave — names are not unique, no database rule says so — and no key after it could
 * change anything, since no two rows share a stamp.
 */
export type ListSort = { az: Direction | null; date: Direction };
export type ItemSort = ListSort & { todo: 'first' | 'last' | null };
export type SortKey = 'todo' | 'az' | 'date';

export type Fields<T> = {
  text: (row: T) => string;
  stamp: (row: T) => string | null;
  done?: (row: T) => boolean;
  /** A second text a search also matches, never sorted by: an item's note (task 49, D8). */
  note?: (row: T) => string | null;
};

/** A row's texts as a search compares them, folded once per row object (`foldedOf`). */
export type Folded = { text: string; note: string | null };
