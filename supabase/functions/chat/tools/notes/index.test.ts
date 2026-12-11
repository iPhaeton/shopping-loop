import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve, runTool } from '../index.ts';
import { SessionRevoked } from '../outcome/SessionRevoked.ts';
import { MAX_NOTE } from '../tool/constants.ts';
import { readNotes, setItemNoteTool } from './index.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the calls themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return { ...actual, itemsByIds: jest.fn(), listsByIds: jest.fn(), findItemsByNote: jest.fn(), setItemNote: jest.fn() };
});

const DB = {} as Db;
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const OTHER = '0b6f6d3e-6a43-4a8c-9a59-2f2f6f2f6f2f';
const ids = (n: number) => Array.from({ length: n }, (_, i) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(i).padStart(12, '0')}`);
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
const DELI = 'Get the one from the deli, not the supermarket';

/** The turn's map: the list `LIST` is ⟦L1⟧, `OTHER` ⟦L2⟧. */
let handles: HandleMap;

beforeEach(() => {
  jest.clearAllMocks();
  handles = new HandleMap();
  handles.handle('list', LIST, 'Groceries');
  handles.handle('list', OTHER, 'Party');
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

function itemRow(n: number, note: string | null = null, deleted = false) {
  return {
    id: ids(200)[n],
    title: `Item ${n}`,
    done_at: null,
    deleted_at: deleted ? '2026-11-20T09:00:00Z' : null,
    created_at: `2026-09-01T11:00:00.${String(n).padStart(6, '0')}+00:00`,
    note,
  };
}

function membership(id: string, name: string) {
  return { role: 'writer', created_at: 'x', lists: { id, name, deleted_at: null } };
}

/** Items 0…n-1 put in the map as a read of `LIST` would, ⟦I1⟧…. */
function known(count: number): string[] {
  return Array.from({ length: count }, (_, n) => handles.item(ids(200)[n], `Item ${n}`, LIST));
}

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  return runTool(resolution, { db: DB, newId: () => 'x', userId: 'u1', email: null, turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] });
}

/** The card a call would wait for, or null. */
function cardOf(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) throw new Error(`not resolved: ${JSON.stringify(resolution.content)}`);
  return cardFor(resolution, handles);
}

/** The model's part carries no id and none of these texts (D6). */
function blind(content: unknown, ...texts: string[]) {
  const text = JSON.stringify(content);
  expect(text).not.toMatch(UUID);
  for (const each of texts) expect(text).not.toContain(each);
}

const refusedInput = expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) });

describe('read_notes', () => {
  it('gives a note a handle, null for no note, and keeps the text out of the result', async () => {
    const [milk, eggs] = known(2);
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0, DELI), itemRow(1)]) as never);
    const { result, wrote } = await call('read_notes', { itemIds: [milk, eggs] });
    expect(db.itemsByIds).toHaveBeenCalledWith(DB, ids(2));
    expect(result.content).toEqual({
      items: [
        { name: milk, id: milk, note: '⟦M1⟧' },
        { name: eggs, id: eggs, note: null },
      ],
      missing: [],
    });
    expect(wrote).toBe(false);
    blind(result.content, DELI, 'Item 0');
    expect(handles.textOf('⟦M1⟧')).toBe(DELI);
  });

  it('gives an item the user can no longer see as missing, and a binned item its note', async () => {
    const [milk, eggs] = known(2);
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(1, 'Brown ones', true)]) as never);
    const { result } = await call('read_notes', { itemIds: [milk, eggs] });
    expect(result.content).toEqual({ items: [{ name: eggs, id: eggs, note: '⟦M1⟧' }], missing: [milk] });
  });

  it('keeps the note’s handle on a re-read of the same text, and the item takes its fresh title', async () => {
    const [milk] = known(1);
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0, DELI)]) as never);
    await call('read_notes', { itemIds: [milk] });
    jest.mocked(db.itemsByIds).mockReturnValue(ok([{ ...itemRow(0, DELI), title: 'Oat milk' }]) as never);
    expect((await call('read_notes', { itemIds: [milk, milk] })).result.content).toEqual({
      items: [{ name: milk, id: milk, note: '⟦M1⟧' }],
      missing: [],
    });
    expect(db.itemsByIds).toHaveBeenLastCalledWith(DB, [ids(1)[0]]);
    expect(handles.textOf(milk)).toBe('Oat milk');
    expect(handles.itemOf(ids(1)[0])?.list).toEqual({ id: LIST, name: 'Groceries' });
  });

  // Task 52: in task 49 step 4's paid run the model read a note back after saving it, got the handle
  // it had before, and told the user the note came back unchanged.
  it('gives a changed note a new handle, the old one keeping its text, and drops nothing once the note has gone', async () => {
    const [milk] = known(1);
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0, DELI)]) as never);
    await call('read_notes', { itemIds: [milk] });
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0, 'Oat milk now')]) as never);
    expect((await call('read_notes', { itemIds: [milk] })).result.content).toEqual({
      items: [{ name: milk, id: milk, note: '⟦M2⟧' }],
      missing: [],
    });
    expect(handles.textOf('⟦M1⟧')).toBe(DELI);
    expect(handles.textOf('⟦M2⟧')).toBe('Oat milk now');

    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0)]) as never);
    expect((await call('read_notes', { itemIds: [milk] })).result.content).toEqual({
      items: [{ name: milk, id: milk, note: null }],
      missing: [],
    });
    expect(handles.textOf('⟦M2⟧')).toBe('Oat milk now');
  });

  it('says in its description that a note’s handle always shows the same text', () => {
    expect(readNotes.spec.description).toContain(
      "A note's handle always shows the same text: a note that changed comes back under a new handle, and its old handle still shows the text it had. `missing`"
    );
  });

  it('marks the note when the item it was asked for is marked', async () => {
    const [milk] = known(1);
    handles.mark(milk);
    jest.mocked(db.itemsByIds).mockReturnValue(ok([itemRow(0, DELI)]) as never);
    await call('read_notes', { itemIds: [milk] });
    expect(handles.entry('⟦M1⟧')?.marked).toBe(true);
  });

  it('refuses no items or more than 40, before any read', async () => {
    const items = known(41);
    for (const itemIds of [[], items]) expect((await call('read_notes', { itemIds })).result).toEqual(refusedInput);
    expect((await call('read_notes', { itemIds: items.slice(0, 40) })).result.isError).toBe(false);
    expect(db.itemsByIds).toHaveBeenCalledTimes(1);
  });

  it('gives a failed read as read_failed', async () => {
    const [milk] = known(1);
    jest.mocked(db.itemsByIds).mockReturnValue(failure(500, 'XX000', 'down') as never);
    expect((await call('read_notes', { itemIds: [milk] })).result.content).toEqual(expect.objectContaining({ error: 'read_failed' }));
  });
});

describe('find_items_by_note', () => {
  /** A row as `find_items_by_note` returns it: no note, the item's list. */
  const found = (n: number, list = LIST) => {
    const { note: _, ...row } = itemRow(n);
    return { ...row, list_id: list };
  };

  it('searches one list by its real id, and names each item’s list from one read rooted at list_members', async () => {
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([found(0), found(1)]) as never);
    jest.mocked(db.listsByIds).mockReturnValue(ok([membership(LIST, 'Groceries')]) as never);
    const { result, wrote } = await call('find_items_by_note', { listId: '⟦L1⟧', query: 'deli', after: null });
    expect(db.findItemsByNote).toHaveBeenCalledWith(DB, 'deli', LIST, null);
    expect(db.listsByIds).toHaveBeenCalledWith(DB, [LIST]);
    expect(result.content).toEqual({
      items: [
        { name: '⟦I1⟧', id: '⟦I1⟧', list: { name: '⟦L1⟧', id: '⟦L1⟧' }, done: false, createdAt: found(0).created_at },
        { name: '⟦I2⟧', id: '⟦I2⟧', list: { name: '⟦L1⟧', id: '⟦L1⟧' }, done: false, createdAt: found(1).created_at },
      ],
      next: null,
    });
    expect(wrote).toBe(false);
    blind(result.content, 'Item 0', 'Groceries', 'deli');
    expect(handles.itemOf(ids(1)[0])).toEqual({ id: ids(1)[0], name: 'Item 0', list: { id: LIST, name: 'Groceries' } });
  });

  // Task 56 step 2: the items take the mark from their list, and lose it with the list's.
  it('puts no mark of its own on an item of a marked list', async () => {
    handles.mark('⟦L1⟧');
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([found(0)]) as never);
    jest.mocked(db.listsByIds).mockReturnValue(ok([membership(LIST, 'Groceries')]) as never);
    await call('find_items_by_note', { listId: '⟦L1⟧', query: 'deli', after: null });
    expect(handles.entry('⟦I1⟧')?.marked).toBeUndefined();
    expect(handles.isMarked('⟦I1⟧')).toBe(true);
  });

  it('searches every list with a null list, and leaves out an item whose list did not come back', async () => {
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([found(0, OTHER), found(1, LIST), found(2, OTHER)]) as never);
    jest.mocked(db.listsByIds).mockReturnValue(ok([membership(OTHER, 'Party')]) as never);
    const { result } = await call('find_items_by_note', { listId: null, query: 'deli', after: null });
    expect(db.findItemsByNote).toHaveBeenCalledWith(DB, 'deli', null, null);
    expect(db.listsByIds).toHaveBeenCalledWith(DB, [OTHER, LIST]);
    const items = (result.content as { items: { list: { name: string } }[] }).items;
    expect(items.map(({ list }) => list.name)).toEqual(['⟦L2⟧', '⟦L2⟧']);
  });

  it('reads no list when nothing matched', async () => {
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([]) as never);
    expect((await call('find_items_by_note', { listId: null, query: 'deli', after: null })).result.content).toEqual({ items: [], next: null });
    expect(db.listsByIds).not.toHaveBeenCalled();
  });

  it('sends the query as typed once its handles are swapped: untrimmed, never escaped', async () => {
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([]) as never);
    known(1);
    await call('find_items_by_note', { listId: null, query: ' 50%_off\\ ', after: null });
    expect(db.findItemsByNote).toHaveBeenLastCalledWith(DB, ' 50%_off\\ ', null, null);
    await call('find_items_by_note', { listId: null, query: 'like ⟦I1⟧', after: null });
    expect(db.findItemsByNote).toHaveBeenLastCalledWith(DB, 'like Item 0', null, null);
  });

  it('refuses a query under 3 or over 100 characters after the swap, unsent', async () => {
    handles.item(ids(1)[0], 'ab', LIST);
    for (const query of ['de', 'x'.repeat(101), '⟦I1⟧', 'é'.repeat(101)]) {
      expect((await call('find_items_by_note', { listId: null, query, after: null })).result).toEqual(refusedInput);
    }
    expect(db.findItemsByNote).not.toHaveBeenCalled();
    jest.mocked(db.findItemsByNote).mockReturnValue(ok([]) as never);
    for (const query of ['dél', '🥛'.repeat(100)]) await call('find_items_by_note', { listId: null, query, after: null });
    expect(db.findItemsByNote).toHaveBeenCalledTimes(2);
  });

  it('pages by its own next handle, passing the cursor as the keyset of the last row read', async () => {
    const page = Array.from({ length: PAGE }, (_, n) => found(n));
    jest.mocked(db.findItemsByNote).mockReturnValue(ok(page) as never);
    jest.mocked(db.listsByIds).mockReturnValue(ok([membership(LIST, 'Groceries')]) as never);
    const first = await call('find_items_by_note', { listId: '⟦L1⟧', query: 'deli', after: null });
    const next = (first.result.content as { next: string }).next;
    expect(next).toBe('⟦N1⟧');
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'notes', at: page[PAGE - 1].created_at, id: page[PAGE - 1].id });

    jest.mocked(db.findItemsByNote).mockReturnValue(ok([found(150)]) as never);
    const second = await call('find_items_by_note', { listId: '⟦L1⟧', query: 'deli', after: next });
    expect(db.findItemsByNote).toHaveBeenLastCalledWith(DB, 'deli', LIST, { at: page[PAGE - 1].created_at, id: page[PAGE - 1].id });
    expect((second.result.content as { next: unknown }).next).toBeNull();
  });

  it('refuses a next handle from another read, unsent', async () => {
    const live = handles.page('live', { at: '2026-09-01T11:00:00Z', id: ids(1)[0] });
    expect((await call('find_items_by_note', { listId: null, query: 'deli', after: live })).result).toEqual(refusedInput);
    expect(db.findItemsByNote).not.toHaveBeenCalled();
  });
});

describe('set_item_note', () => {
  it('writes each note, trimmed, and gives the note a handle showing it as it is now', async () => {
    const [milk, eggs] = known(2);
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    const { result, wrote } = await call('set_item_note', {
      notes: [
        { itemId: milk, note: `  ${DELI}  ` },
        { itemId: eggs, note: 'Brown ones' },
      ],
    });
    expect(jest.mocked(db.setItemNote).mock.calls).toEqual([
      [DB, ids(2)[0], DELI],
      [DB, ids(2)[1], 'Brown ones'],
    ]);
    expect(result.content).toEqual([
      { itemId: milk, itemName: milk, note: '⟦M1⟧', formerNote: null, status: 'applied', code: null, message: null },
      { itemId: eggs, itemName: eggs, note: '⟦M2⟧', formerNote: null, status: 'applied', code: null, message: null },
    ]);
    expect(wrote).toBe(true);
    blind(result.content, DELI);
    expect(handles.textOf('⟦M1⟧')).toBe(DELI);
  });

  it('sends a blank note and null as null; the removed note comes back as formerNote, its handle kept', async () => {
    const [milk, eggs] = known(2);
    handles.note(ids(2)[0], DELI);
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    const { result } = await call('set_item_note', { notes: [{ itemId: milk, note: '   ' }, { itemId: eggs, note: null }] });
    expect(jest.mocked(db.setItemNote).mock.calls).toEqual([
      [DB, ids(2)[0], null],
      [DB, ids(2)[1], null],
    ]);
    expect((result.content as { note: unknown; formerNote: unknown }[]).map(({ note, formerNote }) => [note, formerNote])).toEqual([
      [null, '⟦M1⟧'],
      [null, null],
    ]);
    expect(handles.textOf('⟦M1⟧')).toBe(DELI);
  });

  // Task 52: a changed note gets a new handle; the one it had comes back as formerNote, as a rename's
  // former name does.
  it('gives a changed note a new handle and the note it was as formerNote; the same text gives no formerNote', async () => {
    const [milk] = known(1);
    handles.note(ids(1)[0], DELI);
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    const changed = (await call('set_item_note', { notes: [{ itemId: milk, note: 'Oat milk now' }] })).result.content;
    expect(changed).toEqual([{ itemId: milk, itemName: milk, note: '⟦M2⟧', formerNote: '⟦M1⟧', status: 'applied', code: null, message: null }]);
    expect(handles.textOf('⟦M1⟧')).toBe(DELI);
    expect(handles.textOf('⟦M2⟧')).toBe('Oat milk now');
    expect(handles.newestNote(ids(1)[0])).toBe('⟦M2⟧');

    const same = (await call('set_item_note', { notes: [{ itemId: milk, note: ' Oat milk now ' }] })).result.content;
    expect(same).toEqual([{ itemId: milk, itemName: milk, note: '⟦M2⟧', formerNote: null, status: 'applied', code: null, message: null }]);
  });

  it('marks the note it was and the new note when the call holds a marked handle', async () => {
    const [milk] = known(1);
    handles.note(ids(1)[0], DELI);
    handles.mark(milk);
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    await call('set_item_note', { notes: [{ itemId: milk, note: 'Oat milk now' }] });
    expect(handles.isMarked('⟦M1⟧')).toBe(true);
    expect(handles.isMarked('⟦M2⟧')).toBe(true);
  });

  // Task 52 step 2: 3 of 40 translate replies showed formerNote as if the item still kept it. Step 3:
  // the step-2 wording had replies show it twice as often, so it is shown only when the user asks.
  it('says in its description what formerNote holds, and to show it only when the user asks', () => {
    expect(setItemNoteTool.spec.description).toContain('[{ itemId, itemName, note, formerNote, status, code, message }]');
    expect(setItemNoteTool.spec.description).toMatch(
      /the note was removed\. `formerNote` holds the handle of the note as it was before, or null when the note didn't change or the conversation never read it\. An item has one note, so the note `formerNote` shows is no longer kept: write `formerNote` in a reply only when the user asks what the note said before, and present it as the old note\.$/
    );
  });

  it('copies a note through its handle, the swap done before the write', async () => {
    const [milk, eggs] = known(2);
    const note = handles.note(ids(2)[0], DELI) as string;
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    await call('set_item_note', { notes: [{ itemId: eggs, note }] });
    expect(db.setItemNote).toHaveBeenCalledWith(DB, ids(2)[1], DELI);
    expect(milk).toBe('⟦I1⟧');
  });

  it('reports an item in the bin, a refusal and a write that went on after them; wrote only for an applied one', async () => {
    const [milk, eggs, bread] = known(3);
    jest
      .mocked(db.setItemNote)
      .mockReturnValueOnce(ok('target_deleted') as never)
      .mockReturnValueOnce(failure(403, '42501', 'not allowed to change this item') as never)
      .mockReturnValueOnce(ok('applied') as never);
    const { result, wrote } = await call('set_item_note', {
      notes: [milk, eggs, bread].map((itemId) => ({ itemId, note: 'x' })),
    });
    expect(result.content).toEqual([
      { itemId: milk, itemName: milk, note: null, formerNote: null, status: 'in_bin', code: null, message: null },
      { itemId: eggs, itemName: eggs, note: null, formerNote: null, status: 'refused', code: '42501', message: 'not allowed to change this item' },
      { itemId: bread, itemName: bread, note: '⟦M1⟧', formerNote: null, status: 'applied', code: null, message: null },
    ]);
    expect(wrote).toBe(true);
  });

  it('ends the turn on a revoked session', async () => {
    const [milk] = known(1);
    jest.mocked(db.setItemNote).mockReturnValue(failure(401, '42501', 'this device has been signed out') as never);
    await expect(call('set_item_note', { notes: [{ itemId: milk, note: 'x' }] })).rejects.toBeInstanceOf(SessionRevoked);
  });

  it(`refuses no notes, more than 50, or a note over ${MAX_NOTE} characters once its handles are text, before any write`, async () => {
    const [milk] = known(1);
    const long = handles.note(ids(1)[0], 'n'.repeat(MAX_NOTE)) as string;
    for (const notes of [
      [],
      Array.from({ length: 51 }, () => ({ itemId: milk, note: 'x' })),
      [{ itemId: milk, note: `${long}!` }],
      [{ itemId: milk, note: 'é'.repeat(MAX_NOTE + 1) }],
    ]) {
      expect((await call('set_item_note', { notes })).result).toEqual(refusedInput);
    }
    expect(db.setItemNote).not.toHaveBeenCalled();
    jest.mocked(db.setItemNote).mockReturnValue(ok('applied') as never);
    await call('set_item_note', { notes: [{ itemId: milk, note: ` ${'🥛'.repeat(MAX_NOTE)} ` }] });
    expect(db.setItemNote).toHaveBeenCalledTimes(1);
  });

  describe('its card', () => {
    it('runs at once with plain words, an unmarked note copied, or an unmarked item’s note cleared', () => {
      const [milk] = known(1);
      const note = handles.note(ids(1)[0], DELI) as string;
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note: 'Brown ones' }] })).toBeNull();
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note }] })).toBeNull();
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note: null }] })).toBeNull();
    });

    it('waits when a note holds a marked handle, showing each item with its list and the note as it will be written', () => {
      const [milk, eggs] = known(2);
      const kept = handles.remember({ question: 'q', text: 'a', rows: [milk], texts: [{ row: milk, text: 'Fixed note' }] });
      const text = kept.texts[0].text;
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note: `${text} ` }, { itemId: eggs, note: '' }] })).toEqual({
        card: expect.objectContaining({
          kind: 'set_note',
          items: [
            { id: ids(2)[0], name: 'Item 0', list: { id: LIST, name: 'Groceries' } },
            { id: ids(2)[1], name: 'Item 1', list: { id: LIST, name: 'Groceries' } },
          ],
          texts: ['Fixed note', ''],
          list: null,
        }),
      });
    });

    it('waits when an item is marked, whether its note is set or cleared, though the text holds nothing marked', () => {
      const [milk, eggs] = known(2);
      handles.mark(milk);
      expect(cardOf('set_item_note', { notes: [{ itemId: eggs, note: 'x' }, { itemId: milk, note: null }] })).toEqual({
        card: expect.objectContaining({ kind: 'set_note', texts: ['x', ''] }),
      });
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note: 'x' }] })).toEqual({
        card: expect.objectContaining({ kind: 'set_note', texts: ['x'] }),
      });
    });

    it('asks for the read that names an item the map can’t put on a card', () => {
      const milk = handles.item(ids(1)[0], 'Item 0');
      handles.mark(milk);
      expect(cardOf('set_item_note', { notes: [{ itemId: milk, note: null }] })).toEqual({ lookUp: 'list_items' });
    });
  });
});
