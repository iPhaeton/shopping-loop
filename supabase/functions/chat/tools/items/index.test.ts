import { decodeCursor, encodeCursor } from '../cursor/index.ts';
import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { runTool } from '../index.ts';
import { SessionRevoked } from '../outcome/index.ts';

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

let minted = 0;
const context = { db: DB, newId: () => ids(60)[minted++], userId: 'u1', email: null, turn: { searches: 0 } };

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

function itemRow(n: number, done = false) {
  return {
    id: ids(200)[n],
    title: `Item ${n}`,
    done_at: done ? '2026-10-01T09:00:00Z' : null,
    deleted_at: null,
    created_at: `2026-09-01T11:00:00.${String(n).padStart(6, '0')}+00:00`,
  };
}

async function call(name: string, input: unknown) {
  return runTool({ id: 'call_1', name, input }, context);
}

beforeEach(() => {
  jest.clearAllMocks();
  minted = 0;
});

describe('list_items', () => {
  it('reads page 1 with the list, and maps done from done_at', async () => {
    jest.mocked(db.listOne).mockReturnValue(
      ok({ role: 'writer', created_at: 'x', lists: { id: LIST, name: 'Groceries', deleted_at: null } }) as never
    );
    jest.mocked(db.itemPage).mockReturnValue(ok([itemRow(0), itemRow(1, true)]) as never);

    const { result, seen } = await call('list_items', { listId: LIST, bin: false, query: 'milk', after: null });

    expect(db.itemPage).toHaveBeenCalledWith(DB, LIST, 'live', null, '%milk%');
    // Step 6: the name a card may show.
    expect(seen).toEqual({ lists: { [LIST]: 'Groceries' } });
    expect(result.content).toEqual({
      list: { id: LIST, name: 'Groceries', role: 'writer', deletedAt: null },
      items: [
        { id: ids(200)[0], title: 'Item 0', done: false, createdAt: itemRow(0).created_at, deletedAt: null },
        { id: ids(200)[1], title: 'Item 1', done: true, createdAt: itemRow(1).created_at, deletedAt: null },
      ],
      next: null,
    });
  });

  it('reads a later page without the list, and gives a full page a cursor', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => itemRow(n));
    jest.mocked(db.itemPage).mockReturnValue(ok(rows) as never);
    const after = encodeCursor('live', { at: '2026-09-01T11:00:00+00:00', id: ids(1)[0] });

    const { result } = await call('list_items', { listId: LIST, bin: false, query: null, after });

    expect(db.listOne).not.toHaveBeenCalled();
    const { next, list } = result.content as { next: string; list?: unknown };
    expect(list).toBeUndefined();
    expect(decodeCursor(next, 'live')).toEqual({ at: rows[PAGE - 1].created_at, id: rows[PAGE - 1].id });
  });

  it("says so when the list isn't visible to the user", async () => {
    jest.mocked(db.listOne).mockReturnValue(ok(null) as never);
    const { result } = await call('list_items', { listId: LIST, bin: false, query: null, after: null });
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

    const { result, wrote } = await call('add_items', { listId: LIST, titles: [' Milk ', 'Eggs', 'Bread'] });

    expect(jest.mocked(db.addItem).mock.calls).toEqual([
      [DB, ids(3)[0], LIST, 'Milk'],
      [DB, ids(3)[1], LIST, 'Eggs'],
      [DB, ids(3)[2], LIST, 'Bread'],
    ]);
    expect(result.content).toEqual([
      { title: 'Milk', itemId: ids(3)[0], status: 'applied', code: null, message: null },
      { title: 'Eggs', itemId: ids(3)[1], status: 'refused', code: 'LM003', message: 'this list already has 1000 items' },
      { title: 'Bread', itemId: ids(3)[2], status: 'applied', code: null, message: null },
    ]);
    expect(wrote).toBe(true);
  });

  it('reads a binned list as in_bin, and a reader’s refusal as refused', async () => {
    jest
      .mocked(db.addItem)
      .mockReturnValueOnce(ok('target_deleted') as never)
      .mockReturnValueOnce(failure(403, '42501', 'not allowed to add to this list') as never);

    const { result, wrote } = await call('add_items', { listId: LIST, titles: ['Milk', 'Eggs'] });

    expect((result.content as { status: string }[]).map(({ status }) => status)).toEqual(['in_bin', 'refused']);
    expect(wrote).toBe(false);
  });

  it('stops the batch, and the turn, on a revoked session', async () => {
    jest
      .mocked(db.addItem)
      .mockReturnValueOnce(ok('applied') as never)
      .mockReturnValueOnce(failure(403, '42501', 'this device has been signed out') as never);

    await expect(call('add_items', { listId: LIST, titles: ['Milk', 'Eggs', 'Bread'] })).rejects.toBeInstanceOf(SessionRevoked);
    expect(db.addItem).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['no titles', []],
    ['51 titles', Array.from({ length: 51 }, (_, n) => `Item ${n}`)],
    ['an empty title', ['Milk', '  ']],
  ])('refuses %s before writing', async (_, titles) => {
    const { result } = await call('add_items', { listId: LIST, titles });
    expect(result.isError).toBe(true);
    expect(db.addItem).not.toHaveBeenCalled();
  });
});

describe('set_items_done and set_items_deleted', () => {
  it('ticks each item off in order', async () => {
    jest.mocked(db.setItemDone).mockReturnValueOnce(ok('applied') as never).mockReturnValueOnce(ok('target_deleted') as never);
    const { result, wrote } = await call('set_items_done', { itemIds: ids(2), done: true });

    expect(jest.mocked(db.setItemDone).mock.calls).toEqual([
      [DB, ids(2)[0], true],
      [DB, ids(2)[1], true],
    ]);
    expect(result.content).toEqual([
      { itemId: ids(2)[0], status: 'applied', code: null, message: null },
      { itemId: ids(2)[1], status: 'in_bin', code: null, message: null },
    ]);
    expect(wrote).toBe(true);
  });

  it('restores items from the bin', async () => {
    jest.mocked(db.setItemDeleted).mockReturnValue(ok(null) as never);
    await call('set_items_deleted', { itemIds: ids(1), deleted: false });
    expect(db.setItemDeleted).toHaveBeenCalledWith(DB, ids(1)[0], false);
  });

  it('refuses more than 200 ids, or none', async () => {
    for (const itemIds of [[], ids(201)]) {
      const { result } = await call('set_items_deleted', { itemIds, deleted: true });
      expect(result.isError).toBe(true);
    }
    expect(db.setItemDeleted).not.toHaveBeenCalled();
  });
});

describe('rename_item', () => {
  it('renames with the title trimmed', async () => {
    jest.mocked(db.renameItem).mockReturnValue(ok('applied') as never);
    const { result } = await call('rename_item', { itemId: ids(1)[0], title: ' Oat milk ' });
    expect(db.renameItem).toHaveBeenCalledWith(DB, ids(1)[0], 'Oat milk');
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
  });
});
