import { fakeAdapter } from '../adapters/fake/index.ts';
import { ModelFailure } from '../adapters/index.ts';
import type { Add, ModelAdapter, Stop, ToolCall } from '../adapters/types.ts';
import { readSettings } from '../protocol/index.ts';
import type { ChatEvent, ChatRequest, Conversation } from '../protocol/types.ts';
import { cardFor, problemOf, runTool as registryTool } from '../tools/index.ts';
import { SessionRevoked } from '../tools/outcome/index.ts';
import { admit, runTurn } from './index.ts';
import type { RunTool, UsageStore } from './types.ts';

const SETTINGS = readSettings((name) => ({ CHAT_PROVIDER: 'fake', SUPABASE_URL: 'http://kong:8000' })[name])!;

/** Today's spend, kept in memory, as `ai_usage` keeps it. */
function memoryUsage(start = 0) {
  const recorded: { turn: boolean; costMicros: number }[] = [];
  let total = start;
  const usage: UsageStore = {
    today: async () => total,
    record: async (_, call) => {
      recorded.push(call);
      total += call.costMicros;
      return total;
    },
  };
  return { usage, recorded };
}

function request(
  input: ChatRequest['input'],
  conversation: Conversation | null = null,
  openList: ChatRequest['context']['openList'] = null
): ChatRequest {
  return {
    v: 1,
    conversation,
    input,
    context: {
      locale: 'en',
      timeZone: 'UTC',
      now: '2026-10-27T12:00:00Z',
      screen: 'Lists',
      openList,
      theme: 'auto',
      listSort: { az: null, date: 'asc' },
      itemSort: null,
    },
  };
}

function fakeCalls(...names: string[]) {
  return JSON.stringify({ fake: names.map((name) => ({ name, input: {} })) });
}

/** A tool runner whose every call answers with its own name, and writes when `writes` says so. */
function tools(writes = false) {
  return jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async (call) => ({
    result: { callId: call.id, content: { ran: call.name }, isError: false },
    wrote: writes,
  }));
}

/** A conversation as the server hands it back, from the fields a test cares about. */
function conversationOf(fields: Partial<Conversation> & { transcript: unknown[] }): Conversation {
  return { v: 1, model: 'scripted:test', prompt: 'p1', lastInputTokens: 0, seen: {}, pending: null, turnCalls: 0, ...fields };
}

async function turn(options: {
  adapter?: ModelAdapter;
  text?: string;
  decisions?: Record<string, 'confirm' | 'cancel'>;
  openList?: ChatRequest['context']['openList'];
  conversation?: Conversation | null;
  runTool?: RunTool;
  cardFor?: typeof cardFor;
  isInvalid?: (call: ToolCall) => boolean;
  usage?: UsageStore;
  limitMicros?: number;
  maxCalls?: number;
  todayMicros?: number;
  signal?: AbortSignal;
}) {
  const events: ChatEvent[] = [];
  const logs: string[] = [];
  await runTurn({
    adapter: options.adapter ?? fakeAdapter(SETTINGS, async () => {}),
    system: 'system',
    tools: [],
    runTool: options.runTool ?? tools(),
    cardFor: options.cardFor ?? (() => null),
    isInvalid: options.isInvalid ?? (() => false),
    usage: options.usage ?? memoryUsage().usage,
    userId: 'u1',
    prompt: 'p1',
    limitMicros: options.limitMicros ?? 250_000,
    maxCalls: options.maxCalls ?? 8,
    todayMicros: options.todayMicros ?? 0,
    request: request(
      options.decisions ? { type: 'decisions', decisions: options.decisions } : { type: 'message', text: options.text ?? 'hello' },
      options.conversation ?? null,
      options.openList ?? null
    ),
    emit: (event) => events.push(event),
    signal: options.signal ?? new AbortController().signal,
    now: () => 0,
    log: (line) => logs.push(line),
  });
  const done = events.find((event) => event.type === 'done');
  return { events, logs, done: done?.type === 'done' ? done.data : undefined };
}

type Answer = { stop: Stop; calls?: ToolCall[]; text?: string } | Error;

/** A model that answers from a script, one entry per call, keeping a plain list as its transcript. */
function scripted(script: Answer[]) {
  const seen: Add[][] = [];
  const adapter: ModelAdapter = {
    id: 'scripted:test',
    append: (transcript, add) => [...transcript, ...add],
    validateTranscript: () => true,
    async call({ transcript, add, onText }) {
      seen.push(add);
      const answer = script[seen.length - 1];
      if (answer instanceof Error) throw answer;
      if (answer.text) onText(answer.text);
      const grown = [...transcript, ...add];
      return {
        transcript: answer.stop === 'refused' ? grown : [...grown, { assistant: seen.length }],
        calls: answer.calls ?? [],
        stop: answer.stop,
        usage: { input: 100, output: 10, cacheRead: 0, cacheWrite: 0, costMicros: 1_000 },
      };
    },
  };
  return { adapter, seen };
}

const ONE_CALL: Answer = { stop: 'tools', calls: [{ id: 'c1', name: 'list_lists', input: {} }] };

describe('runTurn', () => {
  it('streams a text-only answer and ends with done', async () => {
    const { usage, recorded } = memoryUsage();
    const { events, done } = await turn({ text: 'hello', usage });

    expect(events.map((event) => event.type)).toEqual(['text', 'done']);
    expect(events[0]).toEqual({ type: 'text', data: { delta: 'Fake echo: hello' } });
    expect(done).toEqual({
      conversation: {
        v: 1,
        model: 'fake:scripted',
        prompt: 'p1',
        transcript: [
          { role: 'user', text: 'hello' },
          { role: 'context', text: expect.stringContaining('From the app:') },
          { role: 'assistant', text: 'Fake echo: hello', calls: [] },
        ],
        lastInputTokens: 0,
        seen: {},
        pending: null,
        turnCalls: 0,
      },
      wrote: false,
      usage: { todayUsd: 0.01, limitUsd: 0.25 },
    });
    expect(recorded).toEqual([expect.objectContaining({ turn: true, costMicros: 10_000 })]);
  });

  it('runs one tool round: status, results, and the text of both calls joined by a blank line', async () => {
    const runTool = tools();
    const { usage, recorded } = memoryUsage();
    const { events, done } = await turn({ text: fakeCalls('list_lists'), runTool, usage });

    expect(events.slice(0, -1)).toEqual([
      { type: 'text', data: { delta: 'Fake: calling list_lists' } },
      { type: 'status', data: { tool: 'list_lists' } },
      { type: 'text', data: { delta: '\n\n' } },
      { type: 'text', data: { delta: 'Fake results: [{"ran":"list_lists"}]' } },
    ]);
    expect(runTool).toHaveBeenCalledTimes(1);
    expect(recorded.map(({ turn }) => turn)).toEqual([true, false]);
    expect(done?.usage.todayUsd).toBe(0.02);
  });

  it('runs parallel calls in order and sends all their results back in one message', async () => {
    const runTool = tools();
    const { done } = await turn({ text: fakeCalls('list_lists', 'list_items'), runTool });

    expect(runTool.mock.calls.map(([call]) => call.name)).toEqual(['list_lists', 'list_items']);
    const results = (done?.conversation.transcript as { role: string; results?: unknown[] }[]).filter(
      ({ role }) => role === 'results'
    );
    expect(results).toHaveLength(1);
    expect(results[0].results).toHaveLength(2);
  });

  it('stops at the call cap with turn_limit, keeping the last results in the transcript', async () => {
    const { adapter, seen } = scripted([ONE_CALL, ONE_CALL, ONE_CALL, ONE_CALL]);
    const { events, done } = await turn({ adapter, maxCalls: 3 });

    expect(seen).toHaveLength(3);
    expect(events.slice(-2)).toEqual([
      { type: 'error', data: { code: 'turn_limit', message: 'That took too many steps. Try asking in smaller parts.' } },
      expect.objectContaining({ type: 'done' }),
    ]);
    const transcript = done?.conversation.transcript as Add[];
    expect(transcript[transcript.length - 1]).toEqual({
      kind: 'results',
      results: [{ callId: 'c1', content: { ran: 'list_lists' }, isError: false }],
    });
  });

  it('ends a refused first call with error, then done carrying the conversation as it came in', async () => {
    const conversation = conversationOf({ transcript: ['earlier'], lastInputTokens: 5 });
    const { adapter } = scripted([{ stop: 'refused', text: 'Partial' }]);
    const { events, done } = await turn({ adapter, conversation });

    expect(events.map((event) => event.type)).toEqual(['text', 'error', 'done']);
    expect(events[1]).toEqual({ type: 'error', data: { code: 'refused', message: "The assistant can't help with that." } });
    expect(done?.conversation.transcript).toEqual(['earlier']);
  });

  it('keeps the tool round before a refused later call, ending at its results', async () => {
    const { adapter } = scripted([ONE_CALL, { stop: 'refused' }]);
    const { done } = await turn({ adapter });

    const transcript = done?.conversation.transcript as unknown[];
    expect(transcript[transcript.length - 1]).toEqual(expect.objectContaining({ kind: 'results' }));
    expect(transcript).toHaveLength(4); // user, context, the first answer, the results
  });

  it('stops before the next call when the quota runs out mid-turn', async () => {
    const { usage } = memoryUsage(10_000);
    const runTool = tools();
    const { events, done } = await turn({ text: fakeCalls('list_lists'), usage, limitMicros: 20_000, todayMicros: 10_000, runTool });

    expect(runTool).toHaveBeenCalledTimes(1);
    expect(events.map((event) => event.type)).toEqual(['text', 'status', 'error', 'done']);
    expect(events[2]).toEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'over_quota' }) }));
    const transcript = done?.conversation.transcript as { role: string }[];
    expect(transcript[transcript.length - 1].role).toBe('results');
    expect(done?.usage).toEqual({ todayUsd: 0.02, limitUsd: 0.02 });
  });

  it('stops at once on a revoked session: error 42501, no done, no further call', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [{ id: 'c1', name: 'add_items', input: {} }, { id: 'c2', name: 'list_items', input: {} }] },
      { stop: 'done' },
    ]);
    const runTool = jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async () => {
      throw new SessionRevoked();
    });
    const { events, done } = await turn({ adapter, runTool });

    expect(done).toBeUndefined();
    expect(events[events.length - 1]).toEqual({
      type: 'error',
      data: { code: '42501', message: 'this device has been signed out' },
    });
    expect(runTool).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(1);
  });

  it('makes no further call once the client has gone', async () => {
    const controller = new AbortController();
    const { adapter, seen } = scripted([ONE_CALL, { stop: 'done' }]);
    const runTool = jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async (call) => {
      controller.abort();
      return { result: { callId: call.id, content: {}, isError: false }, wrote: true };
    });
    const { done, logs } = await turn({ adapter, runTool, signal: controller.signal });

    expect(seen).toHaveLength(1);
    expect(done).toBeUndefined();
    expect(logs[logs.length - 1]).toMatch(/^chat turn: aborted /);
  });

  it('reports wrote only when a write was applied', async () => {
    expect((await turn({ text: fakeCalls('add_items'), runTool: tools(false) })).done?.wrote).toBe(false);
    expect((await turn({ text: fakeCalls('add_items'), runTool: tools(true) })).done?.wrote).toBe(true);
  });

  it('ends a failed first call with its code, and the conversation as it came in', async () => {
    const { adapter } = scripted([new ModelFailure('model_unavailable')]);
    const { events, done } = await turn({ adapter });

    expect(events[0]).toEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'model_unavailable' }) }));
    expect(done?.conversation.transcript).toEqual([]);
  });

  it('ends the turn when a call cannot be counted, answering its calls as not run', async () => {
    const { adapter, seen } = scripted([ONE_CALL, { stop: 'done' }]);
    const usage: UsageStore = { today: async () => 0, record: async () => Promise.reject(new Error('down')) };
    const runTool = tools();
    const { events, done } = await turn({ adapter, usage, runTool });

    expect(seen).toHaveLength(1);
    expect(runTool).not.toHaveBeenCalled();
    expect(events[0]).toEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'model_unavailable' }) }));
    const transcript = done?.conversation.transcript as Add[];
    expect(transcript[transcript.length - 1]).toEqual({
      kind: 'results',
      results: [{ callId: 'c1', content: expect.objectContaining({ error: 'not_run' }), isError: true }],
    });
  });

  it('carries the last call’s input tokens, cached ones included', async () => {
    const { adapter } = scripted([{ stop: 'done' }]);
    expect((await turn({ adapter })).done?.conversation.lastInputTokens).toBe(100);
  });

  it('never logs the message text or what the tools returned', async () => {
    const { logs } = await turn({ text: JSON.stringify({ fake: [{ name: 'add_items', input: { titles: ['secret milk'] } }] }) });
    expect(logs.length).toBeGreaterThan(0);
    for (const line of logs) expect(line).not.toMatch(/secret|milk|ran/);
  });
});

describe('device actions', () => {
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });

  /** The real registry, over a database that applies every write or refuses it as `rpc` says. */
  function registry(rpc = jest.fn(async () => ({ data: null, error: null, status: 204 }))) {
    const context = {
      db: { rpc, from: jest.fn() } as never,
      newId: () => '11111111-2222-4333-8444-555555555555',
      userId: 'u1',
      email: null,
      turn: { searches: 0 },
    };
    return { runTool: (call: ToolCall) => registryTool(call, context), rpc };
  }

  it('sends each device action the moment its call runs, and the model goes on', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [at('c1', 'set_theme', { theme: 'night' }), at('c2', 'open_site_page', { page: 'terms' })] },
      { stop: 'done', text: 'Done.' },
    ]);
    const { events } = await turn({ adapter, runTool: registry().runTool });

    expect(events.slice(0, 4)).toEqual([
      { type: 'status', data: { tool: 'set_theme' } },
      { type: 'action', data: { id: 'c1', name: 'set_theme', args: { theme: 'night' } } },
      { type: 'status', data: { tool: 'open_site_page' } },
      { type: 'action', data: { id: 'c2', name: 'open_site_page', args: { page: 'terms' } } },
    ]);
    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual([
      {
        kind: 'results',
        results: [
          { callId: 'c1', content: { status: 'sent_to_device' }, isError: false },
          { callId: 'c2', content: { status: 'sent_to_device' }, isError: false },
        ],
      },
    ]);
  });

  // Step 6, request 6: the session tools are gone. A call to one is a call to no tool: an error
  // result the model reads, no action for the app, and the turn goes on.
  it.each(['sign_out', 'sign_out_everywhere', 'delete_account'])('%s gets unknown_tool, sends nothing, and the model goes on', async (name) => {
    const { adapter, seen } = scripted([{ stop: 'tools', calls: [at('c1', name, {})] }, { stop: 'done', text: 'On Account.' }]);
    const { events, done } = await turn({ adapter, runTool: registry().runTool, isInvalid: (call) => problemOf(call) !== null });

    expect(events.filter(({ type }) => type === 'action')).toEqual([]);
    expect(events[0]).toEqual({ type: 'status', data: { tool: name, invalid: true } });
    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual([
      {
        kind: 'results',
        results: [{ callId: 'c1', content: { error: 'unknown_tool', message: `There is no tool named ${name}.` }, isError: true }],
      },
    ]);
    expect(done?.wrote).toBe(false);
  });

  it('sends nothing for a device call the tool refuses, and marks its status invalid', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [at('c1', 'open_screen', { screen: 'Sharing', listId: null, showDeleted: null })] },
      { stop: 'done' },
    ]);
    const { events } = await turn({ adapter, runTool: registry().runTool, isInvalid: (call) => problemOf(call) !== null });

    expect(events[0]).toEqual({ type: 'status', data: { tool: 'open_screen', invalid: true } });
    expect(events.filter(({ type }) => type === 'action')).toEqual([]);
    expect(seen[1]).toEqual([
      { kind: 'results', results: [{ callId: 'c1', content: expect.objectContaining({ error: 'invalid_input' }), isError: true }] },
    ]);
  });
});

describe('invalid calls', () => {
  it('marks the status of a call to no known tool, or with a refused input, and of no other', async () => {
    const { adapter } = scripted([
      {
        stop: 'tools',
        calls: [
          { id: 'c1', name: 'set_theme', input: { theme: 'night' } },
          { id: 'c2', name: 'make_coffee', input: {} },
          { id: 'c3', name: 'set_theme', input: { theme: 'dusk' } },
          // Arguments a host returned as text that does not parse reach the loop as that text.
          { id: 'c4', name: 'set_theme', input: '{"theme": "night"' },
        ],
      },
      { stop: 'done' },
    ]);
    const { events } = await turn({ adapter, isInvalid: (call) => problemOf(call) !== null });

    expect(events.filter(({ type }) => type === 'status').map(({ data }) => data)).toEqual([
      { tool: 'set_theme' },
      { tool: 'make_coffee', invalid: true },
      { tool: 'set_theme', invalid: true },
      { tool: 'set_theme', invalid: true },
    ]);
  });
});

// Step 6: six calls wait for the user's tap, on the real registry over a database faked at `rpc`.
describe('confirmation cards', () => {
  const ME = 'u1';
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const BOB = 'aaaaaaaa-0000-4000-8000-000000000002';
  const SEEN = { lists: { [LIST]: 'Groceries' }, people: { [BOB]: 'Bob' } };
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const ADD = at('c1', 'add_items', { listId: LIST, titles: ['Milk'] });
  const INVITE = at('c2', 'invite', { listId: LIST, userId: BOB, role: 'reader' });
  const THEME = at('c3', 'set_theme', { theme: 'night' });
  const REMOVE = at('c4', 'remove_member', { listId: LIST, userId: BOB });
  const INVITE_CARD = {
    id: 'c2',
    kind: 'invite',
    list: { id: LIST, name: 'Groceries' },
    person: { id: BOB, name: 'Bob' },
    role: 'reader',
  };
  const REMOVE_CARD = { id: 'c4', kind: 'remove_member', list: { id: LIST, name: 'Groceries' }, person: { id: BOB, name: 'Bob' }, role: null };
  const APPLIED = { status: 'applied', code: null, message: null };

  /** Every write applied, unless `answers` names the function; `list_members_of` answers a roster. */
  function database(answers: Record<string, { data: unknown; error: unknown; status: number }> = {}) {
    const rpc = jest.fn(async (fn: string) => {
      if (answers[fn]) return answers[fn];
      if (fn === 'list_members_of') {
        return {
          data: [
            { user_id: ME, email: 'me@example.com', name: 'Anna', role: 'owner' },
            { user_id: BOB, email: 'bob@example.com', name: 'Bob', role: 'writer' },
          ],
          error: null,
          status: 200,
        };
      }
      if (fn === 'pending_invitations_of') return { data: [], error: null, status: 200 };
      return { data: null, error: null, status: 204 };
    });
    const context = {
      db: { rpc, from: jest.fn() } as never,
      newId: () => '11111111-2222-4333-8444-555555555555',
      userId: ME,
      email: null,
      turn: { searches: 0 },
    };
    return { runTool: (call: ToolCall) => registryTool(call, context), rpc };
  }

  const called = (rpc: jest.Mock, fn: string) => rpc.mock.calls.filter(([name]) => name === fn).length;

  /** Turn 1 pauses on `calls`; the returned conversation is what the app sends back. */
  async function paused(calls: ToolCall[], more: { seen?: object; maxCalls?: number } = {}) {
    const { adapter, seen } = scripted([{ stop: 'tools', calls }, { stop: 'done', text: 'Done.' }, { stop: 'done' }]);
    const db = database();
    const first = await turn({
      adapter,
      runTool: db.runTool,
      cardFor,
      conversation: conversationOf({ transcript: [], seen: more.seen ?? SEEN }),
      maxCalls: more.maxCalls,
    });
    return { adapter, seen, db, first };
  }

  it('runs the ready calls once, in order, and pauses the waiting ones as cards drawn from seen', async () => {
    const { seen, db, first } = await paused([ADD, INVITE, THEME, REMOVE]);

    expect(first.events.map(({ type }) => type)).toEqual(['status', 'status', 'status', 'action', 'status', 'confirm', 'done']);
    expect(first.events[5]).toEqual({ type: 'confirm', data: { calls: [INVITE_CARD, REMOVE_CARD] } });
    expect(seen).toHaveLength(1);
    expect(called(db.rpc, 'add_item')).toBe(1);
    expect(called(db.rpc, 'invite_to_list')).toBe(0);
    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(first.done?.wrote).toBe(true);

    const conversation = first.done!.conversation;
    expect(conversation.turnCalls).toBe(1);
    expect(conversation.pending).toEqual({
      calls: [
        { id: 'c2', name: 'invite', input: INVITE.input, card: INVITE_CARD },
        { id: 'c4', name: 'remove_member', input: REMOVE.input, card: REMOVE_CARD },
      ],
      ready: [
        { callId: 'c1', content: [expect.objectContaining({ title: 'Milk', status: 'applied' })], isError: false },
        { callId: 'c2', content: null, isError: false },
        { callId: 'c3', content: { status: 'sent_to_device' }, isError: false },
        { callId: 'c4', content: null, isError: false },
      ],
    });
    // The results wait in `pending`: the transcript ends at the message that made the calls.
    expect(conversation.transcript[conversation.transcript.length - 1]).toEqual({ assistant: 1 });
  });

  it('runs a confirmed call on the decisions, sends every result back in call order, and goes on', async () => {
    const { adapter, seen, db, first } = await paused([ADD, INVITE, THEME, REMOVE]);
    const { usage, recorded } = memoryUsage();
    const second = await turn({
      adapter,
      runTool: db.runTool,
      cardFor,
      usage,
      conversation: first.done!.conversation,
      decisions: { c2: 'confirm', c4: 'cancel' },
    });

    expect(second.events.slice(0, 2)).toEqual([
      { type: 'outcome', data: { id: 'c2', status: 'applied', code: null, message: null } },
      { type: 'outcome', data: { id: 'c4', status: 'cancelled', code: null, message: 'the user cancelled' } },
    ]);
    expect(called(db.rpc, 'invite_to_list')).toBe(1);
    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(called(db.rpc, 'add_item')).toBe(1);
    expect(seen[1]).toEqual([
      {
        kind: 'results',
        results: [
          first.done!.conversation.pending!.ready[0],
          { callId: 'c2', content: APPLIED, isError: false },
          { callId: 'c3', content: { status: 'sent_to_device' }, isError: false },
          { callId: 'c4', content: { status: 'cancelled', message: 'the user cancelled' }, isError: false },
        ],
      },
    ]);
    // The paused turn goes on: its call is no new turn.
    expect(recorded.map(({ turn }) => turn)).toEqual([false]);
    expect(second.done).toEqual(expect.objectContaining({ wrote: true }));
    expect(second.done?.conversation).toEqual(expect.objectContaining({ pending: null, turnCalls: 0 }));
  });

  it('cancels a waiting call without running it', async () => {
    const { adapter, db, first } = await paused([REMOVE]);
    const second = await turn({ adapter, runTool: db.runTool, cardFor, conversation: first.done!.conversation, decisions: { c4: 'cancel' } });

    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c4', status: 'cancelled', code: null, message: 'the user cancelled' } });
    expect(second.done?.wrote).toBe(false);
  });

  it("shows a confirmed call the database refuses as its refusal, in the card's outcome", async () => {
    const { adapter, first } = await paused([INVITE]);
    const refused = database({ invite_to_list: { data: null, error: { code: '22023', message: 'they already have this list' }, status: 400 } });
    const second = await turn({ adapter, runTool: refused.runTool, cardFor, conversation: first.done!.conversation, decisions: { c2: 'confirm' } });

    expect(second.events[0]).toEqual({
      type: 'outcome',
      data: { id: 'c2', status: 'refused', code: '22023', message: 'they already have this list' },
    });
    expect(second.done?.wrote).toBe(false);
  });

  it('answers a call whose ids are not in seen with look_up_first, and no card', async () => {
    const { adapter, seen } = scripted([{ stop: 'tools', calls: [INVITE] }, { stop: 'done' }]);
    const { events } = await turn({ adapter, runTool: database().runTool, cardFor });

    expect(events.map(({ type }) => type)).not.toContain('confirm');
    expect(seen[1]).toEqual([
      {
        kind: 'results',
        results: [{ callId: 'c2', content: { status: 'refused', code: 'look_up_first', message: 'look it up first with list_lists' }, isError: false }],
      },
    ]);
  });

  it("takes the open list's name from the app, and a read earlier in the message counts", async () => {
    const { adapter } = scripted([{ stop: 'tools', calls: [at('c1', 'list_members', { listId: LIST }), REMOVE] }]);
    const { events, done } = await turn({
      adapter,
      runTool: database().runTool,
      cardFor,
      openList: { id: LIST, name: 'Groceries', role: 'owner' },
    });

    expect(events.find(({ type }) => type === 'confirm')).toEqual({ type: 'confirm', data: { calls: [REMOVE_CARD] } });
    expect(done?.conversation.seen).toEqual({ lists: { [LIST]: 'Groceries' }, people: { [ME]: 'Anna', [BOB]: 'Bob' } });
  });

  it('cancels every waiting call when a message comes instead, before the message', async () => {
    const { adapter, seen, db, first } = await paused([INVITE, REMOVE]);
    const second = await turn({ adapter, runTool: db.runTool, cardFor, conversation: first.done!.conversation, text: 'never mind' });

    const instead = { status: 'cancelled', message: 'the user wrote something else instead' };
    expect(second.events.slice(0, 2)).toEqual([
      { type: 'outcome', data: { id: 'c2', status: 'cancelled', code: null, message: instead.message } },
      { type: 'outcome', data: { id: 'c4', status: 'cancelled', code: null, message: instead.message } },
    ]);
    expect(called(db.rpc, 'invite_to_list') + called(db.rpc, 'remove_member')).toBe(0);
    // The cancellations join the transcript before the new message, so every call keeps its result.
    expect(second.done?.conversation.transcript.slice(3, 5)).toEqual([
      {
        kind: 'results',
        results: [
          { callId: 'c2', content: instead, isError: false },
          { callId: 'c4', content: instead, isError: false },
        ],
      },
      { kind: 'user', text: 'never mind' },
    ]);
    expect(seen[1]).toEqual([expect.objectContaining({ kind: 'user' }), expect.objectContaining({ kind: 'context' })]);
  });

  it('still runs the decisions when the quota ran out, then stops before the next call', async () => {
    const { adapter, seen, db, first } = await paused([INVITE]);
    const second = await turn({
      adapter,
      runTool: db.runTool,
      cardFor,
      conversation: first.done!.conversation,
      decisions: { c2: 'confirm' },
      usage: memoryUsage(20_000).usage,
      todayMicros: 20_000,
      limitMicros: 20_000,
    });

    expect(called(db.rpc, 'invite_to_list')).toBe(1);
    expect(second.events.map(({ type }) => type)).toEqual(['outcome', 'error', 'done']);
    expect(second.events[1]).toEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'over_quota' }) }));
    expect(seen).toHaveLength(1);
    const transcript = second.done!.conversation.transcript as Add[];
    expect(transcript[transcript.length - 1]).toEqual({ kind: 'results', results: [{ callId: 'c2', content: APPLIED, isError: false }] });
  });

  it('counts the call cap across the pause', async () => {
    const { adapter, seen, db, first } = await paused([INVITE], { maxCalls: 1 });
    const second = await turn({
      adapter,
      runTool: db.runTool,
      cardFor,
      conversation: first.done!.conversation,
      decisions: { c2: 'confirm' },
      maxCalls: 1,
    });

    expect(second.events.map(({ type }) => type)).toEqual(['outcome', 'error', 'done']);
    expect(second.events[1]).toEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'turn_limit' }) }));
    expect(seen).toHaveLength(1);
  });

  it('stops at once when the session was revoked by the resume: error 42501, no done', async () => {
    const { adapter, seen, first } = await paused([INVITE, REMOVE]);
    const revoked = database({ invite_to_list: { data: null, error: { code: '42501', message: 'this device has been signed out' }, status: 403 } });
    const second = await turn({ adapter, runTool: revoked.runTool, cardFor, conversation: first.done!.conversation, decisions: { c2: 'confirm', c4: 'confirm' } });

    expect(second.done).toBeUndefined();
    expect(second.events).toEqual([{ type: 'error', data: { code: '42501', message: 'this device has been signed out' } }]);
    expect(called(revoked.rpc, 'remove_member')).toBe(0);
    expect(seen).toHaveLength(1);
  });
});

describe('admit', () => {
  const user = (metadata?: Record<string, unknown>) => ({ id: 'u1', user_metadata: metadata });
  const consent = { ai_chat_consent: { version: 1, at: '2026-10-27T12:00:00Z' } };

  it('refuses without consent', async () => {
    const { usage } = memoryUsage();
    expect(await admit({ user: user(), usage, limitMicros: 1 })).toEqual({ code: 'consent_required' });
    expect(await admit({ user: user({ ai_chat_consent: { version: 0 } }), usage, limitMicros: 1 })).toEqual({
      code: 'consent_required',
    });
  });

  it('refuses at the daily limit', async () => {
    const { usage } = memoryUsage(20_000);
    expect(await admit({ user: user(consent), usage, limitMicros: 20_000 })).toEqual({ code: 'over_quota' });
  });

  it("lets the request through with today's spend", async () => {
    const { usage } = memoryUsage(19_999);
    expect(await admit({ user: user(consent), usage, limitMicros: 20_000 })).toEqual({ todayMicros: 19_999 });
  });
});

describe('admit, resuming', () => {
  // A decisions request's confirmed calls cost no model money: the loop checks the quota before its
  // next model call instead.
  it('lets a decisions request through at the daily limit', async () => {
    const { usage } = memoryUsage(20_000);
    const user = { id: 'u1', user_metadata: { ai_chat_consent: { version: 1 } } };
    expect(await admit({ user, usage, limitMicros: 20_000, resuming: true })).toEqual({ todayMicros: 20_000 });
  });
});
