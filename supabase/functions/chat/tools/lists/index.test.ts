import { decodeCursor, encodeCursor } from '../cursor/index.ts';
import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { runTool } from '../index.ts';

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
const context = { db: DB, newId: () => NEW_ID, userId: 'u1', email: null, turn: { searches: 0 } };
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

function membership(n: number, deletedAt: string | null = null) {
  const id = `0b6f6d3e-6a43-4a8c-9a59-${String(n).padStart(12, '0')}`;
  return { role: 'owner', created_at: `2026-09-01T11:00:${String(n % 60).padStart(2, '0')}+00:00`, lists: { id, name: `List ${n}`, deleted_at: deletedAt } };
}

async function call(name: string, input: unknown) {
  return runTool({ id: 'call_1', name, input }, context);
}

beforeEach(() => jest.clearAllMocks());

describe('list_lists', () => {
  it("reads page 1 of the live lists with the user's counts", async () => {
    jest.mocked(db.listPage).mockReturnValue(ok([membership(1)]) as never);
    jest.mocked(db.listCounts).mockReturnValue(ok([{ owned: 1, total: 3 }]) as never);

    const { result, wrote, seen } = await call('list_lists', { bin: false, query: null, after: null });

    expect(db.listPage).toHaveBeenCalledWith(DB, 'live', null, null);
    // Step 6: the names a card may show.
    expect(seen).toEqual({ lists: { [membership(1).lists.id]: 'List 1' } });
    expect(result).toEqual({
      callId: 'call_1',
      content: {
        lists: [{ id: membership(1).lists.id, name: 'List 1', role: 'owner', deletedAt: null }],
        next: null,
        counts: { owned: 1, total: 3 },
      },
      isError: false,
    });
    expect(wrote).toBe(false);
  });

  it('gives a full page a next cursor at its last row, and reads the bin without counts', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => membership(n, `2026-10-0${(n % 9) + 1}T08:00:00Z`));
    jest.mocked(db.listPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_lists', { bin: true, query: null, after: null });
    const { next } = result.content as { next: string };

    expect(decodeCursor(next, 'bin')).toEqual({ at: rows[PAGE - 1].lists.deleted_at, id: rows[PAGE - 1].lists.id });
    expect(db.listCounts).not.toHaveBeenCalled();
  });

  it('searches in the query, trimmed and escaped, and pages on from a cursor', async () => {
    jest.mocked(db.listPage).mockReturnValue(ok([]) as never);
    const after = encodeCursor('live', { at: '2026-09-01T11:00:00+00:00', id: LIST });

    await call('list_lists', { bin: false, query: '  50%  ', after });

    expect(db.listPage).toHaveBeenCalledWith(DB, 'live', { at: '2026-09-01T11:00:00+00:00', id: LIST }, '%50\\%%');
    expect(db.listCounts).not.toHaveBeenCalled();
  });

  it("refuses a cursor from the other stream, or one it didn't make", async () => {
    const live = encodeCursor('live', { at: '2026-09-01T11:00:00+00:00', id: LIST });
    for (const after of [live, 'not-a-cursor']) {
      const { result } = await call('list_lists', { bin: true, query: null, after });
      expect(result.isError).toBe(true);
    }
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
  it('creates the list under a fresh id, with the name trimmed', async () => {
    jest.mocked(db.insertList).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call('create_list', { name: '  Groceries ' });

    expect(db.insertList).toHaveBeenCalledWith(DB, NEW_ID, 'Groceries');
    expect(result.content).toEqual({ status: 'applied', code: null, message: null, listId: NEW_ID });
    expect(wrote).toBe(true);
  });

  it('passes a limit refusal on with its code and the database’s words', async () => {
    jest.mocked(db.insertList).mockReturnValue(failure(400, 'LM001', 'you already own 100 lists') as never);
    const { result, wrote } = await call('create_list', { name: 'One more' });

    expect(result.content).toEqual(
      expect.objectContaining({ status: 'refused', code: 'LM001', message: 'you already own 100 lists' })
    );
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
    const { result, wrote } = await call('rename_list', { listId: LIST, name: 'Food' });
    expect(result.content).toEqual({ status: 'in_bin', code: null, message: null });
    expect(wrote).toBe(false);
  });

  it('reads a writer’s refusal as refused, and a network failure as failed', async () => {
    jest.mocked(db.setListDeleted).mockReturnValueOnce(failure(403, '42501', 'only an owner can delete this list') as never);
    expect((await call('set_list_deleted', { listId: LIST, deleted: true })).result.content).toEqual({
      status: 'refused',
      code: '42501',
      message: 'only an owner can delete this list',
    });

    jest.mocked(db.setListDeleted).mockReturnValueOnce(failure(0, '', 'TypeError: fetch failed') as never);
    expect((await call('set_list_deleted', { listId: LIST, deleted: false })).result.content).toEqual({
      status: 'failed',
      code: null,
      message: 'TypeError: fetch failed',
    });
  });
});

describe('runTool', () => {
  it.each([
    ['an unknown tool', 'drop_table', {}, 'unknown_tool'],
    ['an id that is not a UUID', 'rename_list', { listId: 'groceries', name: 'x' }, 'invalid_input'],
    ['a missing input', 'rename_list', { listId: LIST }, 'invalid_input'],
    ['an input the tool does not take', 'set_list_deleted', { listId: LIST, deleted: true, force: true }, 'invalid_input'],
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
    const { result } = await call('rename_list', { listId: LIST, name: 'Food' });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'failed' }) }));
  });
});
