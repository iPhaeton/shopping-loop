import { MAX_NUDGED_ITEMS } from '../../lib/listsApi/constants';
import type { List, ListCursors } from '../types';
import { markDirty, withinLoadedRange } from './index';
import type { Dirty } from './types';

// Only the pure functions are under test; the hook's reads and cache stay out of it.
jest.mock('../../lib/listsApi', () => ({}));
jest.mock('../../lib/listCache', () => ({}));

const JOINED = '2026-09-01T08:00:00+00:00';

function list(id: string, deletedAt: string | null, joinedAt: string | null = JOINED): List {
  return { id, name: id, role: 'owner', deletedAt, joinedAt, itemsLoaded: false, items: [], nextLive: null, nextBin: null };
}

/**
 * A list a nudge names, never seen before, is shown only if it sorts inside its stream's loaded
 * pages. The bin is paged newest deletion first, so "inside" is at or *above* the bin cursor — get
 * the direction wrong and a list binned elsewhere stays hidden until a scroll brings it, which
 * nothing else would catch.
 */
describe('withinLoadedRange, for the bin', () => {
  const CURSOR = { deletedAt: '2026-09-10T09:00:00+00:00', id: 'm5' };
  const cursors: ListCursors = { live: null, bin: CURSOR };

  it('keeps a list deleted after the cursor’s row, which sorts above it', () => {
    expect(withinLoadedRange(list('m9', '2026-09-10T10:00:00+00:00'), cursors)).toBe(true);
  });

  it('leaves a list deleted before the cursor’s row for the page that brings it', () => {
    expect(withinLoadedRange(list('m1', '2026-09-10T08:00:00+00:00'), cursors)).toBe(false);
  });

  /** Equal stamps fall back to the id, descending: a larger id sorts first. */
  it('breaks an equal stamp by id, on either side of the cursor', () => {
    expect(withinLoadedRange(list('m6', CURSOR.deletedAt), cursors)).toBe(true);
    expect(withinLoadedRange(list('m5', CURSOR.deletedAt), cursors)).toBe(true);
    expect(withinLoadedRange(list('m4', CURSOR.deletedAt), cursors)).toBe(false);
  });

  it('keeps any binned list once the bin has ended', () => {
    expect(withinLoadedRange(list('m1', '2020-01-01T00:00:00+00:00'), { live: null, bin: null })).toBe(true);
  });

  /** The live cursor says nothing about the bin, nor the bin's about live lists. */
  it('judges each stream by its own cursor', () => {
    const live = { createdAt: '2026-09-01T09:00:00+00:00', id: 'm5' };
    expect(withinLoadedRange(list('m1', '2026-09-10T08:00:00+00:00'), { live, bin: null })).toBe(true);
    expect(withinLoadedRange(list('m9', null, '2026-09-01T10:00:00+00:00'), { live, bin: CURSOR })).toBe(false);
    expect(withinLoadedRange(list('m1', null, JOINED), { live, bin: CURSOR })).toBe(true);
  });
});

/** Every nudge in `nudges` counted, in order, from an empty burst. */
function burst(...nudges: [listId?: string, itemId?: string][]): Dirty {
  return nudges.reduce<Dirty>((dirty, [listId, itemId]) => markDirty(dirty, listId, itemId), new Map());
}

/** `dirty` as plain data: `'all'`, or each list's sorted row ids or `'list'`. */
function named(dirty: Dirty): unknown {
  if (dirty === 'all') return 'all';
  return Object.fromEntries([...dirty].map(([id, rows]) => [id, rows === 'list' ? 'list' : [...rows].sort()]));
}

/**
 * Task 48, D2 and D3: a burst that names only rows of a list re-reads only those rows; anything else
 * for that list makes it the whole list, and a nudge with no list makes it everything.
 */
describe('markDirty', () => {
  it('collects the rows a burst named, per list', () => {
    expect(named(burst(['l1', 'i1'], ['l1', 'i2'], ['l2', 'i9'], ['l1', 'i1']))).toEqual({
      l1: ['i1', 'i2'],
      l2: ['i9'],
    });
  });

  it('makes a list whole when a nudge for it names no row, before or after its rows', () => {
    expect(named(burst(['l1', 'i1'], ['l1'], ['l2', 'i9']))).toEqual({ l1: 'list', l2: ['i9'] });
    expect(named(burst(['l1'], ['l1', 'i1']))).toEqual({ l1: 'list' });
  });

  it(`makes a list whole past ${MAX_NUDGED_ITEMS} rows, and not at it`, () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i): [string, string] => ['l1', `i${i}`]);

    expect(named(burst(...rows(MAX_NUDGED_ITEMS)))).toEqual({
      l1: rows(MAX_NUDGED_ITEMS).map(([, id]) => id).sort(),
    });
    expect(named(burst(...rows(MAX_NUDGED_ITEMS + 1)))).toEqual({ l1: 'list' });
    expect(named(burst(...rows(MAX_NUDGED_ITEMS + 1), ['l1', 'late']))).toEqual({ l1: 'list' });
  });

  /** A resubscribe or a malformed payload cannot know what it missed, so nothing narrower is safe. */
  it('makes everything dirty for a nudge with no list, and absorbs whatever comes after', () => {
    expect(burst(['l1', 'i1'], [undefined, undefined])).toBe('all');
    expect(burst([undefined, undefined], ['l1', 'i1'], ['l2'])).toBe('all');
  });
});
