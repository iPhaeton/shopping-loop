import { aloneCases, foreignIds, logOf, mibOf, searched, unreachable } from './parallel.mjs';

describe('unreachable', () => {
  it("reads Kong's own 5xx answers as the function's container gone", () => {
    expect(unreachable(503, '{"message":"name resolution failed"}')).toBe(true);
    expect(unreachable(502, '{\n  "message":"An invalid response was received from the upstream server"\n}')).toBe(true);
    expect(unreachable(503, '')).toBe(true);
  });

  it("never reads the function's own answer so, whatever its status", () => {
    expect(unreachable(500, '{"code":"chat_not_configured","message":"…"}')).toBe(false);
    expect(unreachable(429, '{"message":"rate limited"}')).toBe(false);
    expect(unreachable(400, '{"code":"invalid_request"}')).toBe(false);
  });
});

describe('mibOf', () => {
  it("reads docker stats' memory in MiB", () => {
    expect(mibOf('914.2MiB')).toBeCloseTo(914.2);
    expect(mibOf('1.5GiB')).toBe(1536);
    expect(mibOf('512KiB')).toBe(0.5);
    expect(mibOf('0B')).toBe(0);
    expect(mibOf('--')).toBeNull();
  });
});

describe('aloneCases', () => {
  const cases = [
    { id: 'people-invite-en', fake: [[[{ calls: [{ name: 'find_people', input: {} }] }]]] },
    { id: 'items-left-en', fake: [[[{ calls: [{ name: 'list_items', input: {} }] }]]] },
    { id: 'people-leave-en' },
  ];
  const paid = { fake: false };
  const store = [
    { invocation: paid, line: { case: 'people-leave-en', record: { calls: ['list_lists', 'find_people (invalid)'] } } },
    { invocation: paid, line: { case: 'items-left-en', record: { calls: ['list_lists', 'list_items'] } } },
    // A fake run's search is its script's, which a paid run never repeats.
    { invocation: { fake: true }, line: { case: 'items-left-en', record: { calls: ['find_people'] } } },
    { invocation: paid, line: { case: 'not-selected-en', record: { calls: ['find_people'] } } },
  ];

  it("on a paid run, holds the cases whose stored paid runs ever searched for people, valid or not", () => {
    expect([...aloneCases(cases, store, false)]).toEqual(['people-leave-en']);
  });

  it('on the fake provider, holds the cases whose scripts search', () => {
    expect([...aloneCases(cases, store, true)]).toEqual(['people-invite-en']);
  });

  it('reads a record with no calls as no search', () => {
    expect(searched({})).toBe(false);
    expect(searched({ calls: ['find_people'] })).toBe(true);
  });
});

describe('logOf', () => {
  const usage = (label: string, n: number, user: string | null) =>
    `2026-11-18T10:00:0${n}Z ${label} ${n}: anthropic:claude-haiku-5-5 stop=tools in=1${n} out=2${n} cache_read=3${n} ` +
    `cache_write=4${n} cost_micros=5${n} ms=6${n}${user ? ` user=${user}` : ''}`;
  const log = [
    usage('chat call', 1, 'aaa'),
    usage('chat call', 1, 'bbb'),
    usage('chat quarantined call', 2, 'aaa'),
    usage('chat call', 3, 'aaa'),
    'chat quarantined: model_unavailable user=bbb',
    'chat quarantined: answer refused (too long)',
    '2026-11-18T10:00:09Z chat anthropic: 429 rate_limit_error: slow down (request req_1)',
    'chat turn: done calls=3 wrote=false cost_micros=1 kept_handles=0 ms=900 user=aaa',
  ].join('\n');

  it("keeps only this user's calls, the quarantined model's apart", () => {
    const { usage: calls, quarantined } = logOf(log, 'aaa', true);
    expect(calls.map((call) => call.in)).toEqual([11, 13]);
    expect(calls[0]).toEqual({ stop: 'tools', in: 11, out: 21, cacheRead: 31, cacheWrite: 41, micros: 51, ms: 61 });
    expect(quarantined.map((call) => call.in)).toEqual([12]);
  });

  it("drops another user's notes, and marks one with no user when others run meanwhile", () => {
    expect(logOf(log, 'aaa', true).notes).toEqual([
      '(any worker) chat quarantined: answer refused (too long)',
      '(any worker) chat anthropic: 429 rate_limit_error: slow down (request req_1)',
    ]);
    expect(logOf(log, 'bbb', false).notes).toEqual([
      'chat quarantined: model_unavailable',
      'chat quarantined: answer refused (too long)',
      'chat anthropic: 429 rate_limit_error: slow down (request req_1)',
    ]);
  });

  it('reads no call from a line without a user, which no local run writes', () => {
    expect(logOf(usage('chat call', 1, null), 'aaa', false).usage).toEqual([]);
  });
});

describe('foreignIds', () => {
  const snapshot = (over: object = {}) => ({
    lists: [],
    members: [{ list: 'l1', user: 'a', role: 'owner' }],
    items: [],
    invitations: [{ id: 'v1', list: 'l1', inviter: 'a', invitee: 'b', role: 'writer', status: 'pending', suppressed: false }],
    notifications: [{ id: 'n1', to: 'b', kind: 'invited', list: 'l1', read: false }],
    blocks: [],
    names: [{ id: 'a', name: 'Anna Test' }],
    ...over,
  });

  it('finds nothing in a snapshot of the worker’s own accounts, or a missing one', () => {
    expect(foreignIds([snapshot(), null, snapshot()], ['a', 'b', 'c', 'd'])).toEqual([]);
  });

  it("names another worker's account behind an invitation or a block, once", () => {
    const touched = snapshot({
      invitations: [{ id: 'v2', list: 'x1', inviter: 'a2', invitee: 'c', role: 'reader', status: 'pending', suppressed: false }],
      blocks: [{ by: 'a2', of: 'c' }],
    });
    expect(foreignIds([snapshot(), touched], ['a', 'b', 'c', 'd'])).toEqual(['a2']);
  });
});
