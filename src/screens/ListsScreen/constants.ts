import type { SortKey } from '../../state/arrange/types';
import type { List } from '../../state/types';

/** A stable empty array while loading, so the `FlatList`'s `data` prop never allocates a new one. */
export const NONE: List[] = [];

/**
 * How tall the sky layer is, comfortably covering the header (title, banner, add bar, horizon)
 * plus a generous buffer, so a top overscroll always reveals more sky rather than the ground color
 * underneath it. Not tied to the header's real measured height — a bounded, generous constant is
 * simpler and the overshoot only has to outlast a normal pull-to-refresh bounce.
 */
export const SKY_HEIGHT = 520;

/** How long the bin keeps a list before the nightly purge deletes it for good. */
export const PURGE_DAYS = 30;

/** Lists' sort buttons, left to right in priority order. */
export const SORT_KEYS: readonly SortKey[] = ['az', 'date'];
