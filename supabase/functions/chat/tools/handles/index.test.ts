import { HANDLE, MAX_ENTRIES, MAX_HANDLE_BYTES } from './constants.ts';
import { HandleMap } from './HandleMap.ts';
import { parseHandles, swapText } from './index.ts';
import { ReplySwap } from './ReplySwap.ts';
import type { Handles } from './types.ts';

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
    expect(found('⟦L3⟧ ⟦I12⟧ ⟦P1⟧ ⟦V2⟧ ⟦E1⟧ ⟦N7⟧')).toEqual(['⟦L3⟧', '⟦I12⟧', '⟦P1⟧', '⟦V2⟧', '⟦E1⟧', '⟦N7⟧']);
    expect(found('⟦L0⟧ ⟦L01⟧ ⟦X1⟧ [L1] ⟦l1⟧ ⟦L⟧ ⟦A1⟧')).toEqual([]);
  });

  it('counts per kind, from 1', () => {
    const map = new HandleMap();
    expect(map.handle('list', id(1), 'Groceries')).toBe('⟦L1⟧');
    expect(map.handle('item', id(2), 'milk')).toBe('⟦I1⟧');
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
    map.handle('item', id(3), 'seeds');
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
    for (let n = 10; n < 10 + MAX_ENTRIES - 2; n++) map.handle('item', id(n), `item ${n}`);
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
    handles.handle('item', id(1), 'mleko 2%');
    handles.handle('list', id(2), 'Groceries');
    handles.handle('item', id(3), 'buy ⟦I1⟧ now');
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
    handles.handle('item', id(3), 'say ⟦L2⟧');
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
