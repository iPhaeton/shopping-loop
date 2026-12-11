import { fetch } from 'expo/fetch';

import { localIso, streamChat } from './index';
import type { ChatEvent, ChatRequest } from './types';
import { supabase } from '../supabase';

jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));
jest.mock('../supabase', () => ({
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY: 'anon-key',
  supabase: { auth: { getSession: jest.fn() } },
}));

const mockFetch = jest.mocked(fetch);
const getSession = jest.mocked(supabase.auth.getSession);
const encoder = new TextEncoder();

const REQUEST: ChatRequest = {
  conversation: null,
  input: { type: 'message', text: 'add milk' },
  context: {
    locale: 'en',
    timeZone: 'Europe/Warsaw',
    now: '2026-10-30T12:00:00+01:00',
    screen: 'Lists',
    openList: null,
    theme: 'auto',
    listSort: { az: null, date: 'asc' },
    itemSort: null,
  },
};

const REVOKED = 'this device has been signed out';

/** A 200 answer whose body arrives in `chunks`, then ends — or fails, when a chunk is an `Error`. */
function streamed(chunks: (string | Error)[]) {
  let index = 0;
  const reader = {
    read: jest.fn(async () => {
      if (index >= chunks.length) return { done: true, value: undefined };
      const chunk = chunks[index++];
      if (chunk instanceof Error) throw chunk;
      return { done: false, value: encoder.encode(chunk) };
    }),
    cancel: jest.fn(async () => undefined),
  };
  return { status: 200, text: jest.fn(), body: { getReader: () => reader }, reader };
}

function refusedWith(status: number, body: string) {
  return { status, text: async () => body, body: null };
}

const frame = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

const DONE = { conversation: { v: 1, transcript: [] }, wrote: true, usage: { todayUsd: 0.02, limitUsd: 0.25 } };

async function run(signal = new AbortController().signal) {
  const events: ChatEvent[] = [];
  const outcome = await streamChat(REQUEST, { onEvent: (event) => events.push(event), signal });
  return { events, outcome };
}

beforeEach(() => {
  mockFetch.mockReset();
  getSession.mockResolvedValue({ data: { session: { access_token: 'token-1' } }, error: null } as never);
});

it('posts the message to the chat function with the session token and the public key', async () => {
  mockFetch.mockResolvedValue(streamed([frame('done', DONE)]) as never);

  await run();

  const [url, init] = mockFetch.mock.calls[0];
  expect(url).toBe('http://127.0.0.1:54321/functions/v1/chat');
  expect(init?.method).toBe('POST');
  expect(init?.headers).toEqual(
    expect.objectContaining({ Authorization: 'Bearer token-1', apikey: 'anon-key', 'Content-Type': 'application/json' })
  );
  expect(JSON.parse(init?.body as string)).toEqual({
    v: 1,
    conversation: null,
    input: { type: 'message', text: 'add milk' },
    context: REQUEST.context,
  });
});

it('hands over text, status and action events in order, and ends with done', async () => {
  mockFetch.mockResolvedValue(
    streamed([
      frame('text', { delta: 'Hel' }) + ': ping\n\n',
      frame('text', { delta: 'lo' }) + frame('status', { tool: 'set_theme' }).slice(0, 9),
      frame('status', { tool: 'set_theme' }).slice(9),
      frame('action', { id: 'c1', name: 'set_theme', args: { theme: 'night' } }),
      frame('done', DONE),
    ]) as never
  );

  const { events, outcome } = await run();

  expect(events).toEqual([
    { type: 'text', delta: 'Hel' },
    { type: 'text', delta: 'lo' },
    { type: 'status', tool: 'set_theme' },
    { type: 'action', id: 'c1', name: 'set_theme', args: { theme: 'night' } },
  ]);
  expect(outcome).toEqual({ kind: 'done', ...DONE, error: null });
});

it('keeps an error that came before done with the outcome', async () => {
  mockFetch.mockResolvedValue(
    streamed([frame('error', { code: 'turn_limit', message: 'That took too many steps.' }), frame('done', DONE)]) as never
  );

  const { outcome } = await run();

  expect(outcome).toEqual(
    expect.objectContaining({
      kind: 'done',
      error: { code: 'turn_limit', message: 'That took too many steps.', sessionRevoked: false },
    })
  );
});

it('sends decisions as they are given (step 6)', async () => {
  mockFetch.mockResolvedValue(streamed([frame('done', DONE)]) as never);

  const decisions = { c1: 'confirm', c2: 'cancel' } as const;
  await streamChat({ ...REQUEST, input: { type: 'decisions', decisions } }, { onEvent: () => {}, signal: new AbortController().signal });

  expect(JSON.parse(mockFetch.mock.calls[0][1]?.body as string).input).toEqual({ type: 'decisions', decisions });
});

const CARD = {
  id: 'c1',
  kind: 'remove_member',
  list: { id: 'l1', name: 'Groceries' },
  person: { id: 'p1', name: 'Bob' },
  role: null,
  items: null,
  texts: null,
  question: null,
  rows: null,
};

it('hands over the cards of a confirm, and each outcome (step 6)', async () => {
  mockFetch.mockResolvedValue(
    streamed([
      frame('outcome', { id: 'c0', status: 'refused', code: '22023', message: 'they already have this list' }),
      frame('confirm', { calls: [CARD, { ...CARD, id: 'c2', kind: 'leave_list', person: null }] }),
      frame('done', DONE),
    ]) as never
  );

  const { events } = await run();

  expect(events).toEqual([
    { type: 'outcome', id: 'c0', outcome: { status: 'refused', code: '22023', message: 'they already have this list' } },
    { type: 'confirm', cards: [CARD, { ...CARD, id: 'c2', kind: 'leave_list', person: null }] },
  ]);
});

// Step 6's server sent no `items`, `texts`, `question` or `rows`: they read as null.
it("reads a card without step 7c's fields", async () => {
  const { items: _items, texts: _texts, question: _question, rows: _rows, ...stepSix } = CARD;
  mockFetch.mockResolvedValue(streamed([frame('confirm', { calls: [stepSix] }), frame('done', DONE)]) as never);

  const { events } = await run();

  expect(events).toEqual([{ type: 'confirm', cards: [CARD] }]);
});

// Step 7c: step 7b's eight kinds and the choose card, each with what it shows.
describe('the cards of step 7c', () => {
  const GROCERIES = { id: 'l1', name: 'Groceries' };
  const BBQ = { id: 'l2', name: 'Weekend BBQ' };
  const blank = { ...CARD, list: null, person: null };
  const ITEMS = [
    { id: 'i1', name: 'kefirr', list: GROCERIES },
    { id: 'i2', name: 'mlko', list: BBQ },
  ];
  const DRAWN = [
    { ...blank, id: 'c1', kind: 'delete_items', items: ITEMS },
    { ...blank, id: 'c2', kind: 'rename_item', items: ITEMS, texts: ['Kefir', 'Mleko'] },
    { ...blank, id: 'c3', kind: 'add_items', list: GROCERIES, texts: ['Milk', 'Eggs'] },
    { ...blank, id: 'c4', kind: 'rename_list', list: GROCERIES, texts: ['Shopping'] },
    { ...blank, id: 'c5', kind: 'create_list', texts: ['Mushroom risotto'] },
    { ...blank, id: 'c6', kind: 'accept', list: BBQ, person: { id: 'p2', name: 'Maya' } },
    { ...blank, id: 'c7', kind: 'unblock', person: { id: 'p3', name: 'Sam' } },
    { ...blank, id: 'c8', kind: 'delete_list', list: BBQ },
    { ...blank, id: 'c9', kind: 'choose', question: 'Which Lidl?', rows: [{ id: 'l3', name: 'Lidl' }, { id: 'l4', name: 'Lidl' }] },
    // Task 49 step 4: a note set and a note removed, `''`.
    { ...blank, id: 'c10', kind: 'set_note', items: ITEMS, texts: ['From the deli\nthe aged one', ''] },
    // Task 56 step 2's five.
    { ...blank, id: 'c11', kind: 'tick_items', items: ITEMS },
    { ...blank, id: 'c12', kind: 'untick_items', items: ITEMS },
    { ...blank, id: 'c13', kind: 'restore_items', items: ITEMS },
    { ...blank, id: 'c14', kind: 'restore_list', list: BBQ },
    { ...blank, id: 'c15', kind: 'decline', list: BBQ, person: { id: 'p2', name: 'Maya' } },
  ];

  it('reads each kind with its items, each with its list, its texts, and a choose card’s question and rows', async () => {
    mockFetch.mockResolvedValue(streamed([frame('confirm', { calls: DRAWN }), frame('done', DONE)]) as never);

    const { events } = await run();

    expect(events).toEqual([{ type: 'confirm', cards: DRAWN }]);
  });

  it.each([
    ['delete_items without items', { ...blank, kind: 'delete_items' }],
    ['an item without its list', { ...blank, kind: 'delete_items', items: [{ id: 'i1', name: 'kefirr' }] }],
    ['a rename whose items and texts differ in number', { ...blank, kind: 'rename_item', items: ITEMS, texts: ['Kefir'] }],
    ['a note card whose items and texts differ in number', { ...blank, kind: 'set_note', items: ITEMS, texts: ['From the deli'] }],
    ['a note card without items', { ...blank, kind: 'set_note', texts: [''] }],
    ['add_items without a list', { ...blank, kind: 'add_items', texts: ['Milk'] }],
    ['rename_list without its new name', { ...blank, kind: 'rename_list', list: GROCERIES }],
    ['create_list without its name', { ...blank, kind: 'create_list' }],
    ['accept without its person', { ...blank, kind: 'accept', list: BBQ }],
    ['unblock without its person', { ...blank, kind: 'unblock' }],
    ['delete_list without its list', { ...blank, kind: 'delete_list' }],
    ['tick_items without items', { ...blank, kind: 'tick_items' }],
    ['untick_items with none', { ...blank, kind: 'untick_items', items: [] }],
    ['restore_items without items', { ...blank, kind: 'restore_items' }],
    ['restore_list without its list', { ...blank, kind: 'restore_list' }],
    ['decline without its person', { ...blank, kind: 'decline', list: BBQ }],
    ['a choose card without rows', { ...blank, kind: 'choose', question: 'Which?' }],
    ['a choose card without its question', { ...blank, kind: 'choose', rows: [{ id: 'l3', name: 'Lidl' }] }],
    ['texts that are not text', { ...blank, kind: 'create_list', texts: [5] }],
  ])('passes on %s as unexpected', async (_, card) => {
    mockFetch.mockResolvedValue(streamed([frame('confirm', { calls: [card] }), frame('done', DONE)]) as never);

    const { events } = await run();

    expect(events).toEqual([{ type: 'unexpected', event: 'confirm' }]);
  });

  it("hands over a batch's counts with its outcome", async () => {
    mockFetch.mockResolvedValue(
      streamed([
        frame('outcome', { id: 'c1', status: 'partly_applied', code: null, message: null, counts: { done: 1, total: 2 } }),
        frame('outcome', { id: 'c2', status: 'chosen', code: null, message: null }),
        frame('done', DONE),
      ]) as never
    );

    const { events } = await run();

    expect(events).toEqual([
      { type: 'outcome', id: 'c1', outcome: { status: 'partly_applied', code: null, message: null, counts: { done: 1, total: 2 } } },
      { type: 'outcome', id: 'c2', outcome: { status: 'chosen', code: null, message: null } },
    ]);
  });
});

it.each([
  ['a kind it does not know', { ...CARD, kind: 'delete_account' }],
  ['a person without a name', { ...CARD, person: { id: 'p1' } }],
  ['a role outside the three', { ...CARD, role: 'admin' }],
])('passes on a confirm holding %s as unexpected', async (_, card) => {
  mockFetch.mockResolvedValue(streamed([frame('confirm', { calls: [CARD, card] }), frame('done', DONE)]) as never);

  const { events } = await run();

  expect(events).toEqual([{ type: 'unexpected', event: 'confirm' }]);
});

it('passes on an event it does not handle', async () => {
  mockFetch.mockResolvedValue(streamed([frame('card', { id: 'k1' }), frame('done', DONE)]) as never);

  const { events } = await run();

  expect(events).toEqual([{ type: 'unexpected', event: 'card' }]);
});

describe('a refusal before the stream', () => {
  it.each([
    [400, 'invalid_request', false],
    [403, 'consent_required', false],
    [409, 'conversation_outdated', false],
    [413, 'conversation_full', false],
    [424, 'model_unavailable', false],
    [429, 'over_quota', false],
    [500, 'chat_not_configured', true],
  ])('reads a %i with its code %s, retryable %s', async (status, code, retryable) => {
    mockFetch.mockResolvedValue(refusedWith(status, JSON.stringify({ code, message: 'words' })) as never);

    const { outcome } = await run();

    expect(outcome).toEqual({
      kind: 'refused',
      status,
      retryable,
      error: { code, message: 'words', sessionRevoked: false },
    });
  });

  it('reads a gateway error with no JSON as retryable, with no code', async () => {
    mockFetch.mockResolvedValue(refusedWith(502, '<html>Bad Gateway</html>') as never);

    const { outcome } = await run();

    expect(outcome).toEqual(
      expect.objectContaining({ kind: 'refused', status: 502, retryable: true, error: expect.objectContaining({ code: null }) })
    );
  });

  it('reads no answer at all as retryable, status 0', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));

    const { outcome } = await run();

    expect(outcome).toEqual(expect.objectContaining({ kind: 'refused', status: 0, retryable: true }));
  });

  it('marks a revoked session from the raw text', async () => {
    mockFetch.mockResolvedValue(refusedWith(403, JSON.stringify({ code: '42501', message: REVOKED })) as never);

    const { outcome } = await run();

    expect(outcome).toEqual(
      expect.objectContaining({ kind: 'refused', error: { code: '42501', message: REVOKED, sessionRevoked: true } })
    );
  });

  it('does not mark another 42501 as revoked', async () => {
    mockFetch.mockResolvedValue(refusedWith(403, JSON.stringify({ code: '42501', message: 'something else' })) as never);

    const { outcome } = await run();

    expect(outcome).toEqual(expect.objectContaining({ error: expect.objectContaining({ sessionRevoked: false }) }));
  });

  it('sends nothing without a session', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null } as never);

    const { outcome } = await run();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(outcome).toEqual(expect.objectContaining({ kind: 'refused', retryable: false }));
  });
});

describe('inside the stream', () => {
  it('ends failed, revoked, on a 42501 error with no done', async () => {
    mockFetch.mockResolvedValue(
      streamed([frame('text', { delta: 'Done' }), frame('error', { code: '42501', message: REVOKED })]) as never
    );

    const { outcome } = await run();

    expect(outcome).toEqual({ kind: 'failed', error: { code: '42501', message: REVOKED, sessionRevoked: true } });
  });

  it('ends interrupted when the stream stops early, with no error', async () => {
    mockFetch.mockResolvedValue(streamed([frame('text', { delta: 'Half' }), 'event: te']) as never);

    const { events, outcome } = await run();

    expect(events).toEqual([{ type: 'text', delta: 'Half' }]);
    expect(outcome).toEqual({ kind: 'interrupted' });
  });

  it('ends interrupted when the connection drops mid-stream', async () => {
    mockFetch.mockResolvedValue(streamed([frame('text', { delta: 'Half' }), new TypeError('network')]) as never);

    const { outcome } = await run();

    expect(outcome).toEqual({ kind: 'interrupted' });
  });

  it('ends interrupted on an abort, and cancels the read', async () => {
    const controller = new AbortController();
    const response = streamed([frame('text', { delta: 'Half' })]);
    response.reader.read.mockImplementationOnce(async () => ({ done: false, value: encoder.encode(frame('text', { delta: 'Half' })) }));
    response.reader.read.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('aborted')));
        })
    );
    mockFetch.mockResolvedValue(response as never);

    const pending = run(controller.signal);
    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.abort();
    const { outcome } = await pending;

    expect(outcome).toEqual({ kind: 'interrupted' });
    expect(response.reader.cancel).toHaveBeenCalled();
  });

  it('ends interrupted when aborted before any answer', async () => {
    const controller = new AbortController();
    mockFetch.mockImplementation(async () => {
      controller.abort();
      throw new Error('AbortError');
    });

    const { outcome } = await run(controller.signal);

    expect(outcome).toEqual({ kind: 'interrupted' });
  });
});

it('writes the local time with its offset', () => {
  const text = localIso(new Date(2026, 9, 30, 9, 5, 7));
  expect(text).toMatch(/^2026-10-30T09:05:07[+-]\d\d:\d\d$/);
  expect(new Date(text).getTime()).toBe(new Date(2026, 9, 30, 9, 5, 7).getTime());
});
