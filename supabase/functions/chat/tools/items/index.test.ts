import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db, Part } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve, runTool } from '../index.ts';
import { SessionRevoked } from '../outcome/SessionRevoked.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the queries themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return {
    ...actual,
    listOne: jest.fn(),
    itemPage: jest.fn(),
    addItem: jest.fn(),
    renameItem: jest.fn(),
    setItemDone: jest.fn(),
    setItemDeleted: jest.fn(),
  };
});

const DB = {} as Db;
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const ids = (n: number) => Array.from({ length: n }, (_, i) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(i).padStart(12, '0')}`);
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

let minted = 0;
const newId = () => `11111111-2222-4333-8444-${String(minted++).padStart(12, '0')}`;

/** The turn's map: the list `LIST` is ⟦L1⟧. */
let handles: HandleMap;

beforeEach(() => {
  jest.clearAllMocks();
  minted = 0;
  handles = new HandleMap();
  handles.handle('list', LIST, 'Groceries');
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

function itemRow(n: number, done = false, note: string | null = null) {
  return {
    id: ids(200)[n],
    title: `Item ${n}`,
    done_at: done ? '2026-10-01T09:00:00Z' : null,
    deleted_at: null,
    created_at: `2026-09-01T11:00:00.${String(n).padStart(6, '0')}+00:00`,
    note,
  };
}

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, { db: DB, newId, userId: 'u1', email: null, turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] });
}

/** The model's part carries no id and none of these names (design point 1). */
function blind(content: unknown, ...names: string[]) {
  const text = JSON.stringify(content);
  expect(text).not.toMatch(UUID);
  for (const name of names) expect(text).not.toContain(name);
}

/** Items 0…n-1 put in the map as a read of `LIST` would, ⟦I1⟧…. */
function known(count: number): string[] {
  return Array.from({ length: count }, (_, n) => handles.item(ids(200)[n], `Item ${n}`, LIST));
}

describe('list_items', () => {
  // Task 49 step 4 (D6): whether an item has a note, never its text, and no key at all for none.
  it('says hasNote only for an item with a note, and never gives the note', async () => {
    jest.mocked(db.listOne).mockReturnValue(
      ok({ role: 'writer', created_at: 'x', lists: { id: LIST, name: 'Groceries', deleted_at: null } }) as never
    );
    jest.mocked(db.itemPage).mockReturnValue(ok([itemRow(0, false, 'From the deli'), itemRow(1)]) as never);
    const { result } = await call('list_items', { listId: '⟦L1⟧', bin: false, query: null, after: null });
    const [noted, plain] = (result.content as { items: Record<string, unknown>[] }).items;
    expect(noted).toEqual({ name: '⟦I1⟧', id: '⟦I1⟧', done: false, createdAt: itemRow(0).created_at, deletedAt: null, hasNote: true });
    expect(Object.keys(plain)).toEqual(['name', 'id', 'done', 'createdAt', 'deletedAt']);
    blind(result.content, 'From the deli');
    expect(handles.entry('⟦M1⟧')).toBeUndefined();
  });

  it('reads page 1 with the list, and maps done from done_at', async () => {
    jest.mocked(db.listOne).mockReturnValue(
      ok({ role: 'writer', created_at: 'x', lists: { id: LIST, name: 'Groceries', deleted_at: null } }) as never
    );
    jest.mocked(db.itemPage).mockReturnValue(ok([itemRow(0), itemRow(1, true)]) as never);

    const { result } = await call('list_items', { listId: '⟦L1⟧', bin: false, query: null, after: null });

    expect(db.itemPage).toHaveBeenCalledWith(DB, LIST, 'live', null, null);
    // `name` then `id`: the measured order (issue 14) less `handle`, which task 42 step 2 took out.
    expect(Object.keys((result.content as { list: object }).list)).toEqual(['name', 'id', 'role', 'deletedAt']);
    expect(result.content).toEqual({
      list: { name: '⟦L1⟧', id: '⟦L1⟧', role: 'writer', deletedAt: null },
      items: [
        {
          name: '⟦I1⟧',
          id: '⟦I1⟧',
          done: false,
          createdAt: itemRow(0).created_at,
          deletedAt: null,
        },
        {
          name: '⟦I2⟧',
          id: '⟦I2⟧',
          done: true,
          createdAt: itemRow(1).created_at,
          deletedAt: null,
        },
      ],
      next: null,
    });
    blind(result.content, 'Groceries', 'Item 0', 'Item 1');
    // Each item's entry keeps its list (step 7c), for a card to name.
    expect(handles.entry('⟦I2⟧')).toEqual({ kind: 'item', id: ids(200)[1], name: 'Item 1', list: LIST });
  });

  // Task 56 step 1: exact matches first, then loose ones, which are marked.
  describe('with a query', () => {
    type Found = { list?: { id: string }; exactMatches: { id: string }[]; otherMatches: { id: string }[]; next: string | null };
    const titled = (n: number, title: string, more: object = {}) => ({ ...itemRow(n), title, ...more });
    /** The database's answer to each half of a search, and the list. */
    function found(halves: Record<Part, unknown[]>) {
      jest.mocked(db.itemPage).mockImplementation(((...args: Parameters<typeof db.itemPage>) => ok(halves[args[4]!.part])) as never);
      jest.mocked(db.listOne).mockReturnValue(
        ok({ role: 'writer', created_at: 'x', lists: { id: LIST, name: 'Groceries', deleted_at: null } }) as never
      );
    }
    const search = async (query: string, more: object = {}) =>
      (await call('list_items', { listId: '⟦L1⟧', bin: false, query, after: null, ...more })).result.content as Found;
    const marked = (rows: { id: string }[]) => rows.map(({ id }) => handles.isMarked(id));

    it('reads the trimmed query exactly, then loosely for the room left, and gives both, the loose ones marked', async () => {
      found({ exact: [titled(0, 'Milk')], loose: [titled(1, 'almond milk', { note: 'the blue one' }), titled(2, 'milk 2%')] });

      const content = await search('  mILK ');

      expect(jest.mocked(db.itemPage).mock.calls).toEqual([
        [DB, LIST, 'live', null, { text: 'mILK', part: 'exact' }, PAGE],
        [DB, LIST, 'live', null, { text: 'mILK', part: 'loose' }, PAGE - 1],
      ]);
      const row = (n: number, more: object = {}) => ({
        name: `⟦I${n + 1}⟧`,
        id: `⟦I${n + 1}⟧`,
        done: false,
        createdAt: itemRow(n).created_at,
        deletedAt: null,
        ...more,
      });
      expect(content).toEqual({
        list: { name: '⟦L1⟧', id: '⟦L1⟧', role: 'writer', deletedAt: null },
        exactMatches: [row(0)],
        otherMatches: [row(1, { hasNote: true }), row(2)],
        next: null,
      });
      blind(content, 'Milk', 'milk', 'blue');
      expect(marked(content.exactMatches)).toEqual([false]);
      expect(marked(content.otherMatches)).toEqual([true, true]);
      // Never the list searched: every item read from it later would be marked too.
      expect(handles.isMarked('⟦L1⟧')).toBe(false);
    });

    it('gives exact matches alone, loose ones alone, and neither, both fields always there', async () => {
      found({ exact: [titled(0, 'milk'), titled(1, 'Milk')], loose: [] });
      expect(await search('milk')).toMatchObject({ exactMatches: [{ id: '⟦I1⟧' }, { id: '⟦I2⟧' }], otherMatches: [], next: null });
      found({ exact: [], loose: [titled(2, 'oat milk')] });
      expect(await search('milk')).toMatchObject({ exactMatches: [], otherMatches: [{ id: '⟦I3⟧' }], next: null });
      found({ exact: [], loose: [] });
      expect(await search('milk')).toMatchObject({ exactMatches: [], otherMatches: [], next: null });
      expect(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'].map((handle) => handles.isMarked(handle))).toEqual([false, false, true]);
    });

    // PostgREST takes a `*` for a wildcard, so its exact read finds every item.
    it('judges each row itself, so a * search finds only an item titled * exactly', async () => {
      found({ exact: [titled(0, 'bread'), titled(1, '*')], loose: [] });
      const { exactMatches, otherMatches } = await search('*');
      expect([exactMatches.map(({ id }) => id), otherMatches.map(({ id }) => id)]).toEqual([['⟦I2⟧'], ['⟦I1⟧']]);
      expect([marked(exactMatches), marked(otherMatches)]).toEqual([[false], [true]]);
    });

    it('gives a full page an unmarked next that keeps its half, and pages on from it without the list', async () => {
      const loose = Array.from({ length: PAGE - 1 }, (_, n) => titled(n + 1, `milk ${n}`));
      found({ exact: [titled(0, 'milk')], loose });
      const { next } = await search('milk');
      const last = loose[PAGE - 2];
      expect(handles.entry(next!)).toEqual({ kind: 'page', stream: 'live', at: last.created_at, id: last.id, part: 'loose' });

      jest.mocked(db.itemPage).mockClear();
      const page = await search('milk', { after: next });
      expect(jest.mocked(db.itemPage).mock.calls).toEqual([
        [DB, LIST, 'live', { at: last.created_at, id: last.id }, { text: 'milk', part: 'loose' }, PAGE],
      ]);
      expect(page.list).toBeUndefined();
    });

    it('starts the loose ones on the page after one that exact matches fill, in the bin too', async () => {
      const exact = Array.from({ length: PAGE }, (_, n) => titled(n, 'milk', { deleted_at: '2026-10-01T08:00:00+00:00' }));
      found({ exact, loose: [titled(150, 'oat milk')] });
      const first = await search('milk', { bin: true });
      expect([first.exactMatches.length, first.otherMatches.length]).toEqual([PAGE, 0]);
      const cursor = { at: '2026-10-01T08:00:00+00:00', id: exact[PAGE - 1].id };
      expect(handles.entry(first.next!)).toEqual({ kind: 'page', stream: 'bin', ...cursor, part: 'exact' });
      expect(db.itemPage).toHaveBeenCalledTimes(1);

      jest.mocked(db.itemPage).mockClear();
      await search('milk', { bin: true, after: first.next });
      expect(jest.mocked(db.itemPage).mock.calls[0]).toEqual([DB, LIST, 'bin', cursor, { text: 'milk', part: 'exact' }, PAGE]);
    });

    it("refuses a search's next without a query, and a plain one with a query", async () => {
      const keyset = { at: '2026-09-01T11:00:00+00:00', id: ids(1)[0] };
      const refused = expect.objectContaining({ error: 'invalid_input' });
      const read = async (query: string | null, after: string) =>
        (await call('list_items', { listId: '⟦L1⟧', bin: false, query, after })).result.content;
      expect(await read(null, handles.page('live', keyset, 'loose'))).toEqual(refused);
      expect(await read('milk', handles.page('live', keyset))).toEqual(refused);
      expect(db.itemPage).not.toHaveBeenCalled();
    });

    it('reports a failed read of either half', async () => {
      for (const half of ['exact', 'loose']) {
        found({ exact: [], loose: [] });
        jest.mocked(db.itemPage).mockImplementation(((...args: Parameters<typeof db.itemPage>) =>
          args[4]!.part === half ? failure(0, '', 'TypeError: fetch failed') : ok([])) as never);
        expect(await search('milk')).toEqual({ error: 'read_failed', code: null, message: 'TypeError: fetch failed' });
      }
    });

    it('makes binning a loosely found item wait for a card, and not an exactly found one', async () => {
      found({ exact: [titled(0, 'milk')], loose: [titled(1, 'oat milk')] });
      const { exactMatches, otherMatches } = await search('milk');
      const binning = (rows: { id: string }[]) => {
        const resolution = resolve({ id: 'c', name: 'set_items_deleted', input: { itemIds: rows.map(({ id }) => id), deleted: true } }, handles);
        return resolution.ok ? cardFor(resolution, handles) : resolution.content;
      };
      expect(binning(exactMatches)).toBeNull();
      // The card lists every item of the call, marked or not.
      expect(binning([...exactMatches, ...otherMatches])).toMatchObject({
        card: { kind: 'delete_items', items: [{ name: 'milk' }, { name: 'oat milk' }] },
      });
    });
  });

  it('reads a later page without the list, and gives a full page a next handle', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => itemRow(n));
    jest.mocked(db.itemPage).mockReturnValue(ok(rows) as never);
    const after = handles.page('live', { at: '2026-09-01T11:00:00+00:00', id: ids(1)[0] });

    const { result } = await call('list_items', { listId: '⟦L1⟧', bin: false, query: null, after });

    expect(db.listOne).not.toHaveBeenCalled();
    expect(db.itemPage).toHaveBeenCalledWith(DB, LIST, 'live', { at: '2026-09-01T11:00:00+00:00', id: ids(1)[0] }, null);
    const { next, list } = result.content as { next: string; list?: unknown };
    expect(list).toBeUndefined();
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'live', at: rows[PAGE - 1].created_at, id: rows[PAGE - 1].id });
    blind(result.content);
  });

  it('refuses a next handle of the bin for the live items', async () => {
    const after = handles.page('bin', { at: '2026-09-01T11:00:00+00:00', id: ids(1)[0] });
    const { result } = await call('list_items', { listId: '⟦L1⟧', bin: false, query: null, after });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(db.itemPage).not.toHaveBeenCalled();
  });

  it("says so when the list isn't visible to the user", async () => {
    jest.mocked(db.listOne).mockReturnValue(ok(null) as never);
    const { result } = await call('list_items', { listId: '⟦L1⟧', bin: false, query: null, after: null });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'not_found' }) }));
    expect(db.itemPage).not.toHaveBeenCalled();
  });
});

describe('add_items', () => {
  it('adds each title in order under its own id, carrying on past a refusal', async () => {
    jest
      .mocked(db.addItem)
      .mockReturnValueOnce(ok('applied') as never)
      .mockReturnValueOnce(failure(400, 'LM003', 'this list already has 1000 items') as never)
      .mockReturnValueOnce(ok('applied') as never);

    const { result, wrote } = await call('add_items', { listId: '⟦L1⟧', titles: [' Milk ', 'Eggs', 'Bread'] });

    expect(jest.mocked(db.addItem).mock.calls).toEqual([
      [DB, newIdAt(0), LIST, 'Milk'],
      [DB, newIdAt(1), LIST, 'Eggs'],
      [DB, newIdAt(2), LIST, 'Bread'],
    ]);
    // Each new row comes back as a new handle, under two labels; a refused one has none.
    const added = (handle: string | null) => ({ itemId: handle, createdTitle: handle });
    expect(result.content).toEqual([
      { title: ' Milk ', status: 'applied', ...added('⟦I1⟧'), code: null, message: null },
      { title: 'Eggs', status: 'refused', ...added(null), code: 'LM003', message: 'this list already has 1000 items' },
      { title: 'Bread', status: 'applied', ...added('⟦I2⟧'), code: null, message: null },
    ]);
    expect(Object.keys((result.content as object[])[0])).toEqual([
      'title',
      'status',
      'itemId',
      'createdTitle',
      'code',
      'message',
    ]);
    expect(handles.entry('⟦I1⟧')).toEqual({ kind: 'item', id: newIdAt(0), name: 'Milk', list: LIST });
    expect(wrote).toBe(true);
  });

  // Design point 8: no copy tool. The result echoes the handles as the model wrote them.
  it('copies items by their handles, echoing the handles, never the titles', async () => {
    const [one, two] = known(2);
    jest.mocked(db.addItem).mockReturnValue(ok('applied') as never);

    const { result } = await call('add_items', { listId: '⟦L1⟧', titles: [one, `${two} x2`] });

    expect(jest.mocked(db.addItem).mock.calls.map(([, , , title]) => title)).toEqual(['Item 0', 'Item 1 x2']);
    expect((result.content as { title: string }[]).map(({ title }) => title)).toEqual(['⟦I1⟧', '⟦I2⟧ x2']);
    blind(result.content, 'Item 0', 'Item 1');
  });

  it('reads a binned list as in_bin, and a reader’s refusal as refused', async () => {
    jest
      .mocked(db.addItem)
      .mockReturnValueOnce(ok('target_deleted') as never)
      .mockReturnValueOnce(failure(403, '42501', 'not allowed to add to this list') as never);

    const { result, wrote } = await call('add_items', { listId: '⟦L1⟧', titles: ['Milk', 'Eggs'] });

    expect((result.content as { status: string }[]).map(({ status }) => status)).toEqual(['in_bin', 'refused']);
    expect(wrote).toBe(false);
  });

  it('stops the batch, and the turn, on a revoked session', async () => {
    jest
      .mocked(db.addItem)
      .mockReturnValueOnce(ok('applied') as never)
      .mockReturnValueOnce(failure(403, '42501', 'this device has been signed out') as never);

    await expect(call('add_items', { listId: '⟦L1⟧', titles: ['Milk', 'Eggs', 'Bread'] })).rejects.toBeInstanceOf(SessionRevoked);
    expect(db.addItem).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['no titles', []],
    ['51 titles', Array.from({ length: 51 }, (_, n) => `Item ${n}`)],
    ['an empty title', ['Milk', '  ']],
    ['a title of 101 characters', ['x'.repeat(101)]],
  ])('refuses %s before writing', async (_, titles) => {
    const { result } = await call('add_items', { listId: '⟦L1⟧', titles });
    expect(result.isError).toBe(true);
    expect(db.addItem).not.toHaveBeenCalled();
  });
});

describe('set_items_done and set_items_deleted', () => {
  it('ticks each item off in order, each result naming its item by handle', async () => {
    const items = known(2);
    jest.mocked(db.setItemDone).mockReturnValueOnce(ok('applied') as never).mockReturnValueOnce(ok('target_deleted') as never);
    const { result, wrote } = await call('set_items_done', { itemIds: items, done: true });

    expect(jest.mocked(db.setItemDone).mock.calls).toEqual([
      [DB, ids(2)[0], true],
      [DB, ids(2)[1], true],
    ]);
    expect(result.content).toEqual([
      { itemId: '⟦I1⟧', itemName: '⟦I1⟧', status: 'applied', code: null, message: null },
      { itemId: '⟦I2⟧', itemName: '⟦I2⟧', status: 'in_bin', code: null, message: null },
    ]);
    expect(Object.keys((result.content as object[])[0])).toEqual(['itemId', 'itemName', 'status', 'code', 'message']);
    expect(wrote).toBe(true);
  });

  it('restores items from the bin', async () => {
    jest.mocked(db.setItemDeleted).mockReturnValue(ok(null) as never);
    await call('set_items_deleted', { itemIds: known(1), deleted: false });
    expect(db.setItemDeleted).toHaveBeenCalledWith(DB, ids(1)[0], false);
  });

  it('refuses more than 200 handles, or none', async () => {
    for (const itemIds of [[], known(201)]) {
      const { result } = await call('set_items_deleted', { itemIds, deleted: true });
      expect(result.isError).toBe(true);
    }
    expect(db.setItemDeleted).not.toHaveBeenCalled();
  });
});

// Step 7c: the owner's batch rename.
describe('rename_item', () => {
  it('renames each item in order, titles trimmed, carrying on past a refusal; the map takes each new title', async () => {
    const [first, second, third] = known(3);
    jest
      .mocked(db.renameItem)
      .mockReturnValueOnce(ok('applied') as never)
      .mockReturnValueOnce(ok('target_deleted') as never)
      .mockReturnValueOnce(ok('applied') as never);

    const { result, wrote } = await call('rename_item', {
      renames: [
        { itemId: first, name: ' Oat milk ' },
        { itemId: second, name: 'Eggs' },
        { itemId: third, name: `${first} again` },
      ],
    });

    expect(jest.mocked(db.renameItem).mock.calls).toEqual([
      [DB, ids(3)[0], 'Oat milk'],
      [DB, ids(3)[1], 'Eggs'],
      [DB, ids(3)[2], 'Item 0 again'],
    ]);
    // One result per item, naming it by the handle the model passed as `newName`, and an applied one's
    // former title by a handle of its own (step 7d; the fields' names, issue 7).
    expect(result.content).toEqual([
      { newName: first, formerName: '⟦F1⟧', status: 'applied', code: null, message: null },
      { newName: second, formerName: null, status: 'in_bin', code: null, message: null },
      { newName: third, formerName: '⟦F2⟧', status: 'applied', code: null, message: null },
    ]);
    blind(result.content, 'Oat milk', 'Item 0', 'Item 2');
    expect(handles.textOf('⟦F1⟧')).toBe('Item 0');
    expect(handles.textOf('⟦F2⟧')).toBe('Item 2');
    expect(handles.entry('⟦F1⟧')).toEqual({ kind: 'former', row: first, name: 'Item 0' });
    expect(wrote).toBe(true);
    // An applied rename keeps the item's handle and its list; one that didn't land keeps its title.
    expect(handles.entry(first)).toEqual({ kind: 'item', id: ids(3)[0], name: 'Oat milk', list: LIST });
    expect(handles.entry(second)).toEqual({ kind: 'item', id: ids(3)[1], name: 'Item 1', list: LIST });
  });

  // Step 7d, the owner: a former title is marked like any handle a call mints, when the call's input
  // held a marked handle. So its text waits for a card in a title exactly when the row's would have.
  it('marks a former title when the rename held a marked handle, and a title holding it then waits', async () => {
    const [plain, shown] = known(2);
    handles.mark(shown);
    jest.mocked(db.renameItem).mockReturnValue(ok('applied') as never);

    await call('rename_item', { renames: [{ itemId: plain, name: 'Oats' }] });
    await call('rename_item', { renames: [{ itemId: shown, name: 'Rice' }] });
    expect(handles.entry('⟦F1⟧')).toEqual({ kind: 'former', row: plain, name: 'Item 0' });
    expect(handles.entry('⟦F2⟧')).toEqual({ kind: 'former', row: shown, name: 'Item 1', marked: true });

    const waits = (title: string) => {
      const resolution = resolve({ id: 'call_2', name: 'add_items', input: { listId: '⟦L1⟧', titles: [title] } }, handles);
      if (!resolution.ok) throw new Error('not resolved');
      return cardFor(resolution, handles) !== null;
    };
    expect(waits('⟦F1⟧')).toBe(false);
    expect(waits('⟦F2⟧')).toBe(true);
  });

  it('refuses no renames, more than 50, or a blank name, before any write', async () => {
    const [item] = known(1);
    for (const renames of [[], Array.from({ length: 51 }, () => ({ itemId: item, name: 'x' })), [{ itemId: item, name: ' ' }]]) {
      const { result } = await call('rename_item', { renames });
      expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    }
    expect(db.renameItem).not.toHaveBeenCalled();
  });
});

function newIdAt(n: number): string {
  return `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
}
