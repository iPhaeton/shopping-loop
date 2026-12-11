import { MAX_NOTE } from '../tool/constants.ts';
import {
  HANDLE,
  MAP_WRAPPER_BYTES,
  MAX_ANSWER_CHARS,
  MAX_ANSWERS,
  MAX_ENTRIES,
  MAX_HANDLE_BYTES,
  MAX_QUESTION_CHARS,
  MAX_ROW_TEXT,
} from './constants.ts';
import { HandleMap } from './HandleMap.ts';
import { parseMemory, swapReply, swapText } from './index.ts';
import { MarkingStore } from './MarkingStore.ts';
import { ReplySwap } from './ReplySwap.ts';
import type { Handles } from './types.ts';

/** The map alone, as `parseMemory` checks it with no answers. */
const parseHandles = (value: unknown) => parseMemory(value, [])?.handles ?? null;

const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** A map holding lists 1…n, named `List <n>`. */
function lists(count: number, name = (n: number) => `List ${n}`): HandleMap {
  const map = new HandleMap();
  for (let n = 1; n <= count; n++) map.handle('list', id(n), name(n));
  return map;
}

describe('the written form', () => {
  it('is ⟦, a kind letter, a number from 1 with no leading zero, ⟧', () => {
    const found = (text: string) => [...text.matchAll(HANDLE)].map(([handle]) => handle);
    expect(found('⟦L3⟧ ⟦I12⟧ ⟦P1⟧ ⟦V2⟧ ⟦E1⟧ ⟦N7⟧ ⟦A1⟧ ⟦T4⟧ ⟦F2⟧ ⟦M5⟧')).toEqual([
      '⟦L3⟧',
      '⟦I12⟧',
      '⟦P1⟧',
      '⟦V2⟧',
      '⟦E1⟧',
      '⟦N7⟧',
      '⟦A1⟧',
      '⟦T4⟧',
      '⟦F2⟧',
      '⟦M5⟧',
    ]);
    expect(found('⟦L0⟧ ⟦L01⟧ ⟦X1⟧ [L1] ⟦l1⟧ ⟦L⟧ ⟦Z1⟧')).toEqual([]);
  });

  it('counts per kind, from 1', () => {
    const map = new HandleMap();
    expect(map.handle('list', id(1), 'Groceries')).toBe('⟦L1⟧');
    expect(map.item(id(2), 'milk')).toBe('⟦I1⟧');
    expect(map.handle('list', id(3), 'Party')).toBe('⟦L2⟧');
    expect(map.handle('person', id(4), 'Bob')).toBe('⟦P1⟧');
    expect(map.handle('email', id(4), 'bob@example.com')).toBe('⟦E1⟧');
    expect(map.page('live', { at: '2026-11-09T10:00:00Z', id: id(2) })).toBe('⟦N1⟧');
  });

  it('never reuses a number, even after its handle dropped', () => {
    const map = lists(MAX_ENTRIES);
    map.handle('list', id(99_999), 'New');
    map.trim();
    expect(map.entry('⟦L1⟧')).toBeUndefined();
    // The row the dropped handle named comes back under a new one, never the old.
    expect(map.handle('list', id(1), 'List 1')).toBe(`⟦L${MAX_ENTRIES + 2}⟧`);
    expect(new HandleMap(map.toJSON()).handle('list', id(77_777), 'Later')).toBe(`⟦L${MAX_ENTRIES + 3}⟧`);
  });
});

describe('the map', () => {
  it('gives a row read again its own handle, takes the fresh name, and moves it to the end', () => {
    const map = lists(3);
    expect(map.handle('list', id(1), 'Renamed')).toBe('⟦L1⟧');
    expect(Object.keys(map.toJSON().entries)).toEqual(['⟦L2⟧', '⟦L3⟧', '⟦L1⟧']);
    expect(map.entry('⟦L1⟧')).toEqual({ kind: 'list', id: id(1), name: 'Renamed' });
  });

  it('keeps an invitation newer than its list and person, and names both from the map', () => {
    const map = new HandleMap();
    const list = map.handle('list', id(1), 'Garden');
    const person = map.handle('person', id(2), 'Bob');
    map.item(id(3), 'seeds');
    expect(map.invitation(id(4), list, person)).toBe('⟦V1⟧');
    expect(Object.keys(map.toJSON().entries)).toEqual(['⟦I1⟧', '⟦L1⟧', '⟦P1⟧', '⟦V1⟧']);
    expect(map.invitationOf(id(4))).toEqual({ list: { id: id(1), name: 'Garden' }, person: { id: id(2), name: 'Bob' } });
    expect(map.named('person', id(2))).toEqual({ id: id(2), name: 'Bob' });
    expect(map.named('person', id(9))).toBeNull();
  });

  it('gives the same page read again its handle', () => {
    const map = new HandleMap();
    const keyset = { at: '2026-11-09T10:00:00Z', id: id(5) };
    expect(map.page('live', keyset)).toBe('⟦N1⟧');
    expect(map.page('live', keyset)).toBe('⟦N1⟧');
    expect(map.page('bin', keyset)).toBe('⟦N2⟧');
    expect(map.entry('⟦N2⟧')).toEqual({ kind: 'page', stream: 'bin', at: keyset.at, id: id(5) });
  });

  // Task 56 step 1: two searches may end on the same row, in different halves.
  it("keeps the half of a search a page ends in, and gives each half's page its own handle", () => {
    const map = new HandleMap();
    const keyset = { at: '2026-11-09T10:00:00Z', id: id(5) };
    expect(map.page('live', keyset)).toBe('⟦N1⟧');
    expect(map.page('live', keyset, 'exact')).toBe('⟦N2⟧');
    expect(map.page('live', keyset, 'loose')).toBe('⟦N3⟧');
    expect(map.page('live', keyset, 'loose')).toBe('⟦N3⟧');
    expect(map.entry('⟦N1⟧')).not.toHaveProperty('part');
    expect(map.entry('⟦N3⟧')).toEqual({ kind: 'page', stream: 'live', at: keyset.at, id: id(5), part: 'loose' });
    // It travels with the conversation, and keeps its handle after the trip.
    const back = HandleMap.parse(JSON.parse(JSON.stringify(map.toJSON())))!;
    expect(back.toJSON()).toEqual(map.toJSON());
    expect(back.page('live', keyset, 'exact')).toBe('⟦N2⟧');
  });

  it(`keeps ${MAX_ENTRIES} entries, the oldest dropping first`, () => {
    const map = lists(MAX_ENTRIES + 5);
    map.trim();
    expect(map.size).toBe(MAX_ENTRIES);
    expect(map.entry('⟦L5⟧')).toBeUndefined();
    expect(map.entry('⟦L6⟧')).toBeDefined();
    expect(map.handleOf('list', id(1))).toBeNull();
  });

  it(`keeps ${MAX_HANDLE_BYTES} bytes of JSON, whichever cap comes first`, () => {
    // 100 Cyrillic letters are 200 bytes: the byte cap binds long before 2,000 entries.
    const map = lists(1500, (n) => `${'щ'.repeat(96)}${String(n).padStart(4, '0')}`);
    map.trim();
    expect(map.bytes).toBeLessThanOrEqual(MAX_HANDLE_BYTES);
    expect(map.size).toBeLessThan(1500);
    // The whole map as it travels, `next` and all (measured over by 37 bytes before the wrapper counted).
    expect(new TextEncoder().encode(JSON.stringify(map.toJSON())).byteLength).toBeLessThanOrEqual(MAX_HANDLE_BYTES);
    expect(map.entry('⟦L1500⟧')).toBeDefined();
    expect(map.entry('⟦L1⟧')).toBeUndefined();
  });

  it('drops an invitation with its list or its person', () => {
    const map = new HandleMap();
    const list = map.handle('list', id(1), 'Garden');
    const person = map.handle('person', id(2), 'Bob');
    map.invitation(id(3), list, person);
    for (let n = 10; n < 10 + MAX_ENTRIES - 2; n++) map.item(id(n), `item ${n}`);
    map.handle('person', id(2), 'Bob');
    map.trim();
    expect(map.entry('⟦L1⟧')).toBeUndefined();
    expect(map.entry('⟦P1⟧')).toBeDefined();
    expect(map.entry('⟦V1⟧')).toBeUndefined();
    expect(map.invitationOf(id(3))).toBeNull();
  });

  it('keeps its age order through JSON', () => {
    const map = lists(12);
    map.handle('list', id(2), 'List 2');
    const back = new HandleMap(JSON.parse(JSON.stringify(map.toJSON())) as Handles);
    expect(Object.keys(back.toJSON().entries)).toEqual(Object.keys(map.toJSON().entries));
  });
});

// Step 7c (request 6): an item's entry keeps its list, so a card can name it.
describe('items and their lists', () => {
  it('keeps the list an item was read on, through a rename and a re-read that do not name it', () => {
    const map = new HandleMap();
    const milk = map.item(id(2), 'milk', id(1));
    expect(map.item(id(2), 'Oat milk')).toBe(milk);
    expect(map.entry(milk)).toEqual({ kind: 'item', id: id(2), name: 'Oat milk', list: id(1) });
  });

  it('names an item and its list from the map, or says which is missing', () => {
    const map = new HandleMap();
    map.handle('list', id(1), 'Groceries');
    map.item(id(2), 'milk', id(1));
    map.item(id(3), 'bread');
    map.item(id(4), 'cake', id(9));
    expect(map.itemOf(id(2))).toEqual({ id: id(2), name: 'milk', list: { id: id(1), name: 'Groceries' } });
    // An entry with no list (from before step 7c), and an item the map doesn't hold.
    expect(map.itemOf(id(3))).toBeNull();
    expect(map.itemOf(id(5))).toBeNull();
    // A list whose own entry has gone.
    expect(map.itemOf(id(4))).toEqual({ id: id(4), name: 'cake', list: null });
  });

  it('keeps an item’s mark, and a marking view marks the item it gives', () => {
    const map = new HandleMap();
    const milk = map.item(id(2), 'milk', id(1));
    map.mark(milk);
    map.item(id(2), 'milk 2%', id(1));
    expect(map.isMarked(milk)).toBe(true);
    const bread = new MarkingStore(map).item(id(3), 'bread', id(1));
    expect(map.entry(bread)).toEqual({ kind: 'item', id: id(3), name: 'bread', list: id(1), marked: true });
  });
});

// Step 7c: a choose card's question, swapped as a reply is.
describe('swapReply', () => {
  it('swaps names, answers and row texts in, and leaves an invitation, a next and an unknown handle as written', () => {
    const map = new HandleMap();
    const list = map.handle('list', id(1), 'Lidl');
    const person = map.handle('person', id(2), 'Bob');
    map.invitation(id(3), list, person);
    map.remember({ question: 'q', text: 'the weekly one', rows: [list], texts: [] });
    expect(swapReply('⟦L1⟧ for ⟦P1⟧: ⟦A1⟧? ⟦V1⟧ ⟦N1⟧ ⟦L9⟧', map)).toBe('Lidl for Bob: the weekly one? ⟦V1⟧ ⟦N1⟧ ⟦L9⟧');
  });
});

describe('parseHandles', () => {
  const good = (): Handles => {
    const map = new HandleMap();
    const list = map.handle('list', id(1), 'Garden');
    const person = map.handle('person', id(2), 'Bob');
    map.invitation(id(3), list, person);
    map.handle('email', id(4), 'anna@example.com');
    map.page('notifications', { at: '2026-11-09T10:00:00.123456+00:00', id: id(5) });
    return map.toJSON();
  };
  const forged = (change: (handles: Handles) => void) => {
    const handles = JSON.parse(JSON.stringify(good())) as Handles;
    change(handles);
    return parseHandles(handles);
  };

  it('takes a map the server made', () => {
    expect(parseHandles(good())).toEqual(good());
    expect(parseHandles({ entries: {}, next: {} })).toEqual({ entries: {}, next: {} });
  });

  // Step 7c: an item keeps its list's id; an item from before step 7c has none, and still parses, so
  // its conversation is refused as outdated rather than as malformed.
  it('takes an item with its list, or with none', () => {
    const map = new HandleMap();
    map.item(id(6), 'milk', id(1));
    map.item(id(7), 'bread');
    expect(parseHandles(map.toJSON())).toEqual({
      entries: {
        '⟦I1⟧': { kind: 'item', id: id(6), name: 'milk', list: id(1) },
        '⟦I2⟧': { kind: 'item', id: id(7), name: 'bread' },
      },
      next: { I: 3 },
    });
  });

  it.each([
    ['a key out of the form', (h: Handles) => (h.entries['L1'] = { kind: 'list', id: id(9), name: 'x' })],
    ['a key with a leading zero', (h: Handles) => (h.entries['⟦L01⟧'] = { kind: 'list', id: id(9), name: 'x' })],
    ['a kind its letter does not say', (h: Handles) => (h.entries['⟦L1⟧'] = { kind: 'item', id: id(1), name: 'x' })],
    ['an id that is no UUID', (h: Handles) => (h.entries['⟦L1⟧'] = { kind: 'list', id: 'x', name: 'Garden' })],
    ['a name that is no string', (h: Handles) => ((h.entries['⟦L1⟧'] as { name: unknown }).name = 3)],
    ['an id under two handles', (h: Handles) => {
      h.entries['⟦L2⟧'] = { kind: 'list', id: id(1), name: 'Again' };
      h.next.L = 3;
    }],
    ['a number not below next', (h: Handles) => (h.next.L = 1)],
    ['a letter next does not know', (h: Handles) => ((h.next as Record<string, number>).X = 1)],
    ['an invitation whose list is missing', (h: Handles) => delete h.entries['⟦L1⟧']],
    ['an invitation whose person is a list', (h: Handles) => ((h.entries['⟦V1⟧'] as { person: string }).person = '⟦L1⟧')],
    ['a page of no known stream', (h: Handles) => ((h.entries['⟦N1⟧'] as { stream: string }).stream = 'items')],
    ['an item whose list is no UUID', (h: Handles) => {
      h.entries['⟦I1⟧'] = { kind: 'item', id: id(9), name: 'milk', list: 'Garden' };
      h.next.I = 2;
    }],
    ['a page of no known half of a search', (h: Handles) => ((h.entries['⟦N1⟧'] as { part?: string }).part = 'all')],
    // A page's keyset ends up inside a PostgREST `or()` string.
    ['a page whose at would close the quoted value', (h: Handles) => ((h.entries['⟦N1⟧'] as { at: string }).at = '2026-11-09T10:00:00Z",id.gt."0')],
    ['a page whose id would add a filter', (h: Handles) => ((h.entries['⟦N1⟧'] as { id: string }).id = `${id(5)}"),or(id.gt.0`)],
  ])('refuses %s', (_, change) => {
    expect(forged(change)).toBeNull();
  });

  it('refuses a map over either cap', () => {
    const many = lists(MAX_ENTRIES + 1).toJSON();
    expect(parseHandles(many)).toBeNull();
    const heavy = lists(1200, (n) => `${'щ'.repeat(96)}${String(n).padStart(4, '0')}`).toJSON();
    expect(parseHandles(heavy)).toBeNull();
    expect(parseHandles(lists(MAX_ENTRIES).toJSON())).not.toBeNull();
  });

  it('refuses what is not a map', () => {
    for (const value of [null, [], 'x', { entries: {} }, { next: {} }, { entries: [], next: {} }]) {
      expect(parseHandles(value)).toBeNull();
    }
  });
});

describe('swapText', () => {
  const map = () => {
    const handles = new HandleMap();
    handles.item(id(1), 'mleko 2%');
    handles.handle('list', id(2), 'Groceries');
    handles.item(id(3), 'buy ⟦I1⟧ now');
    handles.invitation(id(4), '⟦L1⟧', handles.handle('person', id(5), 'Bob'));
    handles.page('live', { at: '2026-11-09T10:00:00Z', id: id(1) });
    return handles;
  };

  it('swaps list, item, person and email handles for their names', () => {
    expect(swapText('⟦I1⟧ from ⟦L1⟧ for ⟦P1⟧', map())).toEqual({ text: 'mleko 2% from Groceries for Bob' });
    expect(swapText('plain words', map())).toEqual({ text: 'plain words' });
  });

  it('swaps in one pass: a name holding handle-shaped text stays literal', () => {
    expect(swapText('⟦I2⟧', map())).toEqual({ text: 'buy ⟦I1⟧ now' });
  });

  it('refuses an invitation or a page handle as invalid_input, whether or not the map holds it', () => {
    expect(swapText('see ⟦V1⟧', map())).toEqual({ code: 'invalid_input', handle: '⟦V1⟧', letter: 'V' });
    expect(swapText('⟦N9⟧', map())).toEqual({ code: 'invalid_input', handle: '⟦N9⟧', letter: 'N' });
  });

  it('refuses a handle the map does not hold as look_up_first', () => {
    expect(swapText('⟦I1⟧ and ⟦I7⟧', map())).toEqual({ code: 'look_up_first', handle: '⟦I7⟧', letter: 'I' });
  });
});

describe('ReplySwap', () => {
  const map = () => {
    const handles = new HandleMap();
    handles.handle('list', id(1), 'Groceries');
    handles.handle('list', id(2), 'Party');
    handles.item(id(3), 'say ⟦L2⟧');
    return handles;
  };
  const stream = (pieces: string[]) => {
    const swap = new ReplySwap(map());
    const out = pieces.map((piece) => swap.push(piece));
    out.push(swap.flush());
    return { out, kept: swap.kept };
  };

  it('swaps a whole handle in a piece', () => {
    expect(stream(['On ⟦L1⟧ and ⟦L2⟧.']).out.join('')).toBe('On Groceries and Party.');
  });

  it('holds a handle split across two pieces until it is whole', () => {
    const { out } = stream(['On ⟦L', '1⟧ there is']);
    expect(out).toEqual(['On ', 'Groceries there is', '']);
  });

  it('holds a handle split across three pieces', () => {
    const { out } = stream(['⟦', 'L', '2⟧!']);
    expect(out).toEqual(['', '', 'Party!', '']);
  });

  it('gives up a partial handle at the end of the call', () => {
    expect(stream(['ends with ⟦L1']).out).toEqual(['ends with ', '⟦L1']);
    expect(stream(['ends with ⟦']).out).toEqual(['ends with ', '⟦']);
  });

  it('lets go of a bracket that turns out to be no handle', () => {
    expect(stream(['a ⟦', 'x⟧ b']).out).toEqual(['a ', '⟦x⟧ b', '']);
  });

  it('swaps in one pass, and leaves invitation, page and unknown handles as written, counting them', () => {
    const { out, kept } = stream(['⟦I1⟧ ⟦V1⟧ ⟦N2⟧ ⟦L9⟧']);
    expect(out.join('')).toBe('say ⟦L2⟧ ⟦V1⟧ ⟦N2⟧ ⟦L9⟧');
    expect(kept).toBe(3);
  });
});

// Step 7b: answers, row texts and marks (design points 3, 4 and 6).
describe('marks', () => {
  it('keeps a mark when the row is read again, and the row takes the fresh name', () => {
    const map = lists(2);
    map.mark('⟦L1⟧');
    expect(map.handle('list', id(1), 'Renamed')).toBe('⟦L1⟧');
    expect(map.entry('⟦L1⟧')).toEqual({ kind: 'list', id: id(1), name: 'Renamed', marked: true });
    expect(map.marked('list', id(1))).toBe(true);
    expect(map.marked('list', id(2))).toBe(false);
  });

  it('changes no entry’s age, and counts its bytes', () => {
    const map = lists(2);
    const before = map.bytes;
    map.mark('⟦L1⟧');
    expect(Object.keys(map.toJSON().entries)).toEqual(['⟦L1⟧', '⟦L2⟧']);
    expect(map.bytes).toBe(before + ',"marked":true'.length);
  });

  it('clears on a confirmed card the list, item, person, invitation and email handles in the arguments, ids and text alike', () => {
    const map = new HandleMap();
    const list = map.handle('list', id(1), 'Groceries');
    const item = map.item(id(2), 'milk');
    const person = map.handle('person', id(3), 'Bob');
    const invitation = map.invitation(id(4), list, person);
    const other = map.item(id(5), 'bread');
    const { answer, texts } = map.remember({ question: 'q', text: 'a', rows: [item], texts: [{ row: item, text: 'Milk' }] });
    for (const handle of [list, item, person, invitation, other]) map.mark(handle);

    map.clearConfirmed({ listId: list, titles: [`${item} and ${texts[0].text}`, answer], invitationId: invitation });

    expect([list, item, invitation].map((handle) => map.entry(handle)?.marked)).toEqual([undefined, undefined, undefined]);
    // Not in the arguments: the person, and the other item. An answer and a row text keep theirs.
    expect([person, other, answer, texts[0].text].map((handle) => map.entry(handle)?.marked)).toEqual([true, true, true, true]);
  });
});

// Task 56 step 2 (the owner, 2026-12-11): an item takes its list's mark from the list, with no copy.
describe('an item of a marked list', () => {
  /** ⟦L1⟧ with ⟦I1⟧ and ⟦I2⟧, and ⟦L2⟧ with ⟦I3⟧. */
  function shopping() {
    const map = lists(2);
    map.item(id(11), 'milk', id(1));
    map.item(id(12), 'eggs', id(1));
    map.item(id(13), 'nails', id(2));
    return map;
  }
  const markedIn = (map: HandleMap) => ['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'].map((handle) => map.isMarked(handle));

  it('counts as marked, whether read before its list was or after, and carries no mark of its own', () => {
    const map = shopping();
    map.mark('⟦L1⟧');
    expect(markedIn(map)).toEqual([true, true, false]);
    expect(map.marked('item', id(11))).toBe(true);
    const later = map.item(id(14), 'bread', id(1));
    expect(map.isMarked(later)).toBe(true);
    expect([map.entry('⟦I1⟧')?.marked, map.entry(later)?.marked]).toEqual([undefined, undefined]);
    expect(new MarkingStore(map).isMarked('⟦I2⟧')).toBe(true);
  });

  it("loses it with the list's, unless it is marked itself", () => {
    const map = shopping();
    map.mark('⟦L1⟧');
    map.mark('⟦I2⟧');
    map.clearConfirmed(['⟦L1⟧']);
    expect(markedIn(map)).toEqual([false, true, false]);
  });

  it('keeps it when only the item is confirmed', () => {
    const map = shopping();
    map.mark('⟦L1⟧');
    map.clearConfirmed(['⟦I1⟧']);
    expect(markedIn(map)).toEqual([true, true, false]);
  });

  it('never outlives its list: an item read makes its list the newer', () => {
    const map = shopping();
    expect(Object.keys(map.toJSON().entries)).toEqual(['⟦I1⟧', '⟦I2⟧', '⟦L1⟧', '⟦I3⟧', '⟦L2⟧']);
    // A rename, which doesn't name the list, too.
    map.item(id(11), 'Milk');
    expect(Object.keys(map.toJSON().entries).slice(-2)).toEqual(['⟦I1⟧', '⟦L1⟧']);
  });
});

// Step 7d (the owner, 2026-11-13): a renamed row's handle shows its new name, so a rename mints a
// former name for the old one.
describe('former names', () => {
  it('mints a new F handle each time, the newest entry, which swaps for the old name in a reply and in text', () => {
    const map = lists(1);
    expect(map.former('⟦L1⟧', 'Groceries')).toBe('⟦F1⟧');
    expect(map.former('⟦L1⟧', 'Food')).toBe('⟦F2⟧');
    expect([...Object.keys(map.toJSON().entries)].at(-1)).toBe('⟦F2⟧');
    expect(map.entry('⟦F1⟧')).toEqual({ kind: 'former', row: '⟦L1⟧', name: 'Groceries' });
    expect(swapReply('⟦F1⟧ is now called ⟦L1⟧.', map)).toBe('Groceries is now called List 1.');
    expect(swapText('⟦F1⟧', map)).toEqual({ text: 'Groceries' });
  });

  it('is no row: nothing finds it by id, and a confirmed card leaves its mark', () => {
    const map = lists(1);
    const former = new MarkingStore(map).former('⟦L1⟧', 'Groceries');
    expect(map.entry(former)?.marked).toBe(true);
    expect(map.handleOf('list', id(1))).toBe('⟦L1⟧');
    map.clearConfirmed({ title: former, listId: '⟦L1⟧' });
    expect(map.entry(former)?.marked).toBe(true);
    expect(map.entry('⟦L1⟧')?.marked).toBeUndefined();
    expect(swapText(former, map)).toEqual({ text: 'Groceries' });
  });

  it('goes through the conversation and back, and refuses one forged with another kind of row or no name', () => {
    const map = lists(1);
    map.item(id(2), 'milk');
    map.former('⟦I1⟧', 'mleko');
    map.former('⟦L1⟧', 'Zakupy');
    expect(parseHandles(map.toJSON())).toEqual(map.toJSON());

    const forged = (entry: unknown) => {
      const handles = map.toJSON();
      return parseHandles({ ...handles, entries: { ...handles.entries, '⟦F1⟧': entry } });
    };
    expect(forged({ kind: 'former', row: '⟦P1⟧', name: 'x' })).toBeNull();
    expect(forged({ kind: 'former', name: 'x' })).toBeNull();
    expect(forged({ kind: 'former', row: '⟦L1⟧' })).toBeNull();
    expect(forged({ kind: 'former', row: '⟦L1⟧', name: 7 })).toBeNull();
    expect(forged({ kind: 'former', row: '⟦L1⟧', name: 'x', id: id(1) })).toEqual(
      expect.objectContaining({ entries: expect.objectContaining({ '⟦F1⟧': { kind: 'former', row: '⟦L1⟧', name: 'x' } }) })
    );
  });
});

describe('MarkingStore', () => {
  it('marks every handle the tool’s output mints or reuses through it, and nothing else', () => {
    const map = lists(1);
    map.handle('person', id(9), 'Bob');
    const store = new MarkingStore(map);

    expect(store.handle('list', id(1), 'List 1')).toBe('⟦L1⟧');
    const item = store.item(id(2), 'milk');
    const page = store.page('live', { at: '2026-11-09T10:00:00Z', id: id(2) });
    expect(store.handleOf('person', id(9))).toBe('⟦P1⟧');

    for (const handle of ['⟦L1⟧', item, page, '⟦P1⟧']) expect(map.entry(handle)?.marked).toBe(true);
    expect(store.named('item', id(2))).toEqual({ id: id(2), name: 'milk' });
  });
});

describe('answers', () => {
  const remembered = () => {
    const map = new HandleMap();
    const flour = map.item(id(1), 'mąka');
    const milk = map.item(id(2), 'mlko');
    const kept = map.remember({
      question: 'Which of ⟦I1⟧ ⟦I2⟧ is flour?',
      text: 'Row 1 is flour.',
      rows: [flour],
      texts: [{ row: milk, text: 'mleko' }],
    });
    return { map, flour, milk, kept };
  };

  it('mints a marked answer and a marked row text, and keeps the answer’s text out of the map', () => {
    const { map, milk, kept } = remembered();
    expect(kept).toEqual({ answer: '⟦A1⟧', texts: [{ row: milk, text: '⟦T1⟧' }] });
    expect(map.entry('⟦A1⟧')).toEqual({ kind: 'answer', marked: true });
    expect(map.entry('⟦T1⟧')).toEqual({ kind: 'text', row: milk, text: 'mleko', marked: true });
    expect(map.answersJSON()).toEqual([
      { handle: '⟦A1⟧', question: 'Which of ⟦I1⟧ ⟦I2⟧ is flour?', text: 'Row 1 is flour.', rows: ['⟦I1⟧'], texts: { [milk]: '⟦T1⟧' } },
    ]);
    expect(map.textOf('⟦A1⟧')).toBe('Row 1 is flour.');
    expect(map.textOf('⟦T1⟧')).toBe('mleko');
  });

  it('keeps the first 1,000 characters of a question and the first 2,000 of an answer, in code points', () => {
    const map = new HandleMap();
    map.remember({ question: '🥛'.repeat(MAX_QUESTION_CHARS + 5), text: 'é'.repeat(MAX_ANSWER_CHARS + 5), rows: [], texts: [] });
    const [answer] = map.answersJSON();
    expect(Array.from(answer.question)).toHaveLength(MAX_QUESTION_CHARS);
    expect(Array.from(answer.text)).toHaveLength(MAX_ANSWER_CHARS);
  });

  it(`keeps ${MAX_ANSWERS} answers: the oldest drops, and its answer and row text handles with it`, () => {
    const { map } = remembered();
    for (let n = 2; n <= MAX_ANSWERS + 1; n++) map.remember({ question: `q${n}`, text: `a${n}`, rows: [], texts: [] });
    expect(map.answersJSON()).toHaveLength(MAX_ANSWERS);
    expect(map.answerOf('⟦A1⟧')).toBeNull();
    expect(map.entry('⟦A1⟧')).toBeUndefined();
    expect(map.entry('⟦T1⟧')).toBeUndefined();
    expect(map.textOf('⟦A1⟧')).toBeNull();
    // Numbers are never reused.
    expect(map.remember({ question: 'q', text: 'a', rows: [], texts: [] }).answer).toBe(`⟦A${MAX_ANSWERS + 2}⟧`);
  });

  it('drops an answer whose handle the map dropped, with its row texts', () => {
    const { map } = remembered();
    for (let n = 3; n < MAX_ENTRIES + 3; n++) map.handle('list', id(n), 'L');
    map.trim();
    expect(map.answersJSON()).toEqual([]);
    expect(map.entry('⟦T1⟧')).toBeUndefined();
  });

  it('goes through the conversation and back', () => {
    const { map } = remembered();
    const memory = parseMemory(JSON.parse(JSON.stringify(map.toJSON())), JSON.parse(JSON.stringify(map.answersJSON())));
    expect(memory).toEqual({ handles: map.toJSON(), answers: map.answersJSON() });
    const again = new HandleMap(memory!.handles, memory!.answers);
    expect(again.textOf('⟦A1⟧')).toBe('Row 1 is flour.');
  });

  // Task 43 step 4: an answer keeps the part of the question it answered; one kept before has none.
  it('keeps the part an answer answered, through the conversation and back, and reads an answer with none', () => {
    const map = new HandleMap();
    map.item(id(1), 'mąka');
    map.remember({ question: 'Is ⟦I1⟧ flour, and is it cheap?', part: '⟦I1⟧ flour', text: 'Yes.', rows: ['⟦I1⟧'], texts: [] });
    map.remember({ question: 'q', text: 'a', rows: [], texts: [] });
    const answers = JSON.parse(JSON.stringify(map.answersJSON()));
    expect(answers.map((answer: { part?: string }) => answer.part)).toEqual(['⟦I1⟧ flour', undefined]);
    expect(parseMemory(map.toJSON(), answers)?.answers).toEqual(map.answersJSON());
  });

  it.each([
    ['a part that is no text', (a: Record<string, unknown>[]) => (a[0].part = 3)],
    ['a part over the cap', (a: Record<string, unknown>[]) => (a[0].part = 'q'.repeat(MAX_QUESTION_CHARS + 1))],
    ['an answer whose handle is no answer', (a: Record<string, unknown>[]) => (a[0].handle = '⟦I1⟧')],
    ['a row text held by no answer', (a: Record<string, unknown>[]) => (a[0].texts = {})],
    ['a row text under another row', (a: Record<string, unknown>[]) => (a[0].texts = { '⟦I1⟧': '⟦T1⟧' })],
    ['an answer twice', (a: Record<string, unknown>[]) => a.push({ ...a[0] })],
    ['a question over the cap', (a: Record<string, unknown>[]) => (a[0].question = 'q'.repeat(MAX_QUESTION_CHARS + 1))],
    ['rows that are no row handles', (a: Record<string, unknown>[]) => (a[0].rows = ['⟦A1⟧'])],
    ['no answers at all', (a: Record<string, unknown>[]) => a.splice(0)],
  ])('refuses %s', (_, change) => {
    const { map } = remembered();
    const answers = JSON.parse(JSON.stringify(map.answersJSON()));
    change(answers);
    expect(parseMemory(map.toJSON(), answers)).toBeNull();
  });

  it('refuses more answers than the cap', () => {
    const map = new HandleMap();
    for (let n = 0; n < MAX_ANSWERS; n++) map.remember({ question: 'q', text: 'a', rows: [], texts: [] });
    const answers = map.answersJSON();
    expect(parseMemory(map.toJSON(), answers)).not.toBeNull();
    expect(parseMemory(map.toJSON(), [...answers, answers[0]])).toBeNull();
  });
});

describe('the swaps of answers and row texts', () => {
  const map = () => {
    const { map: handles } = (() => {
      const m = new HandleMap();
      const item = m.item(id(1), 'mlko');
      m.remember({ question: 'q', text: 'Yes, ⟦I1⟧ is milk.', rows: [item], texts: [{ row: item, text: 'Milk' }] });
      return { map: m };
    })();
    return handles;
  };

  it('swaps an answer for its text and a row text for its text, in one pass', () => {
    expect(swapText('Rename to ⟦T1⟧', map())).toEqual({ text: 'Rename to Milk' });
    expect(swapText('⟦A1⟧', map())).toEqual({ text: 'Yes, ⟦I1⟧ is milk.' });
    expect(swapText('⟦I1⟧', map())).toEqual({ text: 'mlko' });
  });

  it('refuses an answer or a row text the map no longer holds as look_up_first', () => {
    expect(swapText('⟦T7⟧', map())).toEqual({ code: 'look_up_first', handle: '⟦T7⟧', letter: 'T' });
    expect(swapText('⟦A7⟧', map())).toEqual({ code: 'look_up_first', handle: '⟦A7⟧', letter: 'A' });
  });

  it('swaps them in a reply, held across pieces like any handle', () => {
    const swap = new ReplySwap(map());
    const out = [swap.push('It says: ⟦A'), swap.push('1⟧ New: ⟦T'), swap.push('1⟧.'), swap.flush()];
    expect(out.join('')).toBe('It says: Yes, ⟦I1⟧ is milk. New: Milk.');
    expect(out[0]).toBe('It says: ');
    expect(swap.kept).toBe(0);
  });
});

// Task 49 step 4: an item's note is a handle of its own, `⟦M…⟧`, its text kept and counted in the map.
describe('notes', () => {
  /** A map holding item 1, `milk`, and its note. */
  const noted = (text = 'From the deli, not the supermarket') => {
    const map = new HandleMap();
    const item = map.item(id(1), 'milk', id(9));
    const note = map.note(id(1), text) as string;
    return { map, item, note };
  };

  it('keeps an M handle for the same text, read again, and makes it the newest', () => {
    const { map, note } = noted();
    expect(note).toBe('⟦M1⟧');
    expect(map.entry(note)).toEqual({ kind: 'note', item: id(1), text: 'From the deli, not the supermarket' });
    map.handle('list', id(9), 'Groceries');
    expect(map.note(id(1), 'From the deli, not the supermarket')).toBe('⟦M1⟧');
    expect([...Object.keys(map.toJSON().entries)].at(-1)).toBe('⟦M1⟧');
    expect(map.note(id(2), 'From the deli, not the supermarket')).toBe('⟦M2⟧');
  });

  // Task 52: a note's handle never changes its text.
  it('gives a changed note a new handle, the old one keeping its text, and a text it had its old handle', () => {
    const { map } = noted();
    expect(map.note(id(1), 'Oat, the 1 l carton')).toBe('⟦M2⟧');
    expect(map.textOf('⟦M1⟧')).toBe('From the deli, not the supermarket');
    expect(map.textOf('⟦M2⟧')).toBe('Oat, the 1 l carton');
    expect(map.newestNote(id(1))).toBe('⟦M2⟧');
    expect(map.note(id(1), 'From the deli, not the supermarket')).toBe('⟦M1⟧');
    expect(map.newestNote(id(1))).toBe('⟦M1⟧');
    expect(map.newestNote(id(2))).toBeNull();
  });

  it('drops nothing when the note has gone, and never reuses a number', () => {
    const { map } = noted();
    expect(map.note(id(1), null)).toBeNull();
    expect(map.textOf('⟦M1⟧')).toBe('From the deli, not the supermarket');
    expect(map.note(id(2), null)).toBeNull();
    expect(map.note(id(1), 'Again')).toBe('⟦M2⟧');
  });

  it("marks a new handle when any of the item's note handles is marked, and no other item's", () => {
    const { map } = noted();
    map.note(id(1), 'Second');
    map.mark('⟦M1⟧');
    expect(map.isMarked(map.note(id(1), 'Third') as string)).toBe(true);
    expect(map.isMarked(map.note(id(2), 'Other item') as string)).toBe(false);
    expect(map.isMarked('⟦M2⟧')).toBe(false);
  });

  it("is a lookup through a marking view: newestNote marks nothing", () => {
    const { map } = noted();
    expect(new MarkingStore(map).newestNote(id(1))).toBe('⟦M1⟧');
    expect(map.isMarked('⟦M1⟧')).toBe(false);
  });

  it('swaps for its text in a reply, held across pieces, and in a text argument', () => {
    const { map } = noted();
    const swap = new ReplySwap(map);
    const out = [swap.push('⟦I1⟧: ⟦'), swap.push('M'), swap.push('1⟧.'), swap.flush()];
    expect(out.join('')).toBe('milk: From the deli, not the supermarket.');
    expect(out[0]).toBe('milk: ');
    expect(swapText('Copy: ⟦M1⟧', map)).toEqual({ text: 'Copy: From the deli, not the supermarket' });
    expect(swapText('⟦M7⟧', map)).toEqual({ code: 'look_up_first', handle: '⟦M7⟧', letter: 'M' });
  });

  it('is no row: nothing finds it by kind and id, a marking view marks it, and a confirmed card leaves its mark', () => {
    const { map } = noted();
    const note = new MarkingStore(map).note(id(1), 'Marked') as string;
    expect(map.entry(note)?.marked).toBe(true);
    expect(map.entry('⟦I1⟧')?.marked).toBeUndefined();
    expect(new MarkingStore(map).note(id(1), null)).toBeNull();
    const again = new MarkingStore(map).note(id(1), 'Marked again') as string;
    map.clearConfirmed({ notes: [{ itemId: '⟦I1⟧', note: again }] });
    expect(map.entry(again)?.marked).toBe(true);
    expect(swapText(again, map)).toEqual({ text: 'Marked again' });
  });

  it('counts its text against the byte cap, so a long note drops the oldest entries', () => {
    const map = lists(20);
    const before = map.bytes;
    map.note(id(100), '\u0001'.repeat(MAX_NOTE));
    // Each control character is six bytes of JSON.
    expect(map.bytes - before).toBeGreaterThan(6 * MAX_NOTE);
    // Two bytes a letter: 150 notes are about 315 KB.
    for (let n = 0; n < 150; n++) map.note(id(200 + n), 'я'.repeat(MAX_NOTE));
    map.trim();
    expect(map.bytes).toBeLessThanOrEqual(MAX_HANDLE_BYTES);
    expect(map.entry('⟦L1⟧')).toBeUndefined();
    expect(map.entry('⟦M151⟧')).toBeDefined();
  });

  it(`leaves room in the wrapper for ten letters' counters at nine digits each`, () => {
    const next = Object.fromEntries([...'LIPVENATFM'].map((letter) => [letter, 999_999_999]));
    expect(new TextEncoder().encode(JSON.stringify({ entries: {}, next })).byteLength).toBeLessThanOrEqual(MAP_WRAPPER_BYTES);
  });

  it('goes through the conversation and back, and refuses one forged with no item, a blank text or too long a text', () => {
    const { map } = noted();
    expect(parseHandles(JSON.parse(JSON.stringify(map.toJSON())))).toEqual(map.toJSON());
    const forged = (entry: unknown) => {
      const handles = map.toJSON();
      return parseHandles({ ...handles, entries: { ...handles.entries, '⟦M1⟧': entry } });
    };
    expect(forged({ kind: 'note', item: id(1), text: 'é'.repeat(MAX_NOTE) })).not.toBeNull();
    expect(forged({ kind: 'note', item: id(1), text: 'é'.repeat(MAX_NOTE + 1) })).toBeNull();
    expect(forged({ kind: 'note', item: id(1), text: '  ' })).toBeNull();
    expect(forged({ kind: 'note', item: 'milk', text: 'x' })).toBeNull();
    expect(forged({ kind: 'note', text: 'x' })).toBeNull();
    expect(forged({ kind: 'note', item: id(1), text: 'x', marked: true })).not.toBeNull();
  });

  it('goes through the conversation with two notes of one item, and refuses two with one text (task 52)', () => {
    const { map } = noted();
    map.note(id(1), 'Second');
    expect(parseHandles(JSON.parse(JSON.stringify(map.toJSON())))).toEqual(map.toJSON());
    const handles = map.toJSON();
    const twice = { ...handles, entries: { ...handles.entries, '⟦M2⟧': { kind: 'note', item: id(1), text: 'From the deli, not the supermarket' } } };
    expect(parseHandles(twice)).toBeNull();
  });

  it('may be an answer’s row, and its row text may hold a whole note where a title’s holds 100', () => {
    const { map, note } = noted();
    map.remember({ question: 'q', text: 'a', rows: [note, '⟦I1⟧'], texts: [{ row: note, text: 'n'.repeat(MAX_NOTE) }] });
    const answers = () => JSON.parse(JSON.stringify(map.answersJSON()));
    expect(parseMemory(map.toJSON(), answers())).not.toBeNull();

    const handles = map.toJSON();
    const withText = (row: string, length: number) =>
      parseMemory({ ...handles, entries: { ...handles.entries, '⟦T1⟧': { kind: 'text', row, text: 'n'.repeat(length), marked: true } } }, [
        { ...answers()[0], texts: { [row]: '⟦T1⟧' } },
      ]);
    expect(withText(note, MAX_NOTE)).not.toBeNull();
    expect(withText(note, MAX_NOTE + 1)).toBeNull();
    expect(withText('⟦I1⟧', MAX_ROW_TEXT)).not.toBeNull();
    expect(withText('⟦I1⟧', MAX_ROW_TEXT + 1)).toBeNull();
  });
});
