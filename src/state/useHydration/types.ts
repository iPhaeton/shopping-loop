/**
 * What a burst of realtime nudges named, waiting to be re-read. `'all'` once anything arrived with no
 * list id (a malformed payload, or a resubscribe, which cannot know what it missed) — then nothing
 * narrower is safe, and it absorbs everything after it. Otherwise, per list: the ids of the rows the
 * burst named, or `'list'` when that list has to be re-read whole — a nudge for it that named no row,
 * or more rows than `MAX_NUDGED_ITEMS`.
 */
export type Dirty = 'all' | Map<string, Set<string> | 'list'>;
