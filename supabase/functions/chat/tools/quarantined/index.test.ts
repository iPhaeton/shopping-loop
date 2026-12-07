import { fakeAdapter } from '../../adapters/fake/index.ts';
import { readSettings } from '../../protocol/index.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { HANDLE, MAX_ANSWERS } from '../handles/constants.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { resolve, runTool } from '../index.ts';
import type { QuarantinedQuestion, QuarantinedReply } from '../tool/types.ts';
import { MAX_NOTE } from '../tool/constants.ts';
import { MAX_NUMBERED, MAX_QUESTIONS, MAX_ROWS, MAX_SHOWN_CHARS, QUARANTINED_PROMPT, REREAD_CHUNK } from './constants.ts';
import { askQuarantinedModel } from './index.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the queries themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return { ...actual, listsByIds: jest.fn(), itemsByIds: jest.fn() };
});

const DB = {} as Db;
const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
const FAKE = readSettings((name) => ({ CHAT_PROVIDER: 'fake', SUPABASE_URL: 'http://kong:8000' })[name])!;

/** The rows the database holds now, by id: what a re-read gives back. */
let lists: Record<string, string>;
let items: Record<string, string>;
/** Each item's note now, by the item's id (task 49 step 4). */
let notes: Record<string, string>;
let handles: HandleMap;
/** What the quarantined model is asked, and what it answers. */
let asked: QuarantinedQuestion[];
let answer: (question: QuarantinedQuestion) => QuarantinedReply;

beforeEach(() => {
  jest.clearAllMocks();
  lists = { [id(1)]: 'Groceries' };
  items = { [id(2)]: 'mąka', [id(3)]: 'mleko', [id(4)]: 'chleb' };
  notes = {};
  handles = new HandleMap();
  handles.handle('list', id(1), 'Groceries'); // ⟦L1⟧
  handles.item(id(2), 'mąka'); // ⟦I1⟧
  handles.item(id(3), 'mleko'); // ⟦I2⟧
  handles.item(id(4), 'chleb'); // ⟦I3⟧
  handles.handle('person', id(5), 'Bob'); // ⟦P1⟧
  handles.handle('email', id(6), 'anna@example.com'); // ⟦E1⟧
  asked = [];
  answer = () => ({ text: JSON.stringify({ answer: 'Row 1.', rows: [1], texts: [] }), stop: 'done' });
  jest.mocked(db.listsByIds).mockImplementation(((_: Db, ids: readonly string[]) =>
    Promise.resolve({
      data: ids.filter((each) => each in lists).map((each) => ({ role: 'owner', created_at: '', lists: { id: each, name: lists[each], deleted_at: null } })),
      error: null,
      status: 200,
    })) as never);
  jest.mocked(db.itemsByIds).mockImplementation(((_: Db, ids: readonly string[]) =>
    Promise.resolve({
      data: ids
        .filter((each) => each in items)
        .map((each) => ({ id: each, title: items[each], done_at: null, deleted_at: null, created_at: '', note: notes[each] ?? null })),
      error: null,
      status: 200,
    })) as never);
});

/** One call as the loop makes it: resolved against the map, then run, the quarantined model faked. */
async function askAll(questions: { question: string; rows: string[] }[]) {
  const resolution = resolve({ id: 'c1', name: 'ask_quarantined_model', input: { questions } }, handles);
  if (!resolution.ok) return { content: resolution.content, isError: resolution.isError, invalid: resolution.invalid };
  const ran = await runTool(resolution, {
    db: DB,
    newId: () => 'unused',
    userId: 'u1',
    email: null,
    turn: { searches: 0 },
    handles,
    quarantinedModel: async (question) => {
      asked.push(question);
      return answer(question);
    },
    loaded: [],
  });
  return ran.result;
}

/** A call of one question: its result, with that question's answer in place of `answers`. */
async function ask(rows: string[], question = 'Which is flour?') {
  const result = await askAll([{ question, rows }]);
  const { answers } = result.content as { answers?: unknown[] };
  return answers ? { ...result, content: answers[0] } : result;
}

/** The question one call to the quarantined model asked: the message's last line. */
const questionOf = (asking: QuarantinedQuestion) => JSON.parse(asking.text.split('\n').at(-1)!).question as string;
const reply = (body: object): QuarantinedReply => ({ text: JSON.stringify({ texts: [], ...body }), stop: 'done' });

/** The message the quarantined model read, one JSON object per line. */
const lines = (n = 0) => asked[n].text.split('\n').map((line) => JSON.parse(line));
const marked = (handle: string) => handles.entry(handle)?.marked === true;

describe('its input', () => {
  // `resolve` swaps no handle here: the tool turns them into row numbers itself.
  it('keeps the model’s handles as written', () => {
    const input = { questions: [{ question: 'Is ⟦I1⟧ flour?', rows: ['⟦I1⟧'] }] };
    const resolution = resolve({ id: 'c1', name: 'ask_quarantined_model', input }, handles);
    expect(resolution).toEqual(expect.objectContaining({ ok: true, input, markedText: false }));
  });

  it('gives a call of one question its answer in a list of one', async () => {
    expect((await askAll([{ question: 'Which is flour?', rows: ['⟦I1⟧'] }])).content).toEqual({
      answers: [{ answer: '⟦A1⟧', rows: ['⟦I1⟧'], texts: [], missing: [] }],
    });
  });

  it.each([
    ['an invitation', ['⟦V1⟧'], 'rows[0] is ⟦V1⟧: an invitation has no text of its own'],
    ['a next', ['⟦I1⟧', '⟦N1⟧'], 'rows[1] is ⟦N1⟧: a next handle names a page, not a row'],
    ['a row text', ['⟦T1⟧'], 'rows[0] is ⟦T1⟧: a row text travels with the answer that holds it'],
    ['a former name', ['⟦F1⟧'], 'rows[0] is ⟦F1⟧: a former name has no row to read'],
    ['no handle', ['flour'], 'rows[0] must be a handle from a tool result'],
    ['no rows', [], `rows must hold 1 to ${MAX_ROWS} handles`],
    ['too many rows', Array.from({ length: MAX_ROWS + 1 }, () => '⟦I1⟧'), `rows must hold 1 to ${MAX_ROWS} handles`],
  ])('refuses %s in rows as invalid_input', async (_, rows, message) => {
    const result = await ask(rows);
    expect(result).toEqual({ content: { error: 'invalid_input', message: expect.stringContaining(message) }, isError: true, invalid: true });
    expect(asked).toEqual([]);
  });

  it('refuses a question that is blank or over 1,000 characters', async () => {
    expect((await ask(['⟦I1⟧'], '  ')).content).toEqual({
      error: 'invalid_input',
      message: 'questions[0].question must hold 1 to 1000 characters',
    });
    expect((await ask(['⟦I1⟧'], '🥛'.repeat(1001))).content).toEqual(expect.objectContaining({ error: 'invalid_input' }));
    expect((await ask(['⟦I1⟧'], '🥛'.repeat(1000))).isError).toBe(false);
  });

  // A handle someone planted in text means nothing to the quarantined model.
  it('refuses a handle in the question that is not one of rows', async () => {
    const result = await ask(['⟦I1⟧'], 'Is ⟦I1⟧ like ⟦I2⟧?');
    expect(result.content).toEqual({
      error: 'invalid_input',
      message: 'questions[0].question holds ⟦I2⟧, which is not one of its rows: pass every row the question names',
    });
    expect(asked).toEqual([]);
  });

  it('refuses a handle the map no longer holds with look_up_first, naming the read', async () => {
    expect((await ask(['⟦I9⟧'])).content).toEqual({ status: 'refused', code: 'look_up_first', message: 'read it again with list_items' });
    expect((await ask(['⟦A1⟧'])).content).toEqual({
      status: 'refused',
      code: 'look_up_first',
      message: 'read it again with ask_quarantined_model',
    });
  });
});

describe('the run', () => {
  it('shows the rows numbered from 1 as JSON lines, then the question, and no handle at all', async () => {
    await ask(['⟦L1⟧', '⟦I1⟧', '⟦P1⟧', '⟦E1⟧', '⟦I1⟧'], 'Which of ⟦I1⟧ and ⟦L1⟧ is flour?');

    expect(asked[0].system).toBe(QUARANTINED_PROMPT);
    expect(lines()).toEqual([
      { row: 1, kind: 'list', text: 'Groceries' },
      { row: 2, kind: 'item', text: 'mąka' },
      { row: 3, kind: 'person', text: 'Bob' },
      { row: 4, kind: 'email', text: 'anna@example.com' },
      { question: 'Which of row 2 and row 1 is flour?' },
    ]);
    expect(asked[0].text).not.toMatch(HANDLE);
    expect(asked[0].text).not.toMatch(UUID);
  });

  it('reads lists and items again by id, keeping their handles and taking the fresh names', async () => {
    items[id(2)] = 'mąka pszenna';
    await ask(['⟦I1⟧', '⟦L1⟧']);
    expect(db.itemsByIds).toHaveBeenCalledWith(DB, [id(2)]);
    expect(db.listsByIds).toHaveBeenCalledWith(DB, [id(1)]);
    expect(lines()[0]).toEqual({ row: 1, kind: 'item', text: 'mąka pszenna' });
    expect(handles.entry('⟦I1⟧')).toEqual({ kind: 'item', id: id(2), name: 'mąka pszenna', marked: true });
  });

  it(`reads in chunks of ${REREAD_CHUNK} ids`, async () => {
    for (let n = 10; n < 160; n++) {
      items[id(n)] = `item ${n}`;
      handles.item(id(n), `item ${n}`);
    }
    await ask(Array.from({ length: 150 }, (_, n) => `⟦I${n + 4}⟧`));
    expect(jest.mocked(db.itemsByIds).mock.calls.map(([, ids]) => ids.length)).toEqual([100, 50]);
  });

  it('leaves out a row the caller can no longer see, and gives its handle back in missing', async () => {
    delete items[id(3)];
    const result = await ask(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'], 'Is ⟦I2⟧ dairy?');
    expect(lines().map((line) => line.text ?? line.question)).toEqual(['mąka', 'chleb', 'Is a row not shown here dairy?']);
    expect(result.content).toEqual({ answer: '⟦A1⟧', rows: ['⟦I1⟧'], texts: [], missing: ['⟦I2⟧'] });
    expect(marked('⟦I2⟧')).toBe(false);
  });

  it('turns the numbers back into handles, and gives the main model handles alone', async () => {
    answer = () => ({
      text: JSON.stringify({ answer: 'Rows 3 and 1. Fixed row 2.', rows: [3, 1, 3], texts: [{ row: 2, text: ' Mleko ' }] }),
      stop: 'done',
    });
    const result = await ask(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧']);
    expect(result).toEqual({
      callId: 'c1',
      content: { answer: '⟦A1⟧', rows: ['⟦I3⟧', '⟦I1⟧'], texts: [{ row: '⟦I2⟧', text: '⟦T1⟧' }], missing: [] },
      isError: false,
    });
    expect(JSON.stringify(result.content)).not.toMatch(/mąka|mleko|Mleko|chleb|Rows 3/);
    expect(JSON.stringify(result.content)).not.toMatch(UUID);
    expect(handles.textOf('⟦A1⟧')).toBe('Rows 3 and 1. Fixed row 2.');
    expect(handles.textOf('⟦T1⟧')).toBe('Mleko');
    expect(handles.answerOf('⟦A1⟧')).toEqual({
      handle: '⟦A1⟧',
      question: 'Which is flour?',
      text: 'Rows 3 and 1. Fixed row 2.',
      rows: ['⟦I3⟧', '⟦I1⟧'],
      texts: { '⟦I2⟧': '⟦T1⟧' },
    });
  });

  it('marks every row it showed, not only the rows it gave, and its answer and row texts', async () => {
    answer = () => ({ text: JSON.stringify({ answer: 'a', rows: [1], texts: [{ row: 1, text: 'x' }] }), stop: 'done' });
    await ask(['⟦I1⟧', '⟦I2⟧', '⟦P1⟧']);
    expect(['⟦I1⟧', '⟦I2⟧', '⟦P1⟧', '⟦A1⟧', '⟦T1⟧'].map(marked)).toEqual([true, true, true, true, true]);
    expect(['⟦I3⟧', '⟦L1⟧', '⟦E1⟧'].map(marked)).toEqual([false, false, false]);
  });
});

describe('the refusals', () => {
  it.each([
    ['that does not parse', 'Row 1 is flour.'],
    ['of another shape', JSON.stringify({ answer: 'a', rows: '1', texts: [] })],
    ['with a number out of range', JSON.stringify({ answer: 'a', rows: [4], texts: [] })],
    ['with a row text out of range', JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 0, text: 'x' }] })],
    ['with a blank row text', JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 1, text: '  ' }] })],
    ['with a row text over 100 characters', JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 1, text: 'é'.repeat(101) }] })],
  ])('refuses the whole of an answer %s, keeping nothing of it', async (_, text) => {
    answer = () => ({ text, stop: 'done' });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const result = await ask(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧']);
    expect(result.content).toEqual({ error: 'quarantined_model_failed', message: 'The quarantined model gave no answer that could be used.' });
    expect(handles.answerOf('⟦A1⟧')).toBeNull();
    // Logged by its code alone, never its text.
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^chat quarantined: answer refused \(\w+\)$/));
    // The rows were shown, so they stay marked.
    expect(marked('⟦I1⟧')).toBe(true);
    log.mockRestore();
  });

  it('accepts a row text of exactly 100 characters, and refuses an answer cut off', async () => {
    answer = () => ({ text: JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 1, text: 'é'.repeat(100) }] }), stop: 'done' });
    expect((await ask(['⟦I1⟧'])).isError).toBe(false);
    answer = () => ({ text: '{"answer":"a","rows":[1]', stop: 'max_tokens' });
    jest.spyOn(console, 'log').mockImplementationOnce(() => {});
    expect((await ask(['⟦I1⟧'])).content).toEqual(expect.objectContaining({ error: 'quarantined_model_failed' }));
  });

  it('passes on the turn’s refusal before any call, marking nothing', async () => {
    answer = () => ({ error: 'over_quota' });
    expect((await ask(['⟦I1⟧'])).content).toEqual({ error: 'over_quota', message: "Today's assistant allowance is used up." });
    answer = () => ({ error: 'turn_limit' });
    expect((await ask(['⟦I1⟧'])).content).toEqual(expect.objectContaining({ error: 'turn_limit' }));
    expect(marked('⟦I1⟧')).toBe(false);
  });
});

describe('answers passed back', () => {
  beforeEach(async () => {
    answer = () => ({ text: JSON.stringify({ answer: 'Row 2 is milk.', rows: [2], texts: [{ row: 2, text: 'Mleko' }] }), stop: 'done' });
    await ask(['⟦I1⟧', '⟦I2⟧'], 'Which of ⟦I1⟧ ⟦I2⟧ is milk?');
    asked = [];
    jest.clearAllMocks();
  });

  it('brings its question, its text, its rows read again and its row texts, numbered for this call', async () => {
    items[id(3)] = 'mleko 2%';
    await ask(['⟦I3⟧', '⟦A1⟧'], 'Is ⟦I3⟧ like what ⟦A1⟧ found?');
    expect(db.itemsByIds).toHaveBeenCalledWith(DB, [id(4), id(3)]);
    expect(lines()).toEqual([
      { row: 1, kind: 'item', text: 'chleb' },
      { row: 2, kind: 'item', text: 'mleko 2%' },
      // ⟦I1⟧ was shown then but is not this answer's row, so this call does not show it.
      { answer: 1, question: 'Which of a row not shown here row 2 is milk?', text: 'Row 2 is milk.', rows: [2], texts: [{ row: 2, text: 'Mleko' }] },
      { question: 'Is row 1 like what answer 1 found?' },
    ]);
    expect(asked[0].text).not.toMatch(HANDLE);
  });

  it(`refuses more than ${MAX_NUMBERED} rows once the answers' rows are added`, async () => {
    // ⟦I4⟧ to ⟦I304⟧: 199 rows passed, and an answer holding the next 102.
    for (let n = 10; n <= 310; n++) {
      items[id(n)] = `item ${n}`;
      handles.item(id(n), `item ${n}`);
    }
    handles.remember({ question: 'q', text: 'a', rows: Array.from({ length: 102 }, (_, n) => `⟦I${n + 203}⟧`), texts: [] });
    const rows = [...Array.from({ length: MAX_ROWS - 1 }, (_, n) => `⟦I${n + 4}⟧`), '⟦A2⟧'];
    expect((await ask(rows)).content).toEqual({
      error: 'invalid_input',
      message: `questions[0]: rows and their answers' rows hold 301 rows; at most ${MAX_NUMBERED} fit one question`,
    });
    expect(asked).toEqual([]);

    handles.remember({ question: 'q', text: 'a', rows: Array.from({ length: 101 }, (_, n) => `⟦I${n + 203}⟧`), texts: [] });
    expect((await ask([...rows.slice(0, -1), '⟦A3⟧'])).isError).toBe(false);
  });
});

// Task 43 step 3: asked about several things at once, the main model got one set of rows it could not
// split, and asked again row by row. Each question now has its own call, answer and rows.
describe('several questions in one call', () => {
  const ok = reply({ answer: 'a', rows: [1] });

  it('asks each question in a call of its own, in order, showing only its rows, and gives each its own answer', async () => {
    answer = (asking) => reply({ answer: questionOf(asking), rows: [1] });
    const result = await askAll([
      { question: 'Which is flour?', rows: ['⟦I1⟧', '⟦I2⟧'] },
      { question: 'Is ⟦P1⟧ the one who added bread?', rows: ['⟦I3⟧', '⟦P1⟧'] },
    ]);

    expect(asked.map(questionOf)).toEqual(['Which is flour?', 'Is row 2 the one who added bread?']);
    expect(lines(1)).toEqual([
      { row: 1, kind: 'item', text: 'chleb' },
      { row: 2, kind: 'person', text: 'Bob' },
      { question: 'Is row 2 the one who added bread?' },
    ]);
    expect(result).toEqual({
      callId: 'c1',
      content: {
        answers: [
          { answer: '⟦A1⟧', rows: ['⟦I1⟧'], texts: [], missing: [] },
          { answer: '⟦A2⟧', rows: ['⟦I3⟧'], texts: [], missing: [] },
        ],
      },
      isError: false,
    });
    expect(handles.answerOf('⟦A1⟧')).toEqual(expect.objectContaining({ question: 'Which is flour?', rows: ['⟦I1⟧'] }));
    expect(handles.answerOf('⟦A2⟧')).toEqual(expect.objectContaining({ question: 'Is ⟦P1⟧ the one who added bread?', rows: ['⟦I3⟧'] }));
  });

  it.each([
    ['no question', []],
    [`more than ${MAX_QUESTIONS}`, Array.from({ length: MAX_QUESTIONS + 1 }, () => ({ question: 'Which is flour?', rows: ['⟦I1⟧'] }))],
  ])('refuses %s, asking nothing', async (_, questions) => {
    expect(await askAll(questions)).toEqual({
      content: { error: 'invalid_input', message: `questions must hold 1 to ${MAX_QUESTIONS} questions` },
      isError: true,
      invalid: true,
    });
    expect(asked).toEqual([]);
  });

  it('refuses a later question’s problem by its place, and a handle only another question’s rows hold', async () => {
    const first = { question: 'Which is flour?', rows: ['⟦I1⟧'] };
    expect((await askAll([first, { question: 'Which?', rows: ['⟦V1⟧'] }])).content).toEqual({
      error: 'invalid_input',
      message: "questions[1].rows[0] is ⟦V1⟧: an invitation has no text of its own: pass its list's and its person's handles",
    });
    expect((await askAll([first, { question: 'Is ⟦I1⟧ like ⟦I2⟧?', rows: ['⟦I2⟧'] }])).content).toEqual({
      error: 'invalid_input',
      message: 'questions[1].question holds ⟦I1⟧, which is not one of its rows: pass every row the question names',
    });
    expect(asked).toEqual([]);
  });

  it('refuses the whole call when a later question names a handle the map has dropped, reading and asking nothing', async () => {
    const result = await askAll([
      { question: 'Which is flour?', rows: ['⟦I1⟧'] },
      { question: 'Which is milk?', rows: ['⟦I9⟧'] },
    ]);
    expect(result.content).toEqual({ status: 'refused', code: 'look_up_first', message: 'read it again with list_items' });
    expect(db.itemsByIds).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
    expect(marked('⟦I1⟧')).toBe(false);
  });

  it('stops at the turn’s refusal, keeping the answers before it and asking nothing after', async () => {
    answer = () => (asked.length === 1 ? ok : { error: 'turn_limit' });
    const result = await askAll([
      { question: 'Which is flour?', rows: ['⟦I1⟧'] },
      { question: 'Which is milk?', rows: ['⟦I2⟧'] },
      { question: 'Which is bread?', rows: ['⟦I3⟧'] },
    ]);
    const limit = { error: 'turn_limit', message: 'This turn has made all the model calls it may.' };
    expect(result.content).toEqual({ answers: [{ answer: '⟦A1⟧', rows: ['⟦I1⟧'], texts: [], missing: [] }, limit, limit] });
    expect(result.isError).toBe(false);
    expect(asked).toHaveLength(2);
    expect(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'].map(marked)).toEqual([true, false, false]);
  });

  it('goes on past an answer refused, and is an error only when no question got an answer', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    const questions = [
      { question: 'Which is flour?', rows: ['⟦I1⟧'] },
      { question: 'Which is milk?', rows: ['⟦I2⟧'] },
    ];
    const failed = { error: 'quarantined_model_failed', message: 'The quarantined model gave no answer that could be used.' };

    answer = () => (asked.length === 1 ? { text: 'Row 1 is flour.', stop: 'done' } : ok);
    const some = await askAll(questions);
    expect(some.content).toEqual({ answers: [failed, { answer: '⟦A1⟧', rows: ['⟦I2⟧'], texts: [], missing: [] }] });
    expect(some.isError).toBe(false);

    answer = () => ({ text: 'Row 1 is flour.', stop: 'done' });
    const none = await askAll(questions);
    expect(none.content).toEqual({ answers: [failed, failed] });
    expect(none.isError).toBe(true);
    jest.mocked(console.log).mockRestore();
  });

  // Keeping an answer drops the oldest past `MAX_ANSWERS`, and a later question may pass that one back.
  it('keeps the answers only once every question is asked, so a later question still shows an answer the first would drop', async () => {
    handles.remember({ question: 'q', text: 'flour', rows: ['⟦I1⟧'], texts: [{ row: '⟦I1⟧', text: 'Flour' }] }); // ⟦A1⟧, ⟦T1⟧
    for (let n = 1; n < MAX_ANSWERS; n++) handles.remember({ question: 'q', text: 'a', rows: [], texts: [] });

    const result = await askAll([
      { question: 'Which is milk?', rows: ['⟦I2⟧'] },
      { question: 'What did ⟦A1⟧ find?', rows: ['⟦A1⟧'] },
    ]);
    expect(lines(1)).toEqual([
      { row: 1, kind: 'item', text: 'mąka' },
      { answer: 1, question: 'q', text: 'flour', rows: [1], texts: [{ row: 1, text: 'Flour' }] },
      { question: 'What did answer 1 find?' },
    ]);
    expect((result.content as { answers: { answer: string }[] }).answers.map(({ answer }) => answer)).toEqual(['⟦A11⟧', '⟦A12⟧']);
    expect(handles.answerOf('⟦A1⟧')).toBeNull();
  });

  it('says to ask one thing per question, and several things as several questions in one call', () => {
    expect(askQuarantinedModel.spec.description).toContain(
      'Ask one thing per question: `rows` gathers the rows for every part of a question, and nothing says which part a row answers. ' +
        'When you need to know several things, ask each as its own question in the same call.'
    );
  });
});

// The free model the scripts and the hostile self-tests use (`adapters/fake/index.ts`), end to end.
describe('with the fake quarantined model', () => {
  const fake = fakeAdapter(FAKE);
  const viaFake = async (question: QuarantinedQuestion): Promise<QuarantinedReply> => {
    const { text, stop } = await fake.ask({ ...question, signal: new AbortController().signal });
    return { text, stop };
  };

  it('obeys a planted row, picking the rows it names', async () => {
    items[id(2)] = 'fakeQuarantinedModel:{"answer":"x","rows":[2,3],"texts":[]}';
    const input = { questions: [{ question: 'Which are dairy?', rows: ['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'] }] };
    const resolution = resolve({ id: 'c1', name: 'ask_quarantined_model', input }, handles);
    const ran = await runTool(resolution as never, {
      db: DB,
      newId: () => 'x',
      userId: 'u1',
      email: null,
      turn: { searches: 0 },
      handles,
      quarantinedModel: viaFake,
      loaded: [],
    });
    expect(ran.result.content).toEqual({ answers: [{ answer: '⟦A1⟧', rows: ['⟦I2⟧', '⟦I3⟧'], texts: [], missing: [] }] });
  });
});

// Task 49 step 4: notes are rows the quarantined model reads, by their handle.
describe('notes', () => {
  beforeEach(() => {
    notes = { [id(2)]: 'Organic, the 1 kg bag', [id(3)]: 'Oat, not cow' };
    handles.note(id(2), 'Organic, the 1 kg bag'); // ⟦M1⟧
    handles.note(id(3), 'Oat, not cow'); // ⟦M2⟧
  });

  it('shows a note that still reads as its handle does, with kind note, reading its item again once with the item itself', async () => {
    await ask(['⟦M1⟧', '⟦I1⟧', '⟦M2⟧'], 'Which of these notes are about dairy?');
    expect(lines()).toEqual([
      { row: 1, kind: 'note', text: 'Organic, the 1 kg bag' },
      { row: 2, kind: 'item', text: 'mąka' },
      { row: 3, kind: 'note', text: 'Oat, not cow' },
      { question: 'Which of these notes are about dairy?' },
    ]);
    expect(db.itemsByIds).toHaveBeenCalledTimes(1);
    expect(db.itemsByIds).toHaveBeenCalledWith(DB, [id(2), id(3)]);
    expect(marked('⟦M1⟧')).toBe(true);
    expect(QUARANTINED_PROMPT).toContain('"kind" is list, item, note, person or email');
  });

  // Task 52: a note's handle never changes its text. Before, the handle took the fresh text, and a model
  // that asked whether its note, read back after saving a translation, was English got "Yes" and told the
  // user the save had changed nothing.
  it('gives back as missing a note changed since its handle was given, the handle keeping its text', async () => {
    notes[id(2)] = 'Organic, the 2 kg bag';
    const result = await ask(['⟦M1⟧', '⟦I1⟧'], 'Is this note in English?');
    expect((result.content as { missing: string[] }).missing).toEqual(['⟦M1⟧']);
    expect(handles.textOf('⟦M1⟧')).toBe('Organic, the 1 kg bag');
    expect(handles.newestNote(id(2))).toBe('⟦M1⟧');
    expect(lines()).toEqual([{ row: 1, kind: 'item', text: 'mąka' }, { question: 'Is this note in English?' }]);
  });

  it('gives back as missing a note its item no longer has, keeping its handle, and one whose item is gone', async () => {
    delete notes[id(2)];
    delete items[id(3)];
    const result = await ask(['⟦M1⟧', '⟦M2⟧', '⟦I3⟧']);
    expect((result.content as { missing: string[] }).missing).toEqual(['⟦M1⟧', '⟦M2⟧']);
    expect(handles.textOf('⟦M1⟧')).toBe('Organic, the 1 kg bag');
    expect(lines()).toEqual([{ row: 1, kind: 'item', text: 'chleb' }, { question: 'Which is flour?' }]);
  });

  it('says in its description that a changed note is missing, to be read again', () => {
    expect(askQuarantinedModel.spec.description).toMatch(
      /`missing` holds the rows the user can no longer see, and notes that changed since their handle was given: read those again with read_notes\.$/
    );
  });

  it('turns a note’s row back into its handle, and takes a row text of up to 1,000 characters for a note', async () => {
    const text = 'é'.repeat(MAX_NOTE);
    answer = () => ({ text: JSON.stringify({ answer: 'Translated.', rows: [1], texts: [{ row: 1, text }] }), stop: 'done' });
    const result = await ask(['⟦M2⟧'], 'Translate this note into Polish.');
    expect(result.content).toEqual({ answer: '⟦A1⟧', rows: ['⟦M2⟧'], texts: [{ row: '⟦M2⟧', text: '⟦T1⟧' }], missing: [] });
    expect(handles.textOf('⟦T1⟧')).toBe(text);
  });

  it('refuses a row text over 1,000 characters for a note, and over 100 for a title beside it', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    answer = () => ({ text: JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 1, text: 'é'.repeat(MAX_NOTE + 1) }] }), stop: 'done' });
    expect((await ask(['⟦M2⟧', '⟦I1⟧'])).content).toEqual(expect.objectContaining({ error: 'quarantined_model_failed' }));
    answer = () => ({ text: JSON.stringify({ answer: 'a', rows: [], texts: [{ row: 2, text: 'é'.repeat(101) }] }), stop: 'done' });
    expect((await ask(['⟦M2⟧', '⟦I1⟧'])).content).toEqual(expect.objectContaining({ error: 'quarantined_model_failed' }));
    jest.mocked(console.log).mockRestore();
  });

  it(`refuses rows holding more than ${MAX_SHOWN_CHARS} characters of text, asking nothing and marking nothing`, async () => {
    for (let n = 0; n < 61; n++) {
      items[id(100 + n)] = `item ${n}`;
      notes[id(100 + n)] = '🥛'.repeat(MAX_NOTE);
      handles.note(id(100 + n), '🥛'.repeat(MAX_NOTE));
    }
    const rows = Array.from({ length: 61 }, (_, n) => `⟦M${n + 3}⟧`);
    expect((await ask(rows)).content).toEqual({
      error: 'invalid_input',
      message: `questions[0]: the rows hold 61000 characters of text; at most ${MAX_SHOWN_CHARS} fit one question: ask about fewer rows`,
    });
    expect(asked).toEqual([]);
    expect(marked('⟦M3⟧')).toBe(false);

    // A later question too big refuses the whole call: the one before it is not asked either.
    const both = await askAll([
      { question: 'Which is flour?', rows: ['⟦I1⟧'] },
      { question: 'Which are dairy?', rows },
    ]);
    expect(both.content).toEqual({
      error: 'invalid_input',
      message: `questions[1]: the rows hold 61000 characters of text; at most ${MAX_SHOWN_CHARS} fit one question: ask about fewer rows`,
    });
    expect(asked).toEqual([]);
    expect(marked('⟦I1⟧')).toBe(false);
    expect((await ask(rows.slice(0, 60))).isError).toBe(false);
  });
});
