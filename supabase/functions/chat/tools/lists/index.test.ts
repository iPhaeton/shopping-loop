import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db, Part } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve, runTool } from '../index.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the queries themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return {
    ...actual,
    listPage: jest.fn(),
    listCounts: jest.fn(),
    insertList: jest.fn(),
    renameList: jest.fn(),
    setListDeleted: jest.fn(),
  };
});

const DB = {} as Db;
const NEW_ID = '11111111-2222-4333-8444-555555555555';
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

/** The turn's map: the open list `LIST` is ⟦L1⟧, as the loop would have put it. */
let handles: HandleMap;
beforeEach(() => {
  jest.clearAllMocks();
  handles = new HandleMap();
  handles.handle('list', LIST, 'Groceries');
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

function membership(n: number, deletedAt: string | null = null) {
  const id = `0b6f6d3e-6a43-4a8c-9a59-${String(n).padStart(12, '0')}`;
  return { role: 'owner', created_at: `2026-09-01T11:00:${String(n % 60).padStart(2, '0')}+00:00`, lists: { id, name: `List ${n}`, deleted_at: deletedAt } };
}

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, { db: DB, newId: () => NEW_ID, userId: 'u1', email: null, turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] });
}

/** The model's part carries no id and none of these names (design point 1). */
function blind(content: unknown, ...names: string[]) {
  const text = JSON.stringify(content);
  expect(text).not.toMatch(UUID);
  for (const name of names) expect(text).not.toContain(name);
}

describe('list_lists', () => {
  it("reads page 1 of the live lists with the user's counts", async () => {
    jest.mocked(db.listPage).mockReturnValue(ok([membership(1)]) as never);
    jest.mocked(db.listCounts).mockReturnValue(ok([{ owned: 1, total: 3 }]) as never);

    const { result, wrote } = await call('list_lists', { bin: false, query: null, after: null });

    expect(db.listPage).toHaveBeenCalledWith(DB, 'live', null, null);
    expect(result).toEqual({
      callId: 'call_1',
      content: {
        lists: [{ id: '⟦L2⟧', name: '⟦L2⟧', role: 'owner', deletedAt: null }],
        next: null,
        counts: { owned: 1, total: 3 },
      },
      isError: false,
    });
    // The owner's order (task 42), which `toEqual` doesn't check.
    expect(Object.keys((result.content as { lists: object[] }).lists[0])).toEqual(['id', 'name', 'role', 'deletedAt']);
    blind(result.content, 'List 1');
    // The other half: the name, for cards and replies.
    expect(handles.entry('⟦L2⟧')).toEqual({ kind: 'list', id: membership(1).lists.id, name: 'List 1' });
    expect(wrote).toBe(false);
  });

  it('gives a list read again its handle, with the fresh name', async () => {
    jest.mocked(db.listPage).mockReturnValue(
      ok([{ role: 'writer', created_at: '2026-09-01T11:00:00+00:00', lists: { id: LIST, name: 'Food', deleted_at: null } }]) as never
    );
    jest.mocked(db.listCounts).mockReturnValue(ok([{ owned: 0, total: 1 }]) as never);
    const { result } = await call('list_lists', { bin: false, query: null, after: null });
    expect((result.content as { lists: unknown[] }).lists).toEqual([
      { id: '⟦L1⟧', name: '⟦L1⟧', role: 'writer', deletedAt: null },
    ]);
    expect(handles.named('list', LIST)).toEqual({ id: LIST, name: 'Food' });
  });

  it('gives a full page a next handle whose entry keeps the last row, and reads the bin without counts', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => membership(n, `2026-10-0${(n % 9) + 1}T08:00:00Z`));
    jest.mocked(db.listPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_lists', { bin: true, query: null, after: null });
    const { next } = result.content as { next: string };

    expect(next).toBe('⟦N1⟧');
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'bin', at: rows[PAGE - 1].lists.deleted_at, id: rows[PAGE - 1].lists.id });
    blind(result.content);
    expect(db.listCounts).not.toHaveBeenCalled();
  });

  // Task 56 step 1: exact matches first, then loose ones, which are marked.
  describe('with a query', () => {
    type Found = { exactMatches: { id: string }[]; otherMatches: { id: string }[]; next: string | null };
    const named = (n: number, name: string, deletedAt: string | null = null) => {
      const row = membership(n, deletedAt);
      return { ...row, lists: { ...row.lists, name } };
    };
    /** The database's answer to each half of a search, and the user's counts. */
    function found(halves: Record<Part, unknown[]>) {
      jest.mocked(db.listPage).mockImplementation(((...args: Parameters<typeof db.listPage>) => ok(halves[args[3]!.part])) as never);
      jest.mocked(db.listCounts).mockReturnValue(ok([{ owned: 2, total: 2 }]) as never);
    }
    const search = async (query: string, more: object = {}) =>
      (await call('list_lists', { bin: false, query, after: null, ...more })).result.content as Found;
    const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
    const marked = (rows: { id: string }[]) => rows.map(({ id }) => handles.isMarked(id));

    it('reads the trimmed query exactly, then loosely for the room left, and gives both, the loose ones marked', async () => {
      found({ exact: [named(1, 'Party')], loose: [named(2, 'Garden party'), named(3, 'Party hats')] });

      const { result } = await call('list_lists', { bin: false, query: ' PARTY  ', after: null });

      expect(jest.mocked(db.listPage).mock.calls).toEqual([
        [DB, 'live', null, { text: 'PARTY', part: 'exact' }, PAGE],
        [DB, 'live', null, { text: 'PARTY', part: 'loose' }, PAGE - 1],
      ]);
      const row = (handle: string) => ({ id: handle, name: handle, role: 'owner', deletedAt: null });
      expect(result.content).toEqual({
        exactMatches: [row('⟦L2⟧')],
        otherMatches: [row('⟦L3⟧'), row('⟦L4⟧')],
        next: null,
        counts: { owned: 2, total: 2 },
      });
      blind(result.content, 'Party', 'party');
      expect(['⟦L1⟧', '⟦L2⟧', '⟦L3⟧', '⟦L4⟧'].map((handle) => handles.isMarked(handle))).toEqual([false, false, true, true]);
    });

    it('gives exact matches alone, loose ones alone, and neither, both fields always there', async () => {
      found({ exact: [named(1, 'Lidl'), named(2, 'lidl')], loose: [] });
      const twins = await search('Lidl');
      expect(twins).toMatchObject({ exactMatches: [{ id: '⟦L2⟧' }, { id: '⟦L3⟧' }], otherMatches: [], next: null });
      expect(marked(twins.exactMatches)).toEqual([false, false]);

      found({ exact: [], loose: [named(3, 'Birthday party')] });
      const loose = await search('party');
      expect(loose).toMatchObject({ exactMatches: [], otherMatches: [{ id: '⟦L4⟧' }], next: null });
      expect(marked(loose.otherMatches)).toEqual([true]);

      found({ exact: [], loose: [] });
      expect(await search('zoo')).toEqual({ exactMatches: [], otherMatches: [], next: null, counts: { owned: 2, total: 2 } });
    });

    // PostgREST takes a `*` for a wildcard, so its exact read finds every list.
    it('judges each row itself, so a * search finds only a list named * exactly', async () => {
      found({ exact: [named(1, 'Groceries'), named(2, '*')], loose: [] });
      const { exactMatches, otherMatches } = await search('*');
      expect([ids(exactMatches), ids(otherMatches)]).toEqual([['⟦L3⟧'], ['⟦L2⟧']]);
      expect([marked(exactMatches), marked(otherMatches)]).toEqual([[false], [true]]);
    });

    it('gives a full page an unmarked next that keeps its half, and pages on from it among the loose ones', async () => {
      const loose = Array.from({ length: PAGE - 1 }, (_, n) => named(n + 2, `Party ${n}`));
      found({ exact: [named(1, 'Party')], loose });
      const { next } = await search('party');
      const last = loose[PAGE - 2];
      expect(handles.entry(next!)).toEqual({ kind: 'page', stream: 'live', at: last.created_at, id: last.lists.id, part: 'loose' });

      jest.mocked(db.listPage).mockClear();
      jest.mocked(db.listCounts).mockClear();
      await search('party', { after: next });
      expect(jest.mocked(db.listPage).mock.calls).toEqual([
        [DB, 'live', { at: last.created_at, id: last.lists.id }, { text: 'party', part: 'loose' }, PAGE],
      ]);
      expect(db.listCounts).not.toHaveBeenCalled();
    });

    it('reads the bin by when each list was deleted, with no counts', async () => {
      const rows = Array.from({ length: PAGE }, (_, n) => named(n, 'Party', '2026-10-01T08:00:00+00:00'));
      found({ exact: rows, loose: [] });
      const content = await search('party', { bin: true });
      expect(handles.entry(content.next!)).toEqual({
        kind: 'page',
        stream: 'bin',
        at: '2026-10-01T08:00:00+00:00',
        id: rows[PAGE - 1].lists.id,
        part: 'exact',
      });
      expect(content).not.toHaveProperty('counts');
      expect(db.listPage).toHaveBeenCalledTimes(1);
    });

    it("refuses a search's next without a query, and a plain one with a query", async () => {
      const keyset = { at: '2026-09-01T11:00:00+00:00', id: LIST };
      const refused = expect.objectContaining({ error: 'invalid_input' });
      expect((await call('list_lists', { bin: false, query: null, after: handles.page('live', keyset, 'loose') })).result.content).toEqual(refused);
      expect((await call('list_lists', { bin: false, query: 'party', after: handles.page('live', keyset) })).result.content).toEqual(refused);
      expect(db.listPage).not.toHaveBeenCalled();
    });

    it('makes binning a loosely found list wait for a card, and not an exactly found one', async () => {
      found({ exact: [named(1, 'Party')], loose: [named(2, 'Garden party')] });
      const { exactMatches, otherMatches } = await search('party');
      const binning = ([{ id }]: { id: string }[]) => {
        const resolution = resolve({ id: 'c', name: 'set_list_deleted', input: { listId: id, deleted: true } }, handles);
        return resolution.ok ? cardFor(resolution, handles) : resolution.content;
      };
      expect(binning(exactMatches)).toBeNull();
      expect(binning(otherMatches)).toMatchObject({ card: { kind: 'delete_list', list: { name: 'Garden party' } } });
    });
  });

  it("refuses a next handle of the other stream, and one the map doesn't hold", async () => {
    const live = handles.page('live', { at: '2026-09-01T11:00:00+00:00', id: LIST });
    expect((await call('list_lists', { bin: true, query: null, after: live })).result).toEqual(
      expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) })
    );
    expect((await call('list_lists', { bin: true, query: null, after: '⟦N9⟧' })).result.content).toEqual(
      expect.objectContaining({ code: 'look_up_first', message: 'read it again with list_lists' })
    );
    expect(db.listPage).not.toHaveBeenCalled();
  });

  it('reports a failed read with its code and words', async () => {
    jest.mocked(db.listPage).mockReturnValue(failure(0, '', 'TypeError: fetch failed') as never);
    const { result } = await call('list_lists', { bin: false, query: null, after: null });
    expect(result).toEqual(
      expect.objectContaining({ isError: true, content: { error: 'read_failed', code: null, message: 'TypeError: fetch failed' } })
    );
  });
});

describe('create_list', () => {
  it('creates the list under a fresh id, with the name trimmed, and hands back its handle', async () => {
    jest.mocked(db.insertList).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call('create_list', { name: '  Weekend ' });

    expect(db.insertList).toHaveBeenCalledWith(DB, NEW_ID, 'Weekend');
    expect(result.content).toEqual({
      status: 'applied',
      code: null,
      message: null,
      listId: '⟦L2⟧',
      listName: '⟦L2⟧',
    });
    // The new list's entry takes the name as written.
    expect(handles.entry('⟦L2⟧')).toEqual({ kind: 'list', id: NEW_ID, name: 'Weekend' });
    expect(wrote).toBe(true);
  });

  it('copies a list name by its handle', async () => {
    jest.mocked(db.insertList).mockReturnValue(ok(null) as never);
    const { result } = await call('create_list', { name: '⟦L1⟧ 2' });
    expect(db.insertList).toHaveBeenCalledWith(DB, NEW_ID, 'Groceries 2');
    blind(result.content, 'Groceries');
  });

  it('passes a limit refusal on with its code and the database’s words', async () => {
    jest.mocked(db.insertList).mockReturnValue(failure(400, 'LM001', 'you already own 100 lists') as never);
    const { result, wrote } = await call('create_list', { name: 'One more' });

    expect(result.content).toEqual({
      status: 'refused',
      code: 'LM001',
      message: 'you already own 100 lists',
      listId: null,
      listName: null,
    });
    expect(handles.size).toBe(1);
    expect(wrote).toBe(false);
  });

  it('refuses an empty name before writing', async () => {
    const { result } = await call('create_list', { name: '   ' });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(db.insertList).not.toHaveBeenCalled();
  });
});

describe('rename_list and set_list_deleted', () => {
  it('reads a binned target as in_bin, not as success', async () => {
    jest.mocked(db.renameList).mockReturnValue(ok('target_deleted') as never);
    const { result, wrote } = await call('rename_list', { listId: '⟦L1⟧', name: 'Food' });
    expect(db.renameList).toHaveBeenCalledWith(DB, LIST, 'Food');
    expect(result.content).toEqual({ status: 'in_bin', code: null, message: null, formerName: null });
    expect(handles.named('list', LIST)).toEqual({ id: LIST, name: 'Groceries' });
    expect(wrote).toBe(false);
  });

  it('gives a renamed list its new name in the map, under the same handle', async () => {
    jest.mocked(db.renameList).mockReturnValue(ok(null) as never);
    await call('rename_list', { listId: '⟦L1⟧', name: ' Food ' });
    expect(handles.handleOf('list', LIST)).toBe('⟦L1⟧');
    expect(handles.named('list', LIST)).toEqual({ id: LIST, name: 'Food' });
  });

  // Step 7d: the list's handle now shows "Food", so the name it had gets a handle of its own.
  it('returns the former name as a handle that shows it', async () => {
    jest.mocked(db.renameList).mockReturnValue(ok(null) as never);
    const { result } = await call('rename_list', { listId: '⟦L1⟧', name: 'Food' });
    expect(result.content).toEqual({ status: 'applied', code: null, message: null, formerName: '⟦F1⟧' });
    blind(result.content, 'Groceries', 'Food');
    expect(handles.textOf('⟦F1⟧')).toBe('Groceries');
    expect(handles.textOf('⟦L1⟧')).toBe('Food');
  });

  it('reads a writer’s refusal as refused, and a network failure as failed', async () => {
    jest.mocked(db.setListDeleted).mockReturnValueOnce(failure(403, '42501', 'only an owner can delete this list') as never);
    expect((await call('set_list_deleted', { listId: '⟦L1⟧', deleted: true })).result.content).toEqual({
      status: 'refused',
      code: '42501',
      message: 'only an owner can delete this list',
    });

    jest.mocked(db.setListDeleted).mockReturnValueOnce(failure(0, '', 'TypeError: fetch failed') as never);
    expect((await call('set_list_deleted', { listId: '⟦L1⟧', deleted: false })).result.content).toEqual({
      status: 'failed',
      code: null,
      message: 'TypeError: fetch failed',
    });
  });
});

describe('runTool', () => {
  it.each([
    ['an unknown tool', 'drop_table', {}, 'unknown_tool'],
    ['an id that is not a handle', 'rename_list', { listId: 'groceries', name: 'x' }, 'invalid_input'],
    ['a real id in place of a handle', 'rename_list', { listId: LIST, name: 'x' }, 'invalid_input'],
    ['a missing input', 'rename_list', { listId: '⟦L1⟧' }, 'invalid_input'],
    ['an input the tool does not take', 'set_list_deleted', { listId: '⟦L1⟧', deleted: true, force: true }, 'invalid_input'],
    ['a wrong type', 'list_lists', { bin: 'yes', query: null, after: null }, 'invalid_input'],
  ])('answers %s with an error result, never a throw', async (_, name, input, error) => {
    const { result } = await call(name, input);
    expect(result).toEqual({ callId: 'call_1', content: expect.objectContaining({ error }), isError: true });
  });

  it('answers a tool that throws unexpectedly with an error result', async () => {
    jest.mocked(db.renameList).mockImplementation(() => {
      throw new TypeError('boom');
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = await call('rename_list', { listId: '⟦L1⟧', name: 'Food' });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'failed' }) }));
  });
});
