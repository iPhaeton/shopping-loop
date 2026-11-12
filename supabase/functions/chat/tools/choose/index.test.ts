import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve } from '../index.ts';
import type { Resolution, Resolved } from '../types.ts';
import { chosen } from './index.ts';

const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** ⟦L1⟧ Lidl weekly shop, ⟦L2⟧ Lidl cabin trip, ⟦I1⟧ bread on ⟦L1⟧, ⟦P1⟧ Bob, ⟦V1⟧, ⟦A1⟧ and ⟦T1⟧. */
function map(): HandleMap {
  const handles = new HandleMap();
  handles.handle('list', id(1), 'Lidl weekly shop');
  handles.handle('list', id(2), 'Lidl cabin trip');
  handles.item(id(3), 'bread', id(1));
  handles.handle('person', id(4), 'Bob');
  handles.invitation(id(5), '⟦L1⟧', '⟦P1⟧');
  handles.remember({ question: 'q', text: 'the weekly one', rows: ['⟦L1⟧'], texts: [] });
  return handles;
}

const call = (input: unknown) => ({ id: 'c1', name: 'offer_choice', input });

function resolved(input: unknown, handles = map()): Resolved {
  const resolution = resolve(call(input), handles);
  if (!resolution.ok) throw new Error(`refused: ${JSON.stringify(resolution.content)}`);
  return resolution;
}

function refusal(input: unknown) {
  return (resolve(call(input), map()) as Extract<Resolution, { ok: false }>).content;
}

describe('offer_choice', () => {
  it('keeps the model’s own input, handles and all', () => {
    expect(resolved({ question: 'Which ⟦L1⟧?', rows: ['⟦L1⟧', '⟦L2⟧'] }).input).toEqual({
      question: 'Which ⟦L1⟧?',
      rows: ['⟦L1⟧', '⟦L2⟧'],
    });
  });

  it.each([
    ['one row', { question: 'Which?', rows: ['⟦L1⟧'] }, 'rows must hold 2 to 10 handles'],
    ['eleven rows', { question: 'Which?', rows: Array.from({ length: 11 }, (_, n) => `⟦L${n + 1}⟧`) }, 'rows must hold 2 to 10 handles'],
    ['a row that is no handle', { question: 'Which?', rows: ['⟦L1⟧', 'Lidl'] }, 'rows[1] must be a handle of a list, an item or a person, such as ⟦L1⟧'],
    ['an invitation', { question: 'Which?', rows: ['⟦L1⟧', '⟦V1⟧'] }, 'rows[1] must be a handle of a list, an item or a person, such as ⟦L1⟧'],
    ['an answer', { question: 'Which?', rows: ['⟦A1⟧', '⟦L1⟧'] }, 'rows[0] must be a handle of a list, an item or a person, such as ⟦L1⟧'],
    ['a row twice', { question: 'Which?', rows: ['⟦L1⟧', '⟦L2⟧', '⟦L1⟧'] }, 'rows[2] repeats ⟦L1⟧: give each row once'],
    ['a blank question', { question: '  ', rows: ['⟦L1⟧', '⟦L2⟧'] }, 'question must hold 1 to 200 characters'],
    ['a question over 200 characters', { question: '🍞'.repeat(201), rows: ['⟦L1⟧', '⟦L2⟧'] }, 'question must hold 1 to 200 characters'],
  ])('refuses %s as invalid_input', (_, input, message) => {
    expect(refusal(input)).toEqual({ error: 'invalid_input', message });
  });

  it('always waits: its card shows the question as a reply would, and each row by its name and real id', () => {
    const handles = map();
    const input = { question: 'Which ⟦L1⟧, ⟦A1⟧ or ⟦I1⟧ for ⟦P1⟧? ⟦V1⟧ ⟦L9⟧', rows: ['⟦L1⟧', '⟦L2⟧', '⟦I1⟧', '⟦P1⟧'] };
    expect(cardFor(resolved(input, handles), handles)).toEqual({
      card: {
        kind: 'choose',
        list: null,
        person: null,
        role: null,
        items: null,
        texts: null,
        // Names, answers and row texts swapped in; an invitation and an unknown handle left as written.
        question: 'Which Lidl weekly shop, the weekly one or bread for Bob? ⟦V1⟧ ⟦L9⟧',
        rows: [
          { id: id(1), name: 'Lidl weekly shop' },
          { id: id(2), name: 'Lidl cabin trip' },
          { id: id(3), name: 'bread' },
          { id: id(4), name: 'Bob' },
        ],
      },
    });
  });

  it('asks for a row the map does not hold to be read again, with the read for its kind', () => {
    const handles = map();
    expect(cardFor(resolved({ question: 'Which?', rows: ['⟦L1⟧', '⟦L9⟧'] }, handles), handles)).toEqual({ lookUp: 'list_lists' });
    expect(cardFor(resolved({ question: 'Which?', rows: ['⟦I9⟧', '⟦L1⟧'] }, handles), handles)).toEqual({ lookUp: 'list_items' });
    expect(cardFor(resolved({ question: 'Which?', rows: ['⟦L1⟧', '⟦P9⟧'] }, handles), handles)).toEqual({ lookUp: 'list_members' });
  });
});

describe('chosen', () => {
  const input = { question: 'Which?', rows: ['⟦L1⟧', '⟦L2⟧', '⟦P1⟧'] };

  it('turns the picked row’s real id back into its handle', () => {
    expect(chosen(input, id(2), map())).toEqual({ status: 'chosen', row: '⟦L2⟧' });
    expect(chosen(input, id(4), map())).toEqual({ status: 'chosen', row: '⟦P1⟧' });
  });

  it('answers look_up_first when the picked row has left the map since the card was shown', () => {
    const handles = HandleMap.parse({ entries: { '⟦L1⟧': map().entry('⟦L1⟧') }, next: { L: 3, P: 2 } })!;
    expect(chosen(input, id(2), handles)).toEqual({ status: 'refused', code: 'look_up_first', message: 'read it again with list_lists' });
  });
});
