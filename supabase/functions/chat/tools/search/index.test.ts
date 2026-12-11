import { MAX_ROWS, PAGE } from '../db/constants.ts';
import type { DbResult, Keyset, Part } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import type { Page } from '../handles/types.ts';
import { byMatch, readWhole, rowsAfter, searchNext, searchPage, strayPage } from './index.ts';

/** Task 56 step 1: what the searches by name share. Each tool's own suite checks what it does with it. */

type Row = { id: string; at: string };

const uuid = (n: number) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(n).padStart(12, '0')}`;
/** Rows `from` to `from + count - 1`, the newest first, as a newest-first read gives them. */
const newest = (count: number, from = 0): Row[] =>
  Array.from({ length: count }, (_, n) => ({
    id: uuid(from + n),
    at: `2026-09-01T11:00:00.${String(999_999 - from - n).padStart(6, '0')}+00:00`,
  }));
const keyOf = (row: Row): Keyset => ({ at: row.at, id: row.id });
const ok = (data: unknown): DbResult => ({ data, error: null, status: 200 });
const broken: DbResult = { data: null, error: { message: 'TypeError: fetch failed' }, status: 0 };
const pageAt = (row: Row, part: Part): Page => ({ stream: 'bin', ...keyOf(row), part });

describe('searchPage', () => {
  const exact = newest(3);
  const loose = newest(247, 1000);
  /** The database's two halves of a search, newest first. */
  const reading = (halves: Record<Part, Row[]>) =>
    jest.fn(async (part: Part, after: Keyset | null, limit: number) => ok(rowsAfter(halves[part], after, keyOf).slice(0, limit)));

  // The task's own example: 250 items hold the word, and 3 have it as their whole title.
  it('reads exact matches first, then loose ones, as one sequence of full pages', async () => {
    const read = reading({ exact, loose });

    const first = await searchPage<Row>(read, null);
    expect(first).toEqual({ rows: [...exact, ...loose.slice(0, 97)], more: 'loose' });
    expect(read.mock.calls).toEqual([
      ['exact', null, PAGE],
      ['loose', null, 97],
    ]);

    read.mockClear();
    const second = await searchPage<Row>(read, pageAt(loose[96], 'loose'));
    expect(second).toEqual({ rows: loose.slice(97, 197), more: 'loose' });
    // A cursor among the loose matches reads them alone.
    expect(read.mock.calls).toEqual([['loose', keyOf(loose[96]), PAGE]]);

    expect(await searchPage<Row>(read, pageAt(loose[196], 'loose'))).toEqual({ rows: loose.slice(197), more: null });
  });

  it('stops at a page that exact matches fill, and starts the loose ones on the next', async () => {
    const many = newest(PAGE);
    const read = reading({ exact: many, loose: loose.slice(0, 2) });

    expect(await searchPage<Row>(read, null)).toEqual({ rows: many, more: 'exact' });
    expect(read).toHaveBeenCalledTimes(1);

    expect(await searchPage<Row>(read, pageAt(many[PAGE - 1], 'exact'))).toEqual({ rows: loose.slice(0, 2), more: null });
    expect(read.mock.calls.slice(1)).toEqual([
      ['exact', keyOf(many[PAGE - 1]), PAGE],
      ['loose', null, PAGE],
    ]);
  });

  it('goes on among the exact matches, and fills their last page with loose ones', async () => {
    const many = newest(PAGE + 40);
    const page = await searchPage<Row>(reading({ exact: many, loose }), pageAt(many[PAGE - 1], 'exact'));
    expect(page).toEqual({ rows: [...many.slice(PAGE), ...loose.slice(0, 60)], more: 'loose' });
  });

  it('ends when nothing matches, and when loose matches run out', async () => {
    expect(await searchPage<Row>(reading({ exact: [], loose: [] }), null)).toEqual({ rows: [], more: null });
    expect(await searchPage<Row>(reading({ exact, loose: [] }), null)).toEqual({ rows: exact, more: null });
  });

  it('gives back the read that failed, whichever half it was', async () => {
    expect(await searchPage<Row>(async () => broken, null)).toEqual({ failed: broken });
    const second = async (part: Part) => (part === 'exact' ? ok([]) : broken);
    expect(await searchPage<Row>(second, null)).toEqual({ failed: broken });
  });
});

describe('searchNext', () => {
  it("is null on the last page, and else a page handle that keeps the last row and its half", () => {
    const handles = new HandleMap();
    const rows = newest(2);
    expect(searchNext({ rows, more: null }, 'live', keyOf, handles)).toBeNull();
    const next = searchNext({ rows, more: 'loose' }, 'live', keyOf, handles)!;
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'live', ...keyOf(rows[1]), part: 'loose' });
  });
});

describe('byMatch', () => {
  it('parts the rows in their order, and marks only the loose ones', () => {
    const mark = jest.fn();
    const matches = byMatch([1, 2, 3, 4], (n) => n % 2 === 0, (n) => `row ${n}`, mark);
    expect(matches).toEqual({ exactMatches: ['row 2', 'row 4'], otherMatches: ['row 1', 'row 3'] });
    expect(mark.mock.calls).toEqual([['row 1', 1], ['row 3', 3]]);
  });
});

describe('readWhole', () => {
  it('reads 1,000 rows at a time until a short read', async () => {
    const all = newest(2 * MAX_ROWS + 5);
    const read = jest.fn(async (before: Keyset | null) => ok(rowsAfter(all, before, keyOf).slice(0, MAX_ROWS)));
    expect(await readWhole<Row>(read, keyOf)).toEqual({ rows: all });
    expect(read.mock.calls).toEqual([[null], [keyOf(all[MAX_ROWS - 1])], [keyOf(all[2 * MAX_ROWS - 1])]]);
  });

  it('reads once more after an exactly full read, and takes a null body as no rows', async () => {
    const all = newest(MAX_ROWS);
    const read = jest.fn(async (before: Keyset | null) => ok(before === null ? all : null));
    expect(await readWhole<Row>(read, keyOf)).toEqual({ rows: all });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('gives back a read that failed, and none of the rows before it', async () => {
    const all = newest(MAX_ROWS);
    expect(await readWhole<Row>(async (before) => (before === null ? ok(all) : broken), keyOf)).toEqual({ failed: broken });
  });
});

describe('rowsAfter', () => {
  const at = (id: number, time: string): Row => ({ id: uuid(id), at: time });

  it('takes every row with no cursor, and the older ones with one', () => {
    const rows = newest(5);
    expect(rowsAfter(rows, null, keyOf)).toEqual(rows);
    expect(rowsAfter(rows, keyOf(rows[1]), keyOf)).toEqual(rows.slice(2));
    // The cursor's own row may be gone by now.
    expect(rowsAfter([rows[0], ...rows.slice(2)], keyOf(rows[1]), keyOf)).toEqual(rows.slice(2));
  });

  it('breaks a tie by the id', () => {
    const rows = [at(3, '2026-09-01T11:00:00+00:00'), at(2, '2026-09-01T11:00:00+00:00'), at(1, '2026-09-01T11:00:00+00:00')];
    expect(rowsAfter(rows, keyOf(rows[1]), keyOf)).toEqual([rows[2]]);
  });

  // The database drops a fraction's trailing zeros, and the whole fraction of an even second.
  it("orders timestamps whatever their fraction's length", () => {
    const rows = [at(1, '2026-09-01T11:00:00.123+00:00'), at(2, '2026-09-01T11:00:00.12+00:00'), at(3, '2026-09-01T11:00:00+00:00')];
    expect(rowsAfter(rows, keyOf(rows[0]), keyOf)).toEqual(rows.slice(1));
    expect(rowsAfter(rows, keyOf(rows[1]), keyOf)).toEqual(rows.slice(2));
  });
});

describe('strayPage', () => {
  const [row] = newest(1);
  const plain: Page = { stream: 'live', ...keyOf(row) };

  it("takes no cursor, and a cursor of the same stream and the same kind of read", () => {
    expect(strayPage(null, 'live', true)).toBe(false);
    expect(strayPage(plain, 'live', false)).toBe(false);
    expect(strayPage({ ...plain, part: 'loose' }, 'live', true)).toBe(false);
  });

  it("refuses another stream's, a search's for a read without a query, and the reverse", () => {
    expect(strayPage(plain, 'bin', false)).toBe(true);
    expect(strayPage({ ...plain, part: 'exact' }, 'live', false)).toBe(true);
    expect(strayPage(plain, 'live', true)).toBe(true);
  });
});
