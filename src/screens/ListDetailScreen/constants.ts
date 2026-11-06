import type { SortKey } from '../../state/arrange/types';

/**
 * Between the safe-area inset and the header row: puts the row at y 60, where the mockup draws it,
 * on the iPhone 17e.
 */
export const HEADER_GAP = 13;

/** How far the sky reaches above the header — past any pull-down bounce, so that shows sky and
 * never the band color behind the list. */
export const OVERSCROLL_SKY = 1000;

/**
 * How tall the header's sky is on the mockup in search mode, top of the screen to the horizon strip
 * — a first guess only. The header is 224–318pt depending on the mode and the lines under the slot,
 * so the strip over the status bar draws its slice of a sky as tall as the header measures, and
 * lines up with the header's own sky underneath it, as Sharing's does.
 */
export const SEARCH_SKY_H = 268;

/** List detail's sort buttons, left to right in priority order. */
export const SORT_KEYS: readonly SortKey[] = ['todo', 'az', 'date'];

/** How long the bin keeps an item before the nightly purge deletes it for good. */
export const PURGE_DAYS = 30;
