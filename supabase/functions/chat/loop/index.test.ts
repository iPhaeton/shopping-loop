import { fakeAdapter } from '../adapters/fake/index.ts';
import { ANSWER_SCHEMA } from '../tools/quarantined/constants.ts';
import { ModelFailure } from '../adapters/ModelFailure.ts';
import type { Add, ModelAdapter, Stop, ToolCall } from '../adapters/types.ts';
import { MAX_CONVERSATION_BYTES } from '../protocol/constants.ts';
import { conversationBytes, readSettings } from '../protocol/index.ts';
import type { ChatEvent, ChatRequest, Conversation } from '../protocol/types.ts';
import { HandleMap } from '../tools/handles/HandleMap.ts';
import { cardFor, resolve as registryResolve, runTool as registryTool, unwrap as registryUnwrap } from '../tools/index.ts';
import { SessionRevoked } from '../tools/outcome/SessionRevoked.ts';
import type { Resolved } from '../tools/types.ts';
import { admit, runTurn } from './index.ts';
import type { CardFor, Resolve, RunTool, TurnTools, Unwrap, UsageStore } from './types.ts';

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
  return jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async ({ call }) => ({
    result: { callId: call.id, content: { ran: call.name }, isError: false },
    wrote: writes,
  }));
}

/** Every call through as the model wrote it: the loop's own tests need no handles. */
const passThrough: Resolve = (call) => ({ ok: true, call, input: call.input });

/** Every call as the model named it: the loop's own tests call every tool directly (task 53's tests use `unwrap`). */
const direct: Unwrap = (call) => ({ ok: true, call });

/** A conversation as the server hands it back, from the fields a test cares about. */
function conversationOf(fields: Partial<Conversation> & { transcript: unknown[] }): Conversation {
  return {
    v: 1,
    model: 'scripted:test',
    prompt: 'p1',
    lastInputTokens: 0,
    handles: { entries: {}, next: {} },
    answers: [],
    pending: null,
    turnCalls: 0,
    loaded: [],
    ...fields,
  };
}

/** The real registry, its tools run over `db` with the turn's map. */
function registryOver(db: unknown, userId = 'u1') {
  const context = { db: db as never, newId: () => '11111111-2222-4333-8444-555555555555', userId, email: null, turn: { searches: 0 } };
  return {
    resolve: registryResolve,
    runTool: (resolved: Resolved, turn: TurnTools) => registryTool(resolved, { ...context, ...turn }),
  };
}

async function turn(options: {
  adapter?: ModelAdapter;
  quarantined?: ModelAdapter;
  text?: string;
  decisions?: Record<string, 'confirm' | 'cancel'>;
  openList?: ChatRequest['context']['openList'];
  conversation?: Conversation | null;
  unwrap?: Unwrap;
  resolve?: Resolve;
  cardFor?: CardFor;
  runTool?: RunTool;
  usage?: UsageStore;
  limitMicros?: number;
  maxCalls?: number;
  todayMicros?: number;
  signal?: AbortSignal;
  now?: () => number;
}) {
  const events: ChatEvent[] = [];
  const logs: string[] = [];
  await runTurn({
    adapter: options.adapter ?? fakeAdapter(SETTINGS, async () => {}),
    quarantined: options.quarantined ?? fakeAdapter(SETTINGS, async () => {}),
    system: 'system',
    tools: [],
    unwrap: options.unwrap ?? direct,
    resolve: options.resolve ?? passThrough,
    cardFor: options.cardFor ?? (() => null),
    runTool: options.runTool ?? tools(),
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
    now: options.now ?? (() => 0),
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
    ask: () => Promise.reject(new Error('the main model is never asked as the quarantined one')),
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

/** What a copy of a call made earlier in its message reads (task 53 step 7). */
const DUPLICATE_CALL = {
  error: 'duplicate_call',
  message: "This call is the same as an earlier one in this message, so it did not run: that call's result is the answer. Send each call once.",
};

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
        handles: { entries: {}, next: {} },
        answers: [],
        pending: null,
        turnCalls: 0,
        loaded: [],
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
      { type: 'text', data: { delta: 'Fake results: [\n {\n  "ran": "list_lists"\n }\n]' } },
    ]);
    expect(runTool).toHaveBeenCalledTimes(1);
    expect(recorded.map(({ turn }) => turn)).toEqual([true, false]);
    expect(done?.usage.todayUsd).toBe(0.02);
  });

  it('runs parallel calls in order and sends all their results back in one message', async () => {
    const runTool = tools();
    const { done } = await turn({ text: fakeCalls('list_lists', 'list_items'), runTool });

    expect(runTool.mock.calls.map(([{ call }]) => call.name)).toEqual(['list_lists', 'list_items']);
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
    const runTool = jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async ({ call }) => {
      controller.abort();
      return { result: { callId: call.id, content: {}, isError: false }, wrote: true };
    });
    const { done, logs } = await turn({ adapter, runTool, signal: controller.signal });

    expect(seen).toHaveLength(1);
    expect(done).toBeUndefined();
    expect(logs[logs.length - 1]).toMatch(/^chat turn: aborted /);
  });

  // Task 36 step 10: the staging cost report reads the time to the first text from this line.
  it("logs how long the request waited for its first text, or '-' when it sent none", async () => {
    let clock = 0;
    const later: RunTool = async ({ call }) => {
      clock = 250;
      return { result: { callId: call.id, content: {}, isError: false }, wrote: false };
    };

    const answered = scripted([ONE_CALL, { stop: 'done', text: 'Two lists.' }]);
    const { logs } = await turn({ adapter: answered.adapter, runTool: later, now: () => clock });
    expect(logs[logs.length - 1]).toMatch(/^chat turn: done calls=2 .* ms=250 first_text_ms=250$/);

    clock = 0;
    const silent = scripted([ONE_CALL, { stop: 'done' }]);
    const { logs: quiet } = await turn({ adapter: silent.adapter, runTool: later, now: () => clock });
    expect(quiet[quiet.length - 1]).toMatch(/ first_text_ms=-$/);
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

  /** The real registry, over a database that applies every write. */
  function registry() {
    return registryOver({ rpc: jest.fn(async () => ({ data: null, error: null, status: 204 })), from: jest.fn() });
  }

  it('sends each device action the moment its call runs, and the model goes on', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [at('c1', 'set_theme', { theme: 'night' }), at('c2', 'open_site_page', { page: 'terms' })] },
      { stop: 'done', text: 'Done.' },
    ]);
    const { events } = await turn({ adapter, ...registry() });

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
    const { events, done } = await turn({ adapter, ...registry() });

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
    const { events } = await turn({ adapter, ...registry() });

    expect(events[0]).toEqual({ type: 'status', data: { tool: 'open_screen', invalid: true } });
    expect(events.filter(({ type }) => type === 'action')).toEqual([]);
    expect(seen[1]).toEqual([
      { kind: 'results', results: [{ callId: 'c1', content: expect.objectContaining({ error: 'invalid_input' }), isError: true }] },
    ]);
  });

  // Step 7a: the phone opens a list by its real id, never by the handle the model passed.
  it("sends the open list's real id for its handle", async () => {
    const { adapter } = scripted([
      { stop: 'tools', calls: [at('c1', 'open_screen', { screen: 'Sharing', listId: '⟦L1⟧', showDeleted: null })] },
      { stop: 'done' },
    ]);
    const { events } = await turn({ adapter, ...registry(), openList: { id: LIST, name: 'Groceries', role: 'owner' } });
    expect(events.find(({ type }) => type === 'action')).toEqual({
      type: 'action',
      data: { id: 'c1', name: 'open_screen', args: { screen: 'Sharing', listId: LIST, showDeleted: null } },
    });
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
    const { events } = await turn({ adapter, resolve: registryResolve });

    expect(events.filter(({ type }) => type === 'status').map(({ data }) => data)).toEqual([
      { tool: 'set_theme' },
      { tool: 'make_coffee', invalid: true },
      { tool: 'set_theme', invalid: true },
      { tool: 'set_theme', invalid: true },
    ]);
  });
});

// Task 53 step 7: a call the message already made does not run again.
describe('copied calls', () => {
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const ran = (runTool: jest.Mock) => runTool.mock.calls.map(([{ call }]) => call.id);
  const statuses = (events: ChatEvent[]) => events.flatMap((event) => (event.type === 'status' ? [event.data] : []));
  const resultsOf = (add: Add[]) => (add[0] as Extract<Add, { kind: 'results' }>).results;
  const ALL = { listId: '⟦L1⟧', bin: false, query: null, after: null };

  it('runs a call once in a message; each copy, in any key order, is answered duplicate_call and marked invalid', async () => {
    const { adapter, seen } = scripted([
      {
        stop: 'tools',
        calls: [
          at('c1', 'list_items', ALL),
          at('c2', 'list_items', { after: null, query: null, bin: false, listId: '⟦L1⟧' }),
          at('c3', 'list_items', { ...ALL, query: 'Bob' }),
          at('c4', 'list_lists', ALL),
          at('c5', 'list_items', ALL),
        ],
      },
      { stop: 'done' },
    ]);
    const runTool = tools();
    const { events } = await turn({ adapter, runTool });

    expect(ran(runTool)).toEqual(['c1', 'c3', 'c4']);
    expect(statuses(events)).toEqual([
      { tool: 'list_items' },
      { tool: 'list_items', invalid: true },
      { tool: 'list_items' },
      { tool: 'list_lists' },
      { tool: 'list_items', invalid: true },
    ]);
    expect(resultsOf(seen[1])).toEqual([
      { callId: 'c1', content: { ran: 'list_items' }, isError: false },
      { callId: 'c2', content: DUPLICATE_CALL, isError: true },
      { callId: 'c3', content: { ran: 'list_items' }, isError: false },
      { callId: 'c4', content: { ran: 'list_lists' }, isError: false },
      { callId: 'c5', content: DUPLICATE_CALL, isError: true },
    ]);
  });

  it('compares nested objects in any key order, and arrays in their order', async () => {
    const { adapter } = scripted([
      {
        stop: 'tools',
        calls: [
          at('c1', 'add_items', { listId: '⟦L1⟧', items: [{ title: 'milk', note: null }] }),
          at('c2', 'add_items', { items: [{ note: null, title: 'milk' }], listId: '⟦L1⟧' }),
          at('c3', 'find_tools', { names: ['invite', 'remove_member'] }),
          at('c4', 'find_tools', { names: ['remove_member', 'invite'] }),
        ],
      },
      { stop: 'done' },
    ]);
    const runTool = tools();
    await turn({ adapter, runTool });

    expect(ran(runTool)).toEqual(['c1', 'c3', 'c4']);
  });

  it('runs the same call again in the next message', async () => {
    const { adapter } = scripted([
      { stop: 'tools', calls: [at('c1', 'list_items', ALL)] },
      { stop: 'tools', calls: [at('c2', 'list_items', ALL)] },
      { stop: 'done' },
    ]);
    const runTool = tools();
    await turn({ adapter, runTool });

    expect(ran(runTool)).toEqual(['c1', 'c2']);
  });
});

// Step 6: six calls wait for the user's tap, on the real registry over a database faked at `rpc`.
describe('confirmation cards', () => {
  const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const BOB = 'aaaaaaaa-0000-4000-8000-000000000002';
  /** The map as earlier reads left it: ⟦L1⟧ Groceries, ⟦P1⟧ Bob. */
  const HANDLES = (() => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Groceries');
    map.handle('person', BOB, 'Bob');
    return map.toJSON();
  })();
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const ADD = at('c1', 'add_items', { listId: '⟦L1⟧', titles: ['Milk'] });
  const INVITE = at('c2', 'invite', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'reader' });
  const THEME = at('c3', 'set_theme', { theme: 'night' });
  const REMOVE = at('c4', 'remove_member', { listId: '⟦L1⟧', userId: '⟦P1⟧' });
  const INVITE_CARD = {
    id: 'c2',
    kind: 'invite',
    list: { id: LIST, name: 'Groceries' },
    person: { id: BOB, name: 'Bob' },
    role: 'reader',
    items: null,
    texts: null,
    question: null,
    rows: null,
  };
  const REMOVE_CARD = {
    id: 'c4',
    kind: 'remove_member',
    list: { id: LIST, name: 'Groceries' },
    person: { id: BOB, name: 'Bob' },
    role: null,
    items: null,
    texts: null,
    question: null,
    rows: null,
  };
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
    return { ...registryOver({ rpc, from: jest.fn() }, ME), rpc };
  }

  const called = (rpc: jest.Mock, fn: string) => rpc.mock.calls.filter(([name]) => name === fn).length;

  /** Turn 1 pauses on `calls`; the returned conversation is what the app sends back. */
  async function paused(calls: ToolCall[], more: { maxCalls?: number } = {}) {
    const { adapter, seen } = scripted([{ stop: 'tools', calls }, { stop: 'done', text: 'Done.' }, { stop: 'done' }]);
    const db = database();
    const first = await turn({
      adapter,
      resolve: db.resolve,
      runTool: db.runTool,
      cardFor,
      conversation: conversationOf({ transcript: [], handles: HANDLES }),
      maxCalls: more.maxCalls,
    });
    return { adapter, seen, db, first };
  }

  it('runs the ready calls once, in order, and pauses the waiting ones as cards named from the map', async () => {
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
      resolve: db.resolve,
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
    const second = await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: first.done!.conversation, decisions: { c4: 'cancel' } });

    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c4', status: 'cancelled', code: null, message: 'the user cancelled' } });
    expect(second.done?.wrote).toBe(false);
  });

  it("shows a confirmed call the database refuses as its refusal, in the card's outcome", async () => {
    const { adapter, first } = await paused([INVITE]);
    const refused = database({ invite_to_list: { data: null, error: { code: '22023', message: 'they already have this list' }, status: 400 } });
    const second = await turn({ adapter, resolve: refused.resolve, runTool: refused.runTool, cardFor, conversation: first.done!.conversation, decisions: { c2: 'confirm' } });

    expect(second.events[0]).toEqual({
      type: 'outcome',
      data: { id: 'c2', status: 'refused', code: '22023', message: 'they already have this list' },
    });
    expect(second.done?.wrote).toBe(false);
  });

  it('answers a call naming handles the map does not hold with look_up_first, and no card', async () => {
    const { adapter, seen } = scripted([{ stop: 'tools', calls: [INVITE] }, { stop: 'done' }]);
    const db = database();
    const { events } = await turn({ adapter, ...db, cardFor });

    expect(events.map(({ type }) => type)).not.toContain('confirm');
    expect(events[0]).toEqual({ type: 'status', data: { tool: 'invite' } });
    expect(seen[1]).toEqual([
      {
        kind: 'results',
        results: [{ callId: 'c2', content: { status: 'refused', code: 'look_up_first', message: 'read it again with list_lists' }, isError: false }],
      },
    ]);
  });

  it("takes the open list's name from the app, and a read earlier in the message counts", async () => {
    const remove = at('c4', 'remove_member', { listId: '⟦L1⟧', userId: '⟦P2⟧' });
    const { adapter } = scripted([{ stop: 'tools', calls: [at('c1', 'list_members', { listId: '⟦L1⟧', query: null }), remove] }]);
    const db = database();
    const { events, done } = await turn({ adapter, ...db, cardFor, openList: { id: LIST, name: 'Groceries', role: 'owner' } });

    expect(events.find(({ type }) => type === 'confirm')).toEqual({ type: 'confirm', data: { calls: [REMOVE_CARD] } });
    expect(done?.conversation.handles).toEqual({
      entries: {
        '⟦L1⟧': { kind: 'list', id: LIST, name: 'Groceries' },
        '⟦P1⟧': { kind: 'person', id: ME, name: 'Anna' },
        '⟦P2⟧': { kind: 'person', id: BOB, name: 'Bob' },
      },
      next: { L: 2, P: 3 },
    });
  });

  // A waiting call keeps the model's input, handles and all, and is resolved again on Confirm.
  it('resolves a confirmed call again, refusing it when its handle has gone from the map', async () => {
    const { adapter, db, first } = await paused([REMOVE]);
    const conversation = first.done!.conversation;
    const without = { ...conversation, handles: { ...conversation.handles!, entries: { '⟦L1⟧': conversation.handles!.entries['⟦L1⟧'] } } };
    const second = await turn({ adapter, ...db, cardFor, conversation: without, decisions: { c4: 'confirm' } });

    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(second.events[0]).toEqual({
      type: 'outcome',
      data: { id: 'c4', status: 'refused', code: 'look_up_first', message: 'read it again with list_members' },
    });
  });

  it('cancels every waiting call when a message comes instead, before the message', async () => {
    const { adapter, seen, db, first } = await paused([INVITE, REMOVE]);
    const second = await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: first.done!.conversation, text: 'never mind' });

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
      resolve: db.resolve,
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
      resolve: db.resolve,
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
    const second = await turn({ adapter, resolve: revoked.resolve, runTool: revoked.runTool, cardFor, conversation: first.done!.conversation, decisions: { c2: 'confirm', c4: 'confirm' } });

    expect(second.done).toBeUndefined();
    expect(second.events).toEqual([{ type: 'error', data: { code: '42501', message: 'this device has been signed out' } }]);
    expect(called(revoked.rpc, 'remove_member')).toBe(0);
    expect(seen).toHaveLength(1);
  });
});

// Step 7a: the model reads and writes handles; the phone reads names.
describe('handles', () => {
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const ITEM = '7c1d2e3f-4a5b-4c6d-8e7f-000000000001';
  /** ⟦L1⟧ Groceries, ⟦I1⟧ milk. */
  const HANDLES = (() => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Groceries');
    map.item(ITEM, 'milk');
    return map.toJSON();
  })();

  /** A model that streams `pieces` as separate deltas, then stops. */
  function streaming(pieces: string[]): ModelAdapter {
    return {
      id: 'scripted:test',
      append: (transcript, add) => [...transcript, ...add],
      validateTranscript: () => true,
      ask: () => Promise.reject(new Error('the main model is never asked as the quarantined one')),
      async call({ transcript, add, onText }) {
        for (const piece of pieces) onText(piece);
        return {
          transcript: [...transcript, ...add, { assistant: pieces.join('') }],
          calls: [],
          stop: 'done',
          usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, costMicros: 1 },
        };
      },
    };
  }
  const texts = (events: ChatEvent[]) => events.flatMap((event) => (event.type === 'text' ? [event.data.delta] : []));

  it('swaps handles for names in the events, and leaves the transcript as the model wrote it', async () => {
    const conversation = conversationOf({ transcript: [], handles: HANDLES });
    const { events, done, logs } = await turn({ adapter: streaming(['Buy ⟦I1⟧ on ⟦L1⟧, not ⟦V1⟧ or ⟦L9⟧.']), conversation });

    expect(texts(events).join('')).toBe('Buy milk on Groceries, not ⟦V1⟧ or ⟦L9⟧.');
    const transcript = done?.conversation.transcript as { assistant?: string }[];
    expect(transcript[transcript.length - 1]).toEqual({ assistant: 'Buy ⟦I1⟧ on ⟦L1⟧, not ⟦V1⟧ or ⟦L9⟧.' });
    // The kept ones are counted, never logged.
    expect(logs[logs.length - 1]).toMatch(/ kept_handles=2 /);
    for (const line of logs) expect(line).not.toMatch(/⟦|milk|Groceries/);
  });

  it('holds a handle split across two deltas, and across three', async () => {
    const conversation = conversationOf({ transcript: [], handles: HANDLES });
    expect(texts((await turn({ adapter: streaming(['On ⟦L', '1⟧ there is ⟦', 'I', '1⟧']), conversation })).events)).toEqual([
      'On ',
      'Groceries there is ',
      'milk',
    ]);
  });

  it('flushes a partial handle at the end of the model call', async () => {
    const conversation = conversationOf({ transcript: [], handles: HANDLES });
    expect(texts((await turn({ adapter: streaming(['the end ⟦L']), conversation })).events)).toEqual(['the end ', '⟦L']);
  });

  it('swaps the fake model’s echo of a handle too: replies and asides are text events alike', async () => {
    const conversation = conversationOf({ transcript: [], handles: HANDLES });
    const { events, done } = await turn({ adapter: fakeAdapter(SETTINGS, async () => {}), text: 'add ⟦I1⟧', conversation });
    expect(texts(events)).toEqual(['Fake echo: add milk']);
    expect((done?.conversation.transcript as { text: string }[]).at(-1)).toEqual({ role: 'assistant', text: 'Fake echo: add ⟦I1⟧', calls: [] });
  });

  it("puts the open list in the map with the app's name, and names it by its handle alone", async () => {
    const { adapter, seen } = scripted([{ stop: 'done' }]);
    const conversation = conversationOf({ transcript: [], handles: HANDLES });
    const { done } = await turn({ adapter, conversation, openList: { id: '0b6f6d3e-6a43-4a8c-9a59-000000000002', name: 'Party "now"', role: 'writer' } });

    const context = seen[0].find((part) => part.kind === 'context') as { text: string };
    expect(context.text).toContain('open list: ⟦L2⟧, role writer');
    expect(context.text).not.toContain('Party');
    expect(done?.conversation.handles?.entries['⟦L2⟧']).toEqual({ kind: 'list', id: '0b6f6d3e-6a43-4a8c-9a59-000000000002', name: 'Party "now"' });
  });

  it('gives an open list read before its own handle again', async () => {
    const { adapter, seen } = scripted([{ stop: 'done' }]);
    await turn({ adapter, conversation: conversationOf({ transcript: [], handles: HANDLES }), openList: { id: LIST, name: 'Groceries', role: 'owner' } });
    expect((seen[0].find((part) => part.kind === 'context') as { text: string }).text).toContain('open list: ⟦L1⟧, role owner');
  });

  it(`ends a turn whose conversation passes ${MAX_CONVERSATION_BYTES} bytes with conversation_full, then done`, async () => {
    const small = await turn({ adapter: scripted([{ stop: 'done' }]).adapter });
    expect(small.events.map(({ type }) => type)).toEqual(['done']);

    // Just under the cap as it comes in; the turn's own message takes it over.
    const base = conversationOf({ transcript: [''] });
    const padding = MAX_CONVERSATION_BYTES - 200 - conversationBytes(base);
    const conversation = conversationOf({ transcript: ['x'.repeat(padding)] });
    const { events, done } = await turn({ adapter: scripted([{ stop: 'done', text: 'Hi.' }]).adapter, conversation });

    expect(events.map(({ type }) => type)).toEqual(['text', 'error', 'done']);
    expect(events[1]).toEqual({ type: 'error', data: { code: 'conversation_full', message: 'This chat is long. Start a new one.' } });
    expect(conversationBytes(done!.conversation)).toBeGreaterThan(MAX_CONVERSATION_BYTES);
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

// Task 36 step 7b: the quarantined model through the turn's accounting (design point 9), and marks
// across turns, cleared only by a confirmed card (design point 4).
describe('the quarantined model', () => {
  /** A tool that asks the quarantined model once, as `ask_quarantined_model` does, and hands back its reply. */
  const asking: RunTool = async ({ call }, { quarantinedModel }) => {
    const reply = await quarantinedModel({ system: 'You answer…', text: 'secret rows and question', schema: ANSWER_SCHEMA });
    return { result: { callId: call.id, content: reply, isError: false }, wrote: false };
  };
  const ASK = fakeCalls('ask_quarantined_model');
  const quarantined = () => {
    const adapter = fakeAdapter(SETTINGS, async () => {});
    return { adapter, ask: jest.spyOn(adapter, 'ask') };
  };
  const errorCodes = (events: ChatEvent[]) => events.flatMap((event) => (event.type === 'error' ? [event.data.code] : []));

  it('counts its call in the turn and records it in ai_usage as no new turn, logging no text', async () => {
    const { usage, recorded } = memoryUsage();
    const { adapter, ask } = quarantined();
    const { logs, done } = await turn({ text: ASK, runTool: asking, quarantined: adapter, usage });

    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ system: 'You answer…', text: 'secret rows and question', schema: ANSWER_SCHEMA }));
    expect(recorded.map(({ turn, costMicros }) => [turn, costMicros])).toEqual([
      [true, 10_000],
      [false, 10_000],
      [false, 10_000],
    ]);
    expect(logs).toContain('chat quarantined call 2: fake:scripted stop=done in=0 out=0 cache_read=0 cache_write=0 cost_micros=10000 ms=0');
    expect(logs[logs.length - 1]).toMatch(/^chat turn: done calls=3 wrote=false cost_micros=30000 /);
    for (const line of logs) expect(line).not.toMatch(/secret|You answer/);
    expect(done?.usage.todayUsd).toBe(0.03);
  });

  it('checks the quota before the call, and the turn ends at its next check', async () => {
    const { usage, recorded } = memoryUsage();
    const { adapter, ask } = quarantined();
    const tool = jest.fn(asking);
    const { events } = await turn({ text: ASK, runTool: tool, quarantined: adapter, usage, limitMicros: 10_000 });

    expect(ask).not.toHaveBeenCalled();
    expect((await tool.mock.results[0].value).result.content).toEqual({ error: 'over_quota' });
    expect(recorded).toHaveLength(1);
    expect(errorCodes(events)).toEqual(['over_quota']);
  });

  it('counts against the call cap, and is refused once the cap is reached', async () => {
    const reached = quarantined();
    const tool = jest.fn(asking);
    const capped = await turn({ text: ASK, runTool: tool, quarantined: reached.adapter, maxCalls: 1 });
    expect(reached.ask).not.toHaveBeenCalled();
    expect((await tool.mock.results[0].value).result.content).toEqual({ error: 'turn_limit' });
    expect(errorCodes(capped.events)).toEqual(['turn_limit']);

    // With room for it, it takes the second call, and no main call follows.
    const room = quarantined();
    const { usage, recorded } = memoryUsage();
    const counted = await turn({ text: ASK, runTool: asking, quarantined: room.adapter, maxCalls: 2, usage });
    expect(room.ask).toHaveBeenCalledTimes(1);
    expect(recorded).toHaveLength(2);
    expect(errorCodes(counted.events)).toEqual(['turn_limit']);
  });

  it('ends the turn when its cost cannot be recorded', async () => {
    const { adapter } = quarantined();
    let records = 0;
    const usage: UsageStore = {
      today: async () => 0,
      record: async () => {
        records += 1;
        if (records === 2) throw new Error('down');
        return records * 10_000;
      },
    };
    const { events, logs, done } = await turn({ text: ASK, runTool: asking, quarantined: adapter, usage });
    expect(errorCodes(events)).toEqual(['model_unavailable']);
    expect(logs).toContain('chat usage: record failed (Error)');
    expect(done).toBeDefined();
    expect(records).toBe(2);
  });

  it('answers a failed call with an error the main model reads, and the turn goes on', async () => {
    const { adapter, ask } = quarantined();
    ask.mockRejectedValue(new ModelFailure('model_unavailable'));
    const tool = jest.fn(asking);
    const { usage, recorded } = memoryUsage();
    const { logs, events } = await turn({ text: ASK, runTool: tool, quarantined: adapter, usage });
    expect((await tool.mock.results[0].value).result.content).toEqual({ error: 'quarantined_model_failed' });
    expect(logs).toContain('chat quarantined: model_unavailable');
    expect(recorded.map(({ turn }) => turn)).toEqual([true, false]);
    expect(errorCodes(events)).toEqual([]);
  });
});

describe('marks', () => {
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const item = (n: number) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(n).padStart(12, '0')}`;
  /** ⟦L1⟧ Groceries; ⟦I1⟧ and ⟦I2⟧, which the quarantined model was shown; ⟦I3⟧, which it was not; ⟦A1⟧ and ⟦T1⟧. */
  const HANDLES = () => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Groceries');
    map.item(item(1), 'mąka', LIST);
    map.item(item(2), 'mleko', LIST);
    map.item(item(3), 'chleb', LIST);
    map.mark('⟦I1⟧');
    map.mark('⟦I2⟧');
    map.remember({ question: 'q', text: 'a', rows: ['⟦I1⟧'], texts: [{ row: '⟦I2⟧', text: 'Mleko' }] });
    return { handles: map.toJSON(), answers: map.answersJSON() };
  };
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const BIN = at('c1', 'set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I3⟧'], deleted: true });
  const FIX = at('c1', 'rename_item', { renames: [{ itemId: '⟦I3⟧', name: '⟦T1⟧' }] });
  const GROCERIES = { id: LIST, name: 'Groceries' };
  const markOf = (conversation: Conversation | undefined, handle: string) => conversation?.handles?.entries[handle]?.marked === true;

  function database() {
    const rpc = jest.fn(async (_fn: string, _args?: object) => ({ data: null, error: null, status: 204 }));
    return { ...registryOver({ rpc, from: jest.fn() }), rpc };
  }

  /** A turn that pauses on `call`, over a conversation holding the marks above. */
  async function paused(call: ToolCall) {
    const { adapter } = scripted([{ stop: 'tools', calls: [call] }, { stop: 'done', text: 'Done.' }, { stop: 'done' }, { stop: 'done' }]);
    const db = database();
    const first = await turn({
      adapter,
      resolve: db.resolve,
      runTool: db.runTool,
      cardFor,
      conversation: conversationOf({ transcript: [], ...HANDLES() }),
    });
    return { adapter, db, first };
  }

  it('make binning a marked item wait for a card, and last across turns', async () => {
    const { first, db } = await paused(BIN);
    const confirm = first.events.find((event) => event.type === 'confirm');
    expect(confirm).toEqual({
      type: 'confirm',
      data: {
        calls: [
          {
            id: 'c1',
            kind: 'delete_items',
            list: null,
            person: null,
            role: null,
            items: [
              { id: item(1), name: 'mąka', list: GROCERIES },
              { id: item(3), name: 'chleb', list: GROCERIES },
            ],
            texts: null,
            question: null,
            rows: null,
          },
        ],
      },
    });
    expect(db.rpc).not.toHaveBeenCalled();
    expect(markOf(first.done?.conversation, '⟦I1⟧')).toBe(true);
    expect(first.done?.conversation.answers).toHaveLength(1);
  });

  it('stay when the card is cancelled, or a message is typed instead, and the call still waits next turn', async () => {
    const cancelled = await paused(BIN);
    const second = await turn({
      adapter: cancelled.adapter,
      resolve: cancelled.db.resolve,
      runTool: cancelled.db.runTool,
      cardFor,
      conversation: cancelled.first.done!.conversation,
      decisions: { c1: 'cancel' },
    });
    expect(cancelled.db.rpc).not.toHaveBeenCalled();
    expect(markOf(second.done?.conversation, '⟦I1⟧')).toBe(true);

    const typed = await paused(BIN);
    const third = await turn({
      adapter: typed.adapter,
      resolve: typed.db.resolve,
      runTool: typed.db.runTool,
      cardFor,
      conversation: typed.first.done!.conversation,
      text: 'never mind',
    });
    expect(markOf(third.done?.conversation, '⟦I1⟧')).toBe(true);

    // The next turn's delete still waits.
    const { adapter } = scripted([{ stop: 'tools', calls: [BIN] }]);
    const db = database();
    const again = await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: third.done!.conversation, text: 'bin them' });
    expect(again.events.some((event) => event.type === 'confirm')).toBe(true);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('clear on a confirmed card for exactly the rows its arguments name, before the call runs', async () => {
    const { adapter, db, first } = await paused(BIN);
    const second = await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: first.done!.conversation, decisions: { c1: 'confirm' } });
    expect(db.rpc.mock.calls.map(([fn]) => fn)).toEqual(['set_item_deleted', 'set_item_deleted']);
    const conversation = second.done?.conversation;
    expect(markOf(conversation, '⟦I1⟧')).toBe(false);
    // Not named by the card's call: ⟦I2⟧. An answer and a row text keep theirs.
    expect(['⟦I2⟧', '⟦A1⟧', '⟦T1⟧'].map((handle) => markOf(conversation, handle))).toEqual([true, true, true]);
  });

  it('make writing a row text wait; confirmed, the text lands and the item now holds a marked text', async () => {
    const { adapter, db, first } = await paused(FIX);
    expect(first.events.find((event) => event.type === 'confirm')).toEqual({
      type: 'confirm',
      data: { calls: [expect.objectContaining({ kind: 'rename_item', items: [{ id: item(3), name: 'chleb', list: GROCERIES }], texts: ['Mleko'] })] },
    });
    const second = await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: first.done!.conversation, decisions: { c1: 'confirm' } });
    expect(db.rpc).toHaveBeenCalledWith('rename_item', { p_item_id: item(3), p_title: 'Mleko' });
    // The row text keeps its mark, so the call spread it to the item it wrote.
    expect(markOf(second.done?.conversation, '⟦T1⟧')).toBe(true);
    expect(markOf(second.done?.conversation, '⟦I3⟧')).toBe(true);
  });

  // Task 56 step 2: a marked item waits whatever is done to it, plain words included.
  it('make a rename of a marked item to plain words wait, and leave one of an unmarked item to run at once', async () => {
    const marked = await paused(at('c1', 'rename_item', { renames: [{ itemId: '⟦I1⟧', name: 'Flour' }] }));
    expect(marked.first.events.some((event) => event.type === 'confirm')).toBe(true);
    expect(marked.db.rpc).not.toHaveBeenCalled();

    const plain = await paused(at('c1', 'rename_item', { renames: [{ itemId: '⟦I3⟧', name: 'Bread' }] }));
    expect(plain.first.events.some((event) => event.type === 'confirm')).toBe(false);
    expect(plain.db.rpc).toHaveBeenCalledWith('rename_item', { p_item_id: item(3), p_title: 'Bread' });
  });

  it('make ticking several items one card when one is marked: cancelled, none is ticked; confirmed, all are', async () => {
    const tick = at('c1', 'set_items_done', { itemIds: ['⟦I3⟧', '⟦I1⟧'], done: true });
    const decide = async (decision: 'confirm' | 'cancel') => {
      const { adapter, db, first } = await paused(tick);
      const confirm = first.events.find((event) => event.type === 'confirm');
      expect(confirm).toEqual({
        type: 'confirm',
        data: {
          calls: [
            expect.objectContaining({
              kind: 'tick_items',
              items: [
                { id: item(3), name: 'chleb', list: GROCERIES },
                { id: item(1), name: 'mąka', list: GROCERIES },
              ],
            }),
          ],
        },
      });
      expect(db.rpc).not.toHaveBeenCalled();
      await turn({ adapter, resolve: db.resolve, runTool: db.runTool, cardFor, conversation: first.done!.conversation, decisions: { c1: decision } });
      return db.rpc.mock.calls;
    };
    expect(await decide('cancel')).toEqual([]);
    expect(await decide('confirm')).toEqual([
      ['set_item_done', { p_item_id: item(3), p_done: true }],
      ['set_item_done', { p_item_id: item(1), p_done: true }],
    ]);
  });
});

// Task 56 step 2 (the owner, 2026-12-11): an item counts as marked while its list is, and a confirmed card
// on items clears their list's mark, so a list found by part of its name asks once.
describe('a marked list', () => {
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const item = (n: number) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(n).padStart(12, '0')}`;
  /** ⟦L1⟧, marked, with ⟦I1⟧ and ⟦I2⟧ read on it, and ⟦I3⟧, which is marked itself. */
  const HANDLES = () => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Birthday party');
    for (const n of [1, 2, 3]) map.item(item(n), `Item ${n}`, LIST);
    map.mark('⟦L1⟧');
    map.mark('⟦I3⟧');
    return { handles: map.toJSON(), answers: [] };
  };
  const tick = (id: string, ...itemIds: string[]): ToolCall => ({ id, name: 'set_items_done', input: { itemIds, done: true } });
  const waitsOn = (events: ChatEvent[]) =>
    events.flatMap((event) => (event.type === 'confirm' ? event.data.calls.map(({ id }) => id) : []));
  const ticked = (rpc: jest.Mock) => rpc.mock.calls.map(([, args]) => (args as { p_item_id: string }).p_item_id);

  function database() {
    const rpc = jest.fn(async (_fn: string, _args?: object) => ({ data: null, error: null, status: 204 }));
    return { ...registryOver({ rpc, from: jest.fn() }), rpc };
  }

  /** Pauses on a tick of ⟦I1⟧, answers its card, and lets the model make `after`'s calls. */
  async function ticking(decision: 'confirm' | 'cancel', after: ToolCall[][]) {
    const { adapter } = scripted([
      { stop: 'tools', calls: [tick('c1', '⟦I1⟧')] },
      ...after.map((calls) => ({ stop: 'tools' as const, calls })),
      { stop: 'done' },
    ]);
    const db = database();
    const first = await turn({ adapter, ...db, cardFor, conversation: conversationOf({ transcript: [], ...HANDLES() }) });
    expect(waitsOn(first.events)).toEqual(['c1']);
    const second = await turn({ adapter, ...db, cardFor, conversation: first.done!.conversation, decisions: { c1: decision } });
    return { db, second };
  }

  it('makes the first tick wait; once confirmed, a tick on its other items runs at once', async () => {
    const { db, second } = await ticking('confirm', [[tick('c2', '⟦I2⟧')]]);
    expect(waitsOn(second.events)).toEqual([]);
    expect(ticked(db.rpc)).toEqual([item(1), item(2)]);
  });

  it('leaves an item marked itself waiting after its list is cleared', async () => {
    const { db, second } = await ticking('confirm', [[tick('c2', '⟦I3⟧')]]);
    expect(waitsOn(second.events)).toEqual(['c2']);
    expect(ticked(db.rpc)).toEqual([item(1)]);
  });

  it('stays marked when the card is cancelled', async () => {
    const { db, second } = await ticking('cancel', [[tick('c2', '⟦I2⟧')]]);
    expect(waitsOn(second.events)).toEqual(['c2']);
    expect(db.rpc).not.toHaveBeenCalled();
  });
});

// Task 36 step 7c: choose cards (design point 11), and a batch's one outcome.
describe('choose cards', () => {
  const LIDL_A = '0b6f6d3e-6a43-4a8c-9a59-00000000000a';
  const LIDL_B = '0b6f6d3e-6a43-4a8c-9a59-00000000000b';
  const BREAD = '7c1d2e3f-4a5b-4c6d-8e7f-000000000001';
  /** ⟦L1⟧ Lidl weekly shop and ⟦L2⟧ Lidl cabin trip, both marked; ⟦I1⟧ bread on ⟦L1⟧, marked. */
  const HANDLES = () => {
    const map = new HandleMap();
    map.handle('list', LIDL_A, 'Lidl weekly shop');
    map.handle('list', LIDL_B, 'Lidl cabin trip');
    map.item(BREAD, 'bread', LIDL_A);
    for (const handle of ['⟦L1⟧', '⟦L2⟧', '⟦I1⟧']) map.mark(handle);
    return map.toJSON();
  };
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const CHOOSE = at('c1', 'offer_choice', { question: 'Which ⟦L1⟧?', rows: ['⟦L1⟧', '⟦L2⟧'] });
  const BIN = at('c2', 'set_items_deleted', { itemIds: ['⟦I1⟧'], deleted: true });
  const CHOOSE_CARD = {
    id: 'c1',
    kind: 'choose',
    list: null,
    person: null,
    role: null,
    items: null,
    texts: null,
    question: 'Which Lidl weekly shop?',
    rows: [
      { id: LIDL_A, name: 'Lidl weekly shop' },
      { id: LIDL_B, name: 'Lidl cabin trip' },
    ],
  };
  const markOf = (conversation: Conversation | undefined, handle: string) => conversation?.handles?.entries[handle]?.marked === true;

  function database() {
    const rpc = jest.fn(async (_fn: string, _args?: object) => ({ data: null, error: null, status: 204 }));
    return { ...registryOver({ rpc, from: jest.fn() }), rpc };
  }

  async function paused(calls: ToolCall[]) {
    const { adapter, seen } = scripted([{ stop: 'tools', calls }, { stop: 'done', text: 'Done.' }, { stop: 'done' }]);
    const db = database();
    const first = await turn({ adapter, ...db, cardFor, conversation: conversationOf({ transcript: [], handles: HANDLES() }) });
    return { adapter, seen, db, first };
  }

  const resume = (from: Awaited<ReturnType<typeof paused>>, input: { decisions?: Record<string, string>; text?: string }) =>
    turn({
      adapter: from.adapter,
      resolve: from.db.resolve,
      runTool: from.db.runTool,
      cardFor,
      conversation: from.first.done!.conversation,
      decisions: input.decisions as Record<string, 'confirm' | 'cancel'> | undefined,
      text: input.text,
    });

  it('pause the turn on a card naming each row from the map, the question swapped as a reply', async () => {
    const { first, db } = await paused([CHOOSE]);
    expect(first.events.find(({ type }) => type === 'confirm')).toEqual({ type: 'confirm', data: { calls: [CHOOSE_CARD] } });
    expect(first.done?.conversation.pending?.calls).toEqual([{ id: 'c1', name: 'offer_choice', input: CHOOSE.input, card: CHOOSE_CARD }]);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("answer a pick with the row's handle and clear that row's mark alone; the model goes on", async () => {
    const from = await paused([CHOOSE]);
    const second = await resume(from, { decisions: { c1: LIDL_B } });

    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c1', status: 'chosen', code: null, message: null } });
    expect(from.seen[1]).toEqual([
      { kind: 'results', results: [{ callId: 'c1', content: { status: 'chosen', row: '⟦L2⟧' }, isError: false }] },
    ]);
    expect(markOf(second.done?.conversation, '⟦L2⟧')).toBe(false);
    expect(markOf(second.done?.conversation, '⟦L1⟧')).toBe(true);
    expect(from.db.rpc).not.toHaveBeenCalled();
  });

  it('answer Cancel, or a message typed instead, with cancelled, clearing no mark', async () => {
    const cancelled = await paused([CHOOSE]);
    const second = await resume(cancelled, { decisions: { c1: 'cancel' } });
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c1', status: 'cancelled', code: null, message: 'the user cancelled' } });
    expect(['⟦L1⟧', '⟦L2⟧'].map((handle) => markOf(second.done?.conversation, handle))).toEqual([true, true]);

    const typed = await paused([CHOOSE]);
    const third = await resume(typed, { text: 'the weekly one' });
    expect(third.events[0]).toEqual({
      type: 'outcome',
      data: { id: 'c1', status: 'cancelled', code: null, message: 'the user wrote something else instead' },
    });
    expect(['⟦L1⟧', '⟦L2⟧'].map((handle) => markOf(third.done?.conversation, handle))).toEqual([true, true]);
  });

  it('wait beside a confirmation card of the same message, both answered in one request', async () => {
    const from = await paused([CHOOSE, BIN]);
    const confirm = from.first.events.find(({ type }) => type === 'confirm');
    expect(confirm).toEqual({
      type: 'confirm',
      data: { calls: [CHOOSE_CARD, expect.objectContaining({ id: 'c2', kind: 'delete_items' })] },
    });

    const second = await resume(from, { decisions: { c1: LIDL_A, c2: 'confirm' } });
    // The confirmed bin is one write of a batch: `applied`, never step 7b's `failed`.
    expect(second.events.slice(0, 2)).toEqual([
      { type: 'outcome', data: { id: 'c1', status: 'chosen', code: null, message: null } },
      { type: 'outcome', data: { id: 'c2', status: 'applied', code: null, message: null } },
    ]);
    expect(from.db.rpc).toHaveBeenCalledWith('set_item_deleted', { p_item_id: BREAD, p_deleted: true });
    expect(markOf(second.done?.conversation, '⟦L1⟧')).toBe(false);
    expect(markOf(second.done?.conversation, '⟦I1⟧')).toBe(false);
    expect(markOf(second.done?.conversation, '⟦L2⟧')).toBe(true);
  });
});

describe('a batch card', () => {
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const item = (n: number) => `7c1d2e3f-4a5b-4c6d-8e7f-${String(n).padStart(12, '0')}`;
  const GROCERIES = { id: LIST, name: 'Groceries' };
  /** ⟦L1⟧ Groceries; ⟦I1⟧ mąka and ⟦I2⟧ mleko, marked; ⟦I3⟧ chleb; ⟦A1⟧ and its ⟦T1⟧. */
  const HANDLES = () => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Groceries');
    map.item(item(1), 'mąka', LIST);
    map.item(item(2), 'mleko', LIST);
    map.item(item(3), 'chleb', LIST);
    map.mark('⟦I1⟧');
    map.mark('⟦I2⟧');
    map.remember({ question: 'q', text: 'a', rows: ['⟦I1⟧'], texts: [{ row: '⟦I1⟧', text: 'Mąka' }] });
    return { handles: map.toJSON(), answers: map.answersJSON() };
  };
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const markOf = (conversation: Conversation | undefined, handle: string) => conversation?.handles?.entries[handle]?.marked === true;

  /** Each rpc answers `answers` in turn, then 204. */
  function database(answers: { data: unknown; error: unknown; status: number }[] = []) {
    const rpc = jest.fn(async (_fn: string, _args?: object) => answers.shift() ?? { data: null, error: null, status: 204 });
    return { ...registryOver({ rpc, from: jest.fn() }), rpc };
  }

  /** Pauses on `call`, then confirms it over `db`. */
  async function confirmed(call: ToolCall, db = database()) {
    const { adapter } = scripted([{ stop: 'tools', calls: [call] }, { stop: 'done' }]);
    const first = await turn({ adapter, ...db, cardFor, conversation: conversationOf({ transcript: [], ...HANDLES() }) });
    const confirm = first.events.find(({ type }) => type === 'confirm');
    const second = await turn({ adapter, ...db, cardFor, conversation: first.done!.conversation, decisions: { c1: 'confirm' } });
    return { confirm, second, db };
  }

  it('renames many items in one call: one card pairs each item, with its list, with its new title', async () => {
    const rename = at('c1', 'rename_item', {
      renames: [
        { itemId: '⟦I2⟧', name: 'Mleko' },
        { itemId: '⟦I3⟧', name: '⟦I1⟧ bio' },
      ],
    });
    const { confirm, second, db } = await confirmed(rename);
    expect(confirm).toEqual({
      type: 'confirm',
      data: {
        calls: [
          expect.objectContaining({
            kind: 'rename_item',
            items: [
              { id: item(2), name: 'mleko', list: GROCERIES },
              { id: item(3), name: 'chleb', list: GROCERIES },
            ],
            texts: ['Mleko', 'mąka bio'],
          }),
        ],
      },
    });
    expect(db.rpc.mock.calls).toEqual([
      ['rename_item', { p_item_id: item(2), p_title: 'Mleko' }],
      ['rename_item', { p_item_id: item(3), p_title: 'mąka bio' }],
    ]);
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c1', status: 'applied', code: null, message: null } });
    // Confirm clears every item handle in the call, the one in a title too; the answer keeps its marks.
    expect(['⟦I1⟧', '⟦I2⟧', '⟦I3⟧'].map((handle) => markOf(second.done?.conversation, handle))).toEqual([false, false, false]);
    expect(['⟦A1⟧', '⟦T1⟧'].map((handle) => markOf(second.done?.conversation, handle))).toEqual([true, true]);
  });

  // Step 7b's bug: a batch's result is an array, and its card read as `failed`.
  it('gives a confirmed add its outcome as applied', async () => {
    const { second } = await confirmed(at('c1', 'add_items', { listId: '⟦L1⟧', titles: ['⟦T1⟧'] }));
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c1', status: 'applied', code: null, message: null } });
  });

  it('gives a batch partly done partly_applied, with its counts', async () => {
    const binned = { data: 'target_deleted', error: null, status: 200 };
    const { second } = await confirmed(at('c1', 'set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I2⟧'], deleted: true }), database([
      { data: null, error: null, status: 204 },
      binned,
    ]));
    expect(second.events[0]).toEqual({
      type: 'outcome',
      data: { id: 'c1', status: 'partly_applied', code: null, message: null, counts: { done: 1, total: 2 } },
    });
    expect(second.done?.wrote).toBe(true);
  });
});

// Task 53: deferred tools, loaded with find_tools and called through call_tool, with the registry's
// own `unwrap`, `resolve` and `runTool`.
describe('deferred tools', () => {
  const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
  const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
  const BOB = 'aaaaaaaa-0000-4000-8000-000000000002';
  /** The map as earlier reads left it: ⟦L1⟧ Groceries, ⟦P1⟧ Bob. */
  const HANDLES = (() => {
    const map = new HandleMap();
    map.handle('list', LIST, 'Groceries');
    map.handle('person', BOB, 'Bob');
    return map.toJSON();
  })();
  const at = (id: string, name: string, input: unknown): ToolCall => ({ id, name, input });
  const load = (id: string, ...names: string[]) => at(id, 'find_tools', { names });
  const via = (id: string, name: string, input: unknown) => at(id, 'call_tool', { name, input });
  const INVITE = { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'reader' };

  /** The real registry over a database that applies every write. */
  function database() {
    const rpc = jest.fn(async () => ({ data: null, error: null, status: 204 }));
    return { ...registryOver({ rpc, from: jest.fn() }, ME), rpc, unwrap: registryUnwrap, cardFor };
  }

  const called = (rpc: jest.Mock, fn: string) => rpc.mock.calls.filter(([name]) => name === fn).length;
  const statuses = (events: ChatEvent[]) => events.flatMap((event) => (event.type === 'status' ? [event.data] : []));
  const resultsOf = (add: Add[]) => (add[0] as Extract<Add, { kind: 'results' }>).results;

  it('loads a tool, then runs a write and a device action through call_tool, each named as the real tool', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [load('c1', 'rename_list', 'set_theme')] },
      { stop: 'tools', calls: [via('c2', 'rename_list', { listId: '⟦L1⟧', name: 'Shop' }), via('c3', 'set_theme', { theme: 'night' })] },
      { stop: 'done', text: 'Done.' },
    ]);
    const db = database();
    const { events, done } = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    expect(statuses(events)).toEqual([{ tool: 'find_tools' }, { tool: 'rename_list' }, { tool: 'set_theme' }]);
    expect(events.filter(({ type }) => type === 'action')).toEqual([
      { type: 'action', data: { id: 'c3', name: 'set_theme', args: { theme: 'night' } } },
    ]);
    expect(resultsOf(seen[1])).toEqual([
      {
        callId: 'c1',
        content: {
          tools: [
            expect.objectContaining({ name: 'rename_list', inputSchema: expect.any(Object) }),
            expect.objectContaining({ name: 'set_theme', inputSchema: expect.any(Object) }),
          ],
        },
        isError: false,
      },
    ]);
    // Each result answers the `call_tool` call by its id.
    expect(resultsOf(seen[2])).toEqual([
      { callId: 'c2', content: expect.objectContaining({ status: 'applied' }), isError: false },
      { callId: 'c3', content: { status: 'sent_to_device' }, isError: false },
    ]);
    expect(called(db.rpc, 'rename_list')).toBe(1);
    expect(done?.wrote).toBe(true);
    expect(done?.conversation.loaded).toEqual(['rename_list', 'set_theme']);
  });

  // Task 57 (the owner, 2026-12-12): until then both were refused as `not_loaded`.
  it('runs a tool loaded in the same message, and one never loaded, and the call loads neither', async () => {
    const REMOVE = { listId: '⟦L1⟧', userId: '⟦P1⟧' };
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [load('c1', 'invite'), via('c2', 'invite', INVITE), via('c3', 'remove_member', REMOVE)] },
      { stop: 'tools', calls: [load('c4', 'remove_member')] },
      { stop: 'done', text: 'Invited.' },
    ]);
    const db = database();
    const first = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    expect(statuses(first.events)).toEqual([{ tool: 'find_tools' }, { tool: 'invite' }, { tool: 'remove_member' }]);
    expect(first.events.find(({ type }) => type === 'confirm')).toEqual({
      type: 'confirm',
      data: {
        calls: [
          expect.objectContaining({ id: 'c2', kind: 'invite', person: { id: BOB, name: 'Bob' } }),
          expect.objectContaining({ id: 'c3', kind: 'remove_member' }),
        ],
      },
    });
    // Only `find_tools` loads a tool.
    expect(first.done?.conversation.loaded).toEqual(['invite']);

    const second = await turn({ adapter, ...db, conversation: first.done!.conversation, decisions: { c2: 'confirm', c3: 'cancel' } });
    expect(called(db.rpc, 'invite_to_list')).toBe(1);
    expect(called(db.rpc, 'remove_member')).toBe(0);
    expect(resultsOf(seen[1]).map(({ callId }) => callId)).toEqual(['c1', 'c2', 'c3']);
    expect(resultsOf(seen[1])[1]).toEqual({ callId: 'c2', content: { status: 'applied', code: null, message: null }, isError: false });
    // The tool called before its load is loaded for real later, never `already_loaded`.
    expect(resultsOf(seen[2])).toEqual([
      {
        callId: 'c4',
        content: { tools: [expect.objectContaining({ name: 'remove_member', inputSchema: expect.any(Object) })] },
        isError: false,
      },
    ]);
    expect(second.done?.conversation.loaded).toEqual(['invite', 'remove_member']);
  });

  it('says a refused input of a tool not loaded yet was written without its schema', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [load('c1', 'invite'), via('c2', 'invite', { listId: '⟦L1⟧', userId: '⟦P1⟧' })] },
      { stop: 'done', text: 'Loaded.' },
    ]);
    const db = database();
    const { events } = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    expect(statuses(events)).toEqual([{ tool: 'find_tools' }, { tool: 'invite', invalid: true }]);
    expect(resultsOf(seen[1])[1]).toEqual({
      callId: 'c2',
      content: {
        error: 'invalid_input',
        message:
          'input.role is missing. invite was not loaded when you called it, so you wrote this input without its ' +
          'schema: read the schema in the find_tools result that loads it before you call it again.',
      },
      isError: true,
    });
    expect(called(db.rpc, 'invite_to_list')).toBe(0);
  });

  it('refuses a direct call of a deferred tool, loaded or not', async () => {
    const { adapter, seen } = scripted([{ stop: 'tools', calls: [at('c1', 'invite', INVITE)] }, { stop: 'done', text: 'No.' }]);
    const db = database();
    const { events } = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES, loaded: ['invite'] }) });

    expect(statuses(events)).toEqual([{ tool: 'invite', invalid: true }]);
    expect(resultsOf(seen[1])).toEqual([
      {
        callId: 'c1',
        content: {
          error: 'unknown_tool',
          message: 'There is no tool named invite in your tool list. Load it with find_tools, then call it with call_tool.',
        },
        isError: true,
      },
    ]);
    expect(called(db.rpc, 'invite_to_list')).toBe(0);
  });

  it('pauses a call through call_tool on its card as the real tool, and runs it once confirmed', async () => {
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [via('c1', 'invite', INVITE)] },
      { stop: 'done', text: 'Invited.' },
    ]);
    const db = database();
    const first = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES, loaded: ['invite'] }) });

    expect(statuses(first.events)).toEqual([{ tool: 'invite' }]);
    expect(first.events.find(({ type }) => type === 'confirm')).toEqual({
      type: 'confirm',
      data: { calls: [expect.objectContaining({ id: 'c1', kind: 'invite', person: { id: BOB, name: 'Bob' } })] },
    });
    const paused = first.done!.conversation;
    expect(paused.pending?.calls).toEqual([expect.objectContaining({ id: 'c1', name: 'invite', input: INVITE })]);
    // A paused conversation keeps its loaded tools.
    expect(paused.loaded).toEqual(['invite']);
    expect(called(db.rpc, 'invite_to_list')).toBe(0);

    const second = await turn({ adapter, ...db, conversation: paused, decisions: { c1: 'confirm' } });
    expect(second.events[0]).toEqual({ type: 'outcome', data: { id: 'c1', status: 'applied', code: null, message: null } });
    expect(called(db.rpc, 'invite_to_list')).toBe(1);
    expect(resultsOf(seen[1])).toEqual([{ callId: 'c1', content: { status: 'applied', code: null, message: null }, isError: false }]);
    expect(second.done?.conversation.loaded).toEqual(['invite']);
  });

  it('counts a call_tool call of a core tool as a copy of the same direct call (step 7)', async () => {
    const READ = { bin: false, query: 'Groceries', after: null };
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [at('c1', 'list_lists', READ), via('c2', 'list_lists', READ), via('c3', 'list_lists', { ...READ, query: 'Shop' })] },
      { stop: 'done', text: 'Read.' },
    ]);
    const runTool = jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async ({ call }) => ({
      result: { callId: call.id, content: { ran: call.name }, isError: false },
      wrote: false,
    }));
    const { events } = await turn({ adapter, ...database(), runTool, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    expect(statuses(events)).toEqual([{ tool: 'list_lists' }, { tool: 'list_lists', invalid: true }, { tool: 'list_lists' }]);
    expect(runTool.mock.calls.map(([{ call }]) => call.id)).toEqual(['c1', 'c3']);
    expect(resultsOf(seen[1])[1]).toEqual({ callId: 'c2', content: DUPLICATE_CALL, isError: true });
  });

  // Task 57: compared with their left-out nullable fields as null, as `unwrap` hands them on.
  it('counts a call that leaves out a nullable field as a copy of one that sends it null', async () => {
    const { adapter, seen } = scripted([
      {
        stop: 'tools',
        calls: [at('c1', 'list_lists', { bin: false, query: 'Groceries' }), via('c2', 'list_lists', { bin: false, query: 'Groceries', after: null })],
      },
      { stop: 'done', text: 'Read.' },
    ]);
    const runTool = jest.fn<ReturnType<RunTool>, Parameters<RunTool>>(async ({ call }) => ({
      result: { callId: call.id, content: { ran: call.name }, isError: false },
      wrote: false,
    }));
    const { events } = await turn({ adapter, ...database(), runTool, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    expect(statuses(events)).toEqual([{ tool: 'list_lists' }, { tool: 'list_lists', invalid: true }]);
    expect(runTool.mock.calls.map(([{ call }]) => call.id)).toEqual(['c1']);
    expect(resultsOf(seen[1])[1]).toEqual({ callId: 'c2', content: DUPLICATE_CALL, isError: true });
  });

  it('shows one card for a card call copied in its message, and runs it once confirmed (step 7)', async () => {
    const REMOVE = { listId: '⟦L1⟧', userId: '⟦P1⟧' };
    const { adapter, seen } = scripted([
      { stop: 'tools', calls: [via('c1', 'remove_member', REMOVE), via('c2', 'remove_member', REMOVE)] },
      { stop: 'done', text: 'Removed.' },
    ]);
    const db = database();
    const first = await turn({ adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES, loaded: ['remove_member'] }) });

    expect(statuses(first.events)).toEqual([{ tool: 'remove_member' }, { tool: 'remove_member', invalid: true }]);
    expect(first.events.find(({ type }) => type === 'confirm')).toEqual({
      type: 'confirm',
      data: { calls: [expect.objectContaining({ id: 'c1', kind: 'remove_member' })] },
    });

    await turn({ adapter, ...db, conversation: first.done!.conversation, decisions: { c1: 'confirm' } });
    expect(called(db.rpc, 'remove_member')).toBe(1);
    expect(resultsOf(seen[1])).toEqual([
      { callId: 'c1', content: { status: 'applied', code: null, message: null }, isError: false },
      { callId: 'c2', content: DUPLICATE_CALL, isError: true },
    ]);
  });

  it('reads the loaded tools back on the next request, and answers a second load already_loaded', async () => {
    const one = scripted([{ stop: 'tools', calls: [load('c1', 'set_theme')] }, { stop: 'done', text: 'Loaded.' }]);
    const db = database();
    const first = await turn({ adapter: one.adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES }) });
    expect(first.done?.conversation.loaded).toEqual(['set_theme']);

    const two = scripted([
      { stop: 'tools', calls: [load('c2', 'set_theme', 'set_sort'), via('c3', 'set_theme', { theme: 'day' })] },
      { stop: 'done', text: 'Day.' },
    ]);
    const second = await turn({ adapter: two.adapter, ...db, conversation: first.done!.conversation, text: 'day theme' });

    expect(statuses(second.events)).toEqual([{ tool: 'find_tools' }, { tool: 'set_theme' }]);
    expect(resultsOf(two.seen[1])[0].content).toEqual({
      tools: [{ name: 'set_theme', status: 'already_loaded' }, expect.objectContaining({ name: 'set_sort' })],
    });
    expect(second.done?.conversation.loaded).toEqual(['set_theme', 'set_sort']);
  });

  it('refuses a load of only tools loaded earlier, and still runs the call beside it', async () => {
    const one = scripted([{ stop: 'tools', calls: [load('c1', 'set_theme')] }, { stop: 'done', text: 'Loaded.' }]);
    const db = database();
    const first = await turn({ adapter: one.adapter, ...db, conversation: conversationOf({ transcript: [], handles: HANDLES }) });

    const two = scripted([
      { stop: 'tools', calls: [load('c2', 'set_theme'), via('c3', 'set_theme', { theme: 'day' })] },
      { stop: 'done', text: 'Day.' },
    ]);
    const second = await turn({ adapter: two.adapter, ...db, conversation: first.done!.conversation, text: 'day theme' });

    expect(statuses(second.events)).toEqual([{ tool: 'find_tools', invalid: true }, { tool: 'set_theme' }]);
    expect(resultsOf(two.seen[1])[0]).toEqual({
      callId: 'c2',
      content: {
        error: 'invalid_input',
        message:
          'set_theme is already loaded: its definition is in an earlier find_tools result. Every tool you loaded ' +
          'stays loaded for the whole conversation, so call it with call_tool now and never load a tool twice.',
      },
      isError: true,
    });
    expect(second.done?.conversation.loaded).toEqual(['set_theme']);
  });
});
