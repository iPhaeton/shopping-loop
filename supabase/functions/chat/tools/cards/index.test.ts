import { MAX_SEEN } from './constants.ts';
import { lookUpFirst, remember, sizeOf } from './index.ts';
import type { Seen } from './types.ts';

const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const many = (from: number, count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, n) => [id(from + n), `Name ${from + n}`]));

describe('remember', () => {
  it('adds each kind, and leaves seen alone when a call saw nothing', () => {
    const seen = remember({}, { lists: { [id(1)]: 'Groceries' }, people: { [id(2)]: 'Bob' } });
    expect(seen).toEqual({ lists: { [id(1)]: 'Groceries' }, people: { [id(2)]: 'Bob' } });
    expect(remember(seen, undefined)).toBe(seen);
  });

  it('takes the newer name, and moves an id seen again to the end, as the newest', () => {
    const seen = remember({ lists: { [id(1)]: 'Old name', [id(2)]: 'Party' } }, { lists: { [id(1)]: 'Groceries' } });
    expect(Object.entries(seen.lists!)).toEqual([
      [id(2), 'Party'],
      [id(1), 'Groceries'],
    ]);
  });

  it(`keeps ${MAX_SEEN} entries in all, dropping the oldest of the largest kind`, () => {
    const seen: Seen = { lists: many(0, 1500), people: many(5000, 500) };
    const next = remember(seen, { people: many(9000, 3) });

    expect(sizeOf(next)).toBe(MAX_SEEN);
    expect(Object.keys(next.lists!)).toHaveLength(1497);
    expect(next.lists![id(0)]).toBeUndefined();
    expect(next.lists![id(3)]).toBe('Name 3');
    expect(next.people![id(9002)]).toBe('Name 9002');
  });

  it('keeps a dropped id out until it is read again', () => {
    const full = remember({}, { lists: many(0, MAX_SEEN) });
    const next = remember(full, { lists: { [id(99_999)]: 'New' } });
    expect(next.lists![id(0)]).toBeUndefined();
    expect(remember(next, { lists: { [id(0)]: 'Back' } }).lists![id(0)]).toBe('Back');
  });
});

it('look_up_first names the read to make', () => {
  expect(lookUpFirst('list_members')).toEqual({
    status: 'refused',
    code: 'look_up_first',
    message: 'look it up first with list_members',
  });
});
