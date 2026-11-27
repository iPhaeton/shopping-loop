import type { ChevronDirection } from './types';

/**
 * `ChevronIcon`'s path for each way it points, on a 24 viewBox. `down` and `up` are `right` turned
 * (task 49): an item's note shows `down` while folded and `up` while unfolded, as step 2 drew them.
 */
export const CHEVRON_PATHS: Record<ChevronDirection, string> = {
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
};
