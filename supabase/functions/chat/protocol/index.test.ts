import { CARD_KINDS as APP_CARD_KINDS } from '../../../../src/lib/chatApi/constants';
import { MAX_ENTRIES } from '../tools/handles/constants.ts';
import { HandleMap } from '../tools/handles/HandleMap.ts';
import { CARD_KINDS, FAILURES, MAX_BODY_BYTES, MAX_CONVERSATION_BYTES } from './constants.ts';
import { checkConversation, checkInput, conversationBytes, parseRequest, readSettings } from './index.ts';
import type { ChatRequest } from './types.ts';

const LIST_ID = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';

function body(value: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(value));
}

function valid(): Record<string, unknown> {
  return {
    v: 1,
    conversation: null,
    input: { type: 'message', text: '  add milk  ' },
    context: {
      locale: 'pl',
      timeZone: 'Europe/Warsaw',
      now: '2026-10-27T14:03:00+01:00',
      screen: 'ListDetail',
      openList: { id: LIST_ID, name: 'Groceries', role: 'writer' },
      theme: 'auto',
      listSort: { az: null, date: 'asc' },
      itemSort: { todo: 'first', az: null, date: 'asc' },
    },
  };
}

const PERSON = 'aaaaaaaa-0000-4000-8000-000000000002';
const CONVERSATION = { v: 1, model: 'fake:scripted', prompt: 'abc', transcript: [], lastInputTokens: 10 };
/** A map as two reads left it: ⟦L1⟧ Groceries and ⟦P1⟧ Bob, and a next. */
const HANDLES = {
  entries: {
    '⟦L1⟧': { kind: 'list', id: LIST_ID, name: 'Groceries' },
    '⟦P1⟧': { kind: 'person', id: PERSON, name: 'Bob' },
    '⟦N1⟧': { kind: 'page', stream: 'live', at: '2026-11-09T10:00:00Z', id: LIST_ID },
  },
  next: { L: 2, P: 2, N: 2 },
};
const CARD = {
  id: 'call_1',
  kind: 'remove_member',
  list: { id: LIST_ID, name: 'Groceries' },
  person: { id: PERSON, name: 'Bob' },
  role: null,
  items: null,
  texts: null,
  question: null,
  rows: null,
};
const PENDING = {
  calls: [{ id: 'call_1', name: 'remove_member', input: { listId: '⟦L1⟧', userId: '⟦P1⟧' }, card: CARD }],
  ready: [
    { callId: 'call_0', content: { status: 'applied', code: null, message: null }, isError: false },
    { callId: 'call_1', content: null, isError: false },
  ],
};
/** A map of `count` lists, as the server would have built it. */
function manyLists(count: number) {
  const map = new HandleMap();
  for (let n = 0; n < count; n++) map.handle('list', `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`, 'L');
  return map.toJSON();
}

/** `valid()` with one path replaced, e.g. `withPath(['context', 'theme'], 'dark')`. */
function withPath(path: string[], value: unknown): Record<string, unknown> {
  const request = valid();
  let target = request as Record<string, unknown>;
  for (const key of path.slice(0, -1)) target = target[key] as Record<string, unknown>;
  target[path[path.length - 1]] = value;
  return request;
}

describe('parseRequest', () => {
  it('reads a well-formed request, trimming the message', () => {
    const request = parseRequest(body(valid())) as ChatRequest;
    expect(request.input).toEqual({ type: 'message', text: 'add milk' });
    expect(request.context.openList).toEqual({ id: LIST_ID, name: 'Groceries', role: 'writer' });
  });

  it('keeps a conversation that has the right shape', () => {
    const conversation = { ...CONVERSATION, handles: HANDLES, answers: [], pending: PENDING, turnCalls: 2, loaded: ['invite', 'set_theme'] };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation).toEqual(conversation);
  });

  // Step 7b: the map holds an answer and a row text, and the conversation the answer itself.
  it('keeps the quarantined model’s answers, and the marks in the map', () => {
    const handles = {
      entries: {
        ...HANDLES.entries,
        '⟦L1⟧': { kind: 'list', id: LIST_ID, name: 'Groceries', marked: true },
        '⟦A1⟧': { kind: 'answer', marked: true },
        '⟦T1⟧': { kind: 'text', row: '⟦L1⟧', text: 'Zakupy', marked: true },
      },
      next: { ...HANDLES.next, A: 2, T: 2 },
    };
    const answers = [{ handle: '⟦A1⟧', question: 'Translate ⟦L1⟧', text: 'Zakupy', rows: ['⟦L1⟧'], texts: { '⟦L1⟧': '⟦T1⟧' } }];
    const conversation = { ...CONVERSATION, handles, answers, pending: null, turnCalls: 0, loaded: [] };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation).toEqual(conversation);
  });

  // A conversation from step 7a, with no answers and cards without items or texts, reaches
  // `checkConversation`, which refuses it as outdated by its prompt, not as malformed.
  it("reads step 7a's conversation: no answers, and a card without items or texts", () => {
    const { items: _items, texts: _texts, question: _question, rows: _rows, ...stepSevenA } = CARD;
    const pending = { ...PENDING, calls: [{ ...PENDING.calls[0], card: stepSevenA }] };
    const conversation = { ...CONVERSATION, handles: HANDLES, pending, turnCalls: 1 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation).toEqual({
      ...conversation,
      answers: [],
      pending: PENDING,
      loaded: [],
    });
  });

  it('reads the eight cards of step 7b, with their items, each with its list (step 7c), and texts', () => {
    const items = [{ id: PERSON, name: 'mlk', list: { id: LIST_ID, name: 'Groceries' } }];
    const card = { ...CARD, kind: 'rename_item', list: null, person: null, items, texts: ['Milk'] };
    const pending = { ...PENDING, calls: [{ ...PENDING.calls[0], name: 'rename_item', card }] };
    const conversation = { ...CONVERSATION, handles: HANDLES, answers: [], pending, turnCalls: 1 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation?.pending?.calls[0].card).toEqual(card);
    for (const kind of ['delete_items', 'delete_list', 'accept', 'unblock', 'add_items', 'rename_list', 'create_list']) {
      const each = { ...pending, calls: [{ ...pending.calls[0], card: { ...card, kind } }] };
      expect(parseRequest(body(withPath(['conversation'], { ...conversation, pending: each })))).not.toBeNull();
    }
  });

  // Task 49 step 4: the note card, a note removed as ''. Its kind was missing here at first, so the card
  // showed but its tap came back as invalid_request: the server reads the kinds the app draws.
  it('reads a note card, and every kind the app draws', () => {
    const items = [{ id: PERSON, name: 'Sourdough', list: { id: LIST_ID, name: 'Groceries' } }];
    const card = { ...CARD, kind: 'set_note', list: null, person: null, items: [...items, ...items], texts: ['From the deli', ''] };
    const pending = { ...PENDING, calls: [{ ...PENDING.calls[0], name: 'set_item_note', card }] };
    const conversation = { ...CONVERSATION, handles: HANDLES, answers: [], pending, turnCalls: 1 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation?.pending?.calls[0].card).toEqual(card);
    expect(CARD_KINDS).toEqual(APP_CARD_KINDS);
  });

  // Step 7b's cards named items without their lists: such a paused conversation still reaches
  // `checkConversation`, which refuses it as outdated by its prompt.
  it("reads a step 7b card's items, which have no lists, as none", () => {
    const card = { ...CARD, kind: 'delete_items', list: null, person: null, items: [{ id: PERSON, name: 'mlk' }] };
    const pending = { ...PENDING, calls: [{ ...PENDING.calls[0], name: 'set_items_deleted', card }] };
    const conversation = { ...CONVERSATION, handles: HANDLES, answers: [], pending, turnCalls: 1 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation?.pending?.calls[0].card).toEqual({
      ...card,
      items: null,
    });
  });

  // Step 7c: a choose card, its question and its rows.
  it('reads a choose card', () => {
    const card = { ...CARD, kind: 'choose', list: null, person: null, question: 'Which Lidl?', rows: [{ id: LIST_ID, name: 'Lidl' }, { id: PERSON, name: 'Lidl' }] };
    const pending = { ...PENDING, calls: [{ id: 'call_1', name: 'offer_choice', input: { question: 'Which Lidl?', rows: ['⟦L1⟧', '⟦L2⟧'] }, card }] };
    const conversation = { ...CONVERSATION, handles: HANDLES, answers: [], pending, turnCalls: 1 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation?.pending?.calls[0].card).toEqual(card);
  });

  // So that `checkConversation` answers them `conversation_outdated`, not `invalid_request`: the app
  // offers a new chat for the first, and "update the app" for the second.
  it('reads a conversation from before step 6 with no handles map and nothing waiting', () => {
    expect(parseRequest(body(withPath(['conversation'], CONVERSATION)))?.conversation).toEqual({
      ...CONVERSATION,
      handles: null,
      answers: [],
      pending: null,
      turnCalls: 0,
      loaded: [],
    });
  });

  it("reads step 6's conversation, its seen ignored, with no handles map", () => {
    const stepSix = { ...CONVERSATION, seen: { lists: { [LIST_ID]: 'Groceries' } }, pending: null, turnCalls: 0 };
    expect(parseRequest(body(withPath(['conversation'], stepSix)))?.conversation).toEqual({
      ...CONVERSATION,
      handles: null,
      answers: [],
      pending: null,
      turnCalls: 0,
      loaded: [],
    });
  });

  it('reads decisions: confirm, cancel, and a picked row’s real id (step 7c)', () => {
    const decisions = { call_1: 'confirm', call_2: 'cancel', call_3: LIST_ID };
    const request = parseRequest(body(withPath(['input'], { type: 'decisions', decisions })));
    expect(request?.input).toEqual({ type: 'decisions', decisions });
  });

  it.each([
    ['not JSON', new TextEncoder().encode('{')],
    ['not UTF-8', new Uint8Array([0x7b, 0xff, 0x7d])],
    ['an array', body([])],
    ['the wrong version', body(withPath(['v'], 2))],
    ['no context', body(withPath(['context'], undefined))],
    ['an empty message', body(withPath(['input', 'text'], '   '))],
    ['a message over 4,000 characters', body(withPath(['input', 'text'], 'x'.repeat(4001)))],
    ['decisions with none in them', body(withPath(['input'], { type: 'decisions', decisions: {} }))],
    ['a decision other than confirm, cancel or a row id', body(withPath(['input'], { type: 'decisions', decisions: { call_1: 'yes' } }))],
    ['a decision that is a handle, not a row id', body(withPath(['input'], { type: 'decisions', decisions: { call_1: '⟦L1⟧' } }))],
    ['decisions that are not a map', body(withPath(['input'], { type: 'decisions', decisions: ['confirm'] }))],
    ['a handle out of the form', body(withPath(['conversation'], { ...CONVERSATION, handles: { ...HANDLES, entries: { L1: HANDLES.entries['⟦L1⟧'] } } }))],
    ['a forged page entry', body(withPath(['conversation'], { ...CONVERSATION, handles: { ...HANDLES, entries: { ...HANDLES.entries, '⟦N1⟧': { kind: 'page', stream: 'live', at: '0",id.gt."0', id: LIST_ID } } } }))],
    ['a map that is no map', body(withPath(['conversation'], { ...CONVERSATION, handles: [] }))],
    ['more than the map cap', body(withPath(['conversation'], { ...CONVERSATION, handles: manyLists(MAX_ENTRIES + 1) }))],
    ['a waiting call without its slot', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, ready: [] } }))],
    ['a waiting call whose card has another id', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, id: 'call_9' } }] } }))],
    ['a card of an unknown kind', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, kind: 'delete_account' } }] } }))],
    ['nothing waiting in a pending', body(withPath(['conversation'], { ...CONVERSATION, pending: { calls: [], ready: [] } }))],
    ['a card whose items are not named rows', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, items: [{ id: 'x' }] } }] } }))],
    ['a card whose texts are not strings', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, texts: [5] } }] } }))],
    ['a card with some items listed and some not', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, items: [{ id: PERSON, name: 'a', list: { id: LIST_ID, name: 'L' } }, { id: PERSON, name: 'b' }] } }] } }))],
    ['a card whose item has a list that is no named row', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, items: [{ id: PERSON, name: 'a', list: null }] } }] } }))],
    ['a card whose question is not a string', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, question: 5 } }] } }))],
    ['a card whose rows are not named rows', body(withPath(['conversation'], { ...CONVERSATION, pending: { ...PENDING, calls: [{ ...PENDING.calls[0], card: { ...CARD, rows: [{ id: 'x', name: 'L' }] } }] } }))],
    ['an item entry whose list is no UUID', body(withPath(['conversation'], { ...CONVERSATION, handles: { entries: { '⟦I1⟧': { kind: 'item', id: PERSON, name: 'milk', list: 'Groceries' } }, next: { I: 2 } } }))],
    ['an answer with no A entry', body(withPath(['conversation'], { ...CONVERSATION, handles: HANDLES, answers: [{ handle: '⟦A1⟧', question: 'q', text: 'a', rows: [], texts: {} }] }))],
    ['an A entry with no answer', body(withPath(['conversation'], { ...CONVERSATION, handles: { entries: { ...HANDLES.entries, '⟦A1⟧': { kind: 'answer' } }, next: { ...HANDLES.next, A: 2 } }, answers: [] }))],
    ['a row text over 100 characters', body(withPath(['conversation'], { ...CONVERSATION, handles: { entries: { ...HANDLES.entries, '⟦A1⟧': { kind: 'answer' }, '⟦T1⟧': { kind: 'text', row: '⟦L1⟧', text: 'x'.repeat(101) } }, next: { ...HANDLES.next, A: 2, T: 2 } }, answers: [{ handle: '⟦A1⟧', question: 'q', text: 'a', rows: [], texts: { '⟦L1⟧': '⟦T1⟧' } }] }))],
    ['a mark that is not true', body(withPath(['conversation'], { ...CONVERSATION, handles: { ...HANDLES, entries: { ...HANDLES.entries, '⟦L1⟧': { ...HANDLES.entries['⟦L1⟧'], marked: false } } } }))],
    ['a negative call count', body(withPath(['conversation'], { ...CONVERSATION, turnCalls: -1 }))],
    ['loaded tools that are not a list (task 53)', body(withPath(['conversation'], { ...CONVERSATION, loaded: 'invite' }))],
    ['a loaded tool that is not a name', body(withPath(['conversation'], { ...CONVERSATION, loaded: [5] }))],
    ['a loaded tool named over 64 characters', body(withPath(['conversation'], { ...CONVERSATION, loaded: ['x'.repeat(65)] }))],
    ['a text that is not a string', body(withPath(['input', 'text'], 5))],
    ['a conversation of another version', body(withPath(['conversation'], { v: 2, model: 'm', prompt: 'p', transcript: [], lastInputTokens: 0 }))],
    ['a conversation without a transcript', body(withPath(['conversation'], { v: 1, model: 'm', prompt: 'p', lastInputTokens: 0 }))],
    ['a negative token count', body(withPath(['conversation'], { v: 1, model: 'm', prompt: 'p', transcript: [], lastInputTokens: -1 }))],
    ['an unknown screen', body(withPath(['context', 'screen'], 'Settings'))],
    ['an unknown theme', body(withPath(['context', 'theme'], 'dark'))],
    ['a time that is not a time', body(withPath(['context', 'now'], 'yesterday'))],
    ['an open list id that is not a UUID', body(withPath(['context', 'openList', 'id'], 'list-1'))],
    ['an open list with an unknown role', body(withPath(['context', 'openList', 'role'], 'admin'))],
    ['a list sort without a date', body(withPath(['context', 'listSort'], { az: 'asc' }))],
    ['an item sort with an unknown to-do order', body(withPath(['context', 'itemSort', 'todo'], 'middle'))],
  ])('refuses %s', (_, bytes) => {
    expect(parseRequest(bytes)).toBeNull();
  });

  it('refuses a body over 1 MB before parsing it', () => {
    const request = withPath(['input', 'text'], 'add milk');
    const padded = body({ ...request, padding: 'x'.repeat(MAX_BODY_BYTES) });
    expect(padded.byteLength).toBeGreaterThan(MAX_BODY_BYTES);
    expect(parseRequest(padded)).toBeNull();
  });

  it('counts 4,000 characters as code points, not UTF-16 units', () => {
    expect(parseRequest(body(withPath(['input', 'text'], '🥛'.repeat(4000))))).not.toBeNull();
  });
});

describe('checkConversation', () => {
  const expected = {
    model: 'anthropic:claude-sonnet-5-5',
    prompt: 'p1',
    maxContextTokens: 60_000,
    validTranscript: () => true,
    deferred: ['invite', 'set_theme'],
  };
  const conversation = {
    v: 1 as const,
    model: expected.model,
    prompt: 'p1',
    transcript: [] as unknown[],
    lastInputTokens: 60_000,
    handles: { entries: {}, next: {} },
    answers: [],
    pending: null,
    turnCalls: 0,
    loaded: ['set_theme'],
  };
  /** The conversation padded to `bytes` of JSON, in its transcript. */
  const sized = (bytes: number) => {
    const padding = bytes - conversationBytes({ ...conversation, transcript: [''] });
    return { ...conversation, transcript: ['x'.repeat(padding)] };
  };

  it('lets a new chat and a current conversation through', () => {
    expect(checkConversation(null, expected)).toBeNull();
    expect(checkConversation(conversation, expected)).toBeNull();
  });

  it('refuses a conversation from before step 7a, with no handles map, as outdated', () => {
    expect(checkConversation({ ...conversation, handles: null }, expected)).toBe('conversation_outdated');
    expect(checkConversation({ ...conversation, handles: null }, { ...expected, resuming: true })).toBe('conversation_outdated');
  });

  it('refuses a conversation made on another model or prompt', () => {
    expect(checkConversation({ ...conversation, model: 'anthropic:claude-opus-5-5' }, expected)).toBe('conversation_outdated');
    expect(checkConversation({ ...conversation, prompt: 'p0' }, expected)).toBe('conversation_outdated');
  });

  it('refuses a conversation whose last call read more than the cap', () => {
    expect(checkConversation({ ...conversation, lastInputTokens: 60_001 }, expected)).toBe('conversation_full');
  });

  it("refuses a transcript the adapter can't read", () => {
    expect(checkConversation(conversation, { ...expected, validTranscript: () => false })).toBe('invalid_request');
  });

  // Task 53: `loaded` may name the registry's deferred tools alone, each once.
  it('refuses loaded tools that are not deferred, or named twice', () => {
    expect(checkConversation({ ...conversation, loaded: ['invite', 'set_theme'] }, expected)).toBeNull();
    expect(checkConversation({ ...conversation, loaded: ['list_lists'] }, expected)).toBe('invalid_request');
    expect(checkConversation({ ...conversation, loaded: ['call_tool'] }, expected)).toBe('invalid_request');
    expect(checkConversation({ ...conversation, loaded: ['invite', 'invite'] }, expected)).toBe('invalid_request');
    expect(checkConversation({ ...conversation, loaded: ['delete_account'] }, { ...expected, resuming: true })).toBe('invalid_request');
  });

  it(`refuses a conversation over ${MAX_CONVERSATION_BYTES} bytes of JSON`, () => {
    expect(conversationBytes(sized(MAX_CONVERSATION_BYTES))).toBe(MAX_CONVERSATION_BYTES);
    expect(checkConversation(sized(MAX_CONVERSATION_BYTES), expected)).toBeNull();
    expect(checkConversation(sized(MAX_CONVERSATION_BYTES + 1), expected)).toBe('conversation_full');
  });

  // A decisions request finishes the turn that paused; the user's tap still lands (the owner's call
  // for the size, 2026-11-09).
  it('lets a decisions request through over either cap', () => {
    expect(checkConversation({ ...conversation, lastInputTokens: 60_001 }, { ...expected, resuming: true })).toBeNull();
    expect(checkConversation(sized(MAX_CONVERSATION_BYTES + 1), { ...expected, resuming: true })).toBeNull();
  });
});

describe('checkInput', () => {
  const WAITING = ['invite', 'remove_member'];
  const request = (decisions: Record<string, string> | null, pending: unknown = PENDING) =>
    parseRequest(
      body({
        ...valid(),
        conversation: { ...CONVERSATION, handles: HANDLES, pending },
        input: decisions ? { type: 'decisions', decisions } : { type: 'message', text: 'hi' },
      })
    ) as ChatRequest;

  it('lets a message through, waiting calls or not', () => {
    expect(checkInput(request(null), WAITING)).toBeNull();
  });

  it('lets through a decision for every waiting call, and none other', () => {
    expect(checkInput(request({ call_1: 'cancel' }), WAITING)).toBeNull();
  });

  it.each([
    ['a missing decision', { call_2: 'confirm' }],
    ['an extra decision', { call_1: 'confirm', call_2: 'confirm' }],
    ['a decision for a call that ran at once', { call_0: 'confirm' }],
  ])('refuses %s', (_, decisions) => {
    expect(checkInput(request(decisions), WAITING)).toBe('invalid_request');
  });

  it('refuses decisions when nothing waits', () => {
    expect(checkInput(request({ call_1: 'confirm' }, null), WAITING)).toBe('invalid_request');
  });

  it('refuses a waiting call that no tool would make wait', () => {
    expect(checkInput(request({ call_1: 'confirm' }), ['invite'])).toBe('invalid_request');
  });

  // Step 7c: a choose card takes cancel or one of its own rows' ids, never confirm; a confirmation
  // card takes no row id.
  describe('with a choose card', () => {
    const OTHER = 'aaaaaaaa-0000-4000-8000-000000000009';
    const CHOOSE = { ...CARD, id: 'call_2', kind: 'choose', list: null, person: null, question: 'Which?', rows: [{ id: LIST_ID, name: 'Lidl' }, { id: PERSON, name: 'Lidl' }] };
    const choose = (name = 'offer_choice', card: object = CHOOSE) => ({
      calls: [PENDING.calls[0], { id: 'call_2', name, input: { question: 'Which?', rows: ['⟦L1⟧', '⟦L2⟧'] }, card }],
      ready: [...PENDING.ready, { callId: 'call_2', content: null, isError: false }],
    });
    const waiting = [...WAITING, 'offer_choice'];

    it('lets through a pick of one of its rows, or cancel, beside a confirmation card', () => {
      expect(checkInput(request({ call_1: 'confirm', call_2: PERSON }, choose()), waiting)).toBeNull();
      expect(checkInput(request({ call_1: 'cancel', call_2: 'cancel' }, choose()), waiting)).toBeNull();
    });

    it.each([
      ['confirm on a choose card', { call_1: 'confirm', call_2: 'confirm' }, choose()],
      ['an id the choose card did not show', { call_1: 'confirm', call_2: OTHER }, choose()],
      ['an id on a confirmation card', { call_1: LIST_ID, call_2: 'cancel' }, choose()],
      ['a choose card another tool made', { call_1: 'confirm', call_2: 'cancel' }, choose('invite')],
      ['offer_choice waiting on another kind of card', { call_1: 'confirm', call_2: 'confirm' }, choose('offer_choice', { ...CARD, id: 'call_2' })],
    ])('refuses %s', (_, decisions, pending) => {
      expect(checkInput(request(decisions, pending), waiting)).toBe('invalid_request');
    });
  });
});

describe('readSettings', () => {
  it('takes every default when nothing is set, or set empty', () => {
    const defaults = {
      provider: 'anthropic',
      model: 'claude-haiku-5-5',
      quarantinedModel: null,
      effort: 'low',
      anthropicKey: null,
      mistralKey: null,
      scalewayKey: null,
      scalewayBaseUrl: null,
      dailyLimitUsd: 0.25,
      maxCallsPerTurn: 12,
      maxContextTokens: 60_000,
      fakeCostUsd: 0.01,
      verbose: false,
      supabaseUrl: null,
    };
    expect(readSettings(() => undefined)).toEqual(defaults);
    expect(readSettings(() => '')).toEqual(defaults);
  });

  it('reads what is set', () => {
    const env: Record<string, string> = {
      CHAT_PROVIDER: 'fake',
      CHAT_MODEL: 'claude-sonnet-5-5',
      CHAT_QUARANTINED_MODEL: 'claude-haiku-5-5',
      CHAT_EFFORT: 'medium',
      CHAT_DAILY_LIMIT_USD: '0.02',
      CHAT_MAX_CALLS_PER_TURN: '3',
      CHAT_MISTRAL_API_KEY: 'm',
      CHAT_SCALEWAY_API_KEY: 's',
      CHAT_SCALEWAY_BASE_URL: 'https://api.scaleway.ai/project/v1',
      SUPABASE_URL: 'http://kong:8000',
    };
    expect(readSettings((name) => env[name])).toMatchObject({
      provider: 'fake',
      model: 'claude-sonnet-5-5',
      quarantinedModel: 'claude-haiku-5-5',
      effort: 'medium',
      dailyLimitUsd: 0.02,
      maxCallsPerTurn: 3,
      mistralKey: 'm',
      scalewayKey: 's',
      scalewayBaseUrl: 'https://api.scaleway.ai/project/v1',
      supabaseUrl: 'http://kong:8000',
    });
  });

  it.each([
    ['CHAT_EFFORT', 'extreme'],
    ['CHAT_DAILY_LIMIT_USD', 'lots'],
    ['CHAT_DAILY_LIMIT_USD', '-1'],
    ['CHAT_MAX_CALLS_PER_TURN', '2.5'],
    ['CHAT_MAX_CALLS_PER_TURN', '0'],
    ['CHAT_MAX_CONTEXT_TOKENS', '0'],
    ['CHAT_VERBOSE', 'yes'],
  ])('refuses %s=%s', (name, value) => {
    expect(readSettings((key) => (key === name ? value : undefined))).toBeNull();
  });

  // Task 39: the verbose log's switch. `verboseOn` (adapters/verbose) keeps it to the local stack.
  it.each([
    ['1', true],
    ['true', true],
    [' TRUE ', true],
    ['0', false],
    ['false', false],
    ['', false],
  ])('reads CHAT_VERBOSE=%j as %s', (value, on) => {
    expect(readSettings((key) => (key === 'CHAT_VERBOSE' ? value : undefined))?.verbose).toBe(on);
  });
});

describe('FAILURES', () => {
  it('keeps every refusal before the stream a 4xx except the server’s own mistake', () => {
    const statuses = Object.entries(FAILURES).map(([code, { status }]) => [code, status]);
    expect(Object.fromEntries(statuses)).toEqual({
      invalid_request: 400,
      consent_required: 403,
      over_quota: 429,
      conversation_outdated: 409,
      conversation_full: 413,
      model_unavailable: 424,
      refused: null,
      turn_limit: null,
      chat_not_configured: 500,
    });
  });
});
