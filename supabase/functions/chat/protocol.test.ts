import { checkConversation, FAILURES, MAX_BODY_BYTES, parseRequest, readSettings, type ChatRequest } from './protocol.ts';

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
    const conversation = { v: 1, model: 'fake:scripted', prompt: 'abc', transcript: [], lastInputTokens: 10 };
    expect(parseRequest(body(withPath(['conversation'], conversation)))?.conversation).toEqual(conversation);
  });

  it.each([
    ['not JSON', new TextEncoder().encode('{')],
    ['not UTF-8', new Uint8Array([0x7b, 0xff, 0x7d])],
    ['an array', body([])],
    ['the wrong version', body(withPath(['v'], 2))],
    ['no context', body(withPath(['context'], undefined))],
    ['an empty message', body(withPath(['input', 'text'], '   '))],
    ['a message over 4,000 characters', body(withPath(['input', 'text'], 'x'.repeat(4001)))],
    ['a decisions input (step 6)', body(withPath(['input'], { type: 'decisions', decisions: {} }))],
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
  const expected = { model: 'anthropic:claude-sonnet-5-5', prompt: 'p1', maxContextTokens: 60_000, validTranscript: () => true };
  const conversation = { v: 1 as const, model: expected.model, prompt: 'p1', transcript: [], lastInputTokens: 60_000 };

  it('lets a new chat and a current conversation through', () => {
    expect(checkConversation(null, expected)).toBeNull();
    expect(checkConversation(conversation, expected)).toBeNull();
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
});

describe('readSettings', () => {
  it('takes every default when nothing is set, or set empty', () => {
    const defaults = {
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
      effort: 'low',
      anthropicKey: null,
      mistralKey: null,
      scalewayKey: null,
      scalewayBaseUrl: null,
      dailyLimitUsd: 0.25,
      maxCallsPerTurn: 8,
      maxContextTokens: 60_000,
      fakeCostUsd: 0.01,
      supabaseUrl: null,
    };
    expect(readSettings(() => undefined)).toEqual(defaults);
    expect(readSettings(() => '')).toEqual(defaults);
  });

  it('reads what is set', () => {
    const env: Record<string, string> = {
      CHAT_PROVIDER: 'fake',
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
  ])('refuses %s=%s', (name, value) => {
    expect(readSettings((key) => (key === name ? value : undefined))).toBeNull();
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
