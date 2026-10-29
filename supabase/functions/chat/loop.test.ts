import { fakeAdapter } from './adapters/fake.ts';
import { ModelFailure, type Add, type ModelAdapter, type Stop, type ToolCall } from './adapters/types.ts';
import { admit, runTurn, type RunTool, type UsageStore } from './loop.ts';
import { readSettings, type ChatEvent, type ChatRequest, type Conversation } from './protocol.ts';
import { problemOf, runTool as registryTool } from './tools/index.ts';
import { SessionRevoked } from './tools/outcome.ts';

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

function request(text: string, conversation: Conversation | null = null): ChatRequest {
  return {
    v: 1,
    conversation,
    input: { type: 'message', text },
    context: {
      locale: 'en',
      timeZone: 'UTC',
      now: '2026-10-27T12:00:00Z',
      screen: 'Lists',
      openList: null,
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

async function turn(options: {
  adapter?: ModelAdapter;
  text?: string;
  conversation?: Conversation | null;
  runTool?: RunTool;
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
    isInvalid: options.isInvalid ?? (() => false),
    usage: options.usage ?? memoryUsage().usage,
    userId: 'u1',
    prompt: 'p1',
    limitMicros: options.limitMicros ?? 250_000,
    maxCalls: options.maxCalls ?? 8,
    todayMicros: options.todayMicros ?? 0,
    request: request(options.text ?? 'hello', options.conversation ?? null),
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
    const conversation: Conversation = { v: 1, model: 'scripted:test', prompt: 'p1', transcript: ['earlier'], lastInputTokens: 5 };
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

  it.each(['sign_out', 'sign_out_everywhere', 'delete_account'])(
    "%s goes out after the message's other calls, then done, with no further model call",
    async (name) => {
      const { adapter, seen } = scripted([
        {
          stop: 'tools',
          calls: [
            at('c1', name, {}),
            at('c2', 'add_items', { listId: LIST, titles: ['Milk'] }),
            at('c3', 'set_theme', { theme: 'night' }),
          ],
        },
        { stop: 'done', text: 'never asked' },
      ]);
      const { runTool, rpc } = registry();
      const { events, done, logs } = await turn({ adapter, runTool });

      expect(events.map(({ type, data }) => [type, 'tool' in data ? data.tool : 'name' in data ? data.name : null])).toEqual([
        ['status', name],
        ['status', 'add_items'],
        ['status', 'set_theme'],
        ['action', 'set_theme'],
        ['action', name],
        ['done', null],
      ]);
      expect(events[4]).toEqual({ type: 'action', data: { id: 'c1', name, args: {} } });
      expect(seen).toHaveLength(1);
      expect(rpc).toHaveBeenCalledWith('add_item', expect.objectContaining({ p_title: 'Milk' }));
      expect(done?.wrote).toBe(true);

      // Every call keeps its result, so the conversation can go on if the app's call fails.
      const transcript = done?.conversation.transcript as Add[];
      expect(transcript[transcript.length - 1]).toEqual({
        kind: 'results',
        results: [
          { callId: 'c1', content: { status: 'sent_to_device' }, isError: false },
          expect.objectContaining({ callId: 'c2', isError: false }),
          { callId: 'c3', content: { status: 'sent_to_device' }, isError: false },
        ],
      });
      expect(logs[logs.length - 1]).toMatch(/^chat turn: session_action /);
    }
  );

  it('sends one session action per message: a second is answered not run', async () => {
    const { adapter } = scripted([
      { stop: 'tools', calls: [at('c1', 'sign_out', {}), at('c2', 'delete_account', {})] },
    ]);
    const { events, done } = await turn({ adapter, runTool: registry().runTool });

    expect(events.filter(({ type }) => type === 'action')).toEqual([
      { type: 'action', data: { id: 'c1', name: 'sign_out', args: {} } },
    ]);
    const transcript = done?.conversation.transcript as Add[];
    expect(transcript[transcript.length - 1]).toEqual({
      kind: 'results',
      results: [
        { callId: 'c1', content: { status: 'sent_to_device' }, isError: false },
        { callId: 'c2', content: expect.objectContaining({ error: 'not_run' }), isError: true },
      ],
    });
  });

  it('sends no session action, and no done, when the session is revoked mid-message', async () => {
    const { adapter } = scripted([
      { stop: 'tools', calls: [at('c1', 'delete_account', {}), at('c2', 'add_items', { listId: LIST, titles: ['Milk'] })] },
    ]);
    const revoked = jest.fn(async () => ({
      data: null,
      error: { code: '42501', message: 'this device has been signed out' },
      status: 403,
    }));
    const { events, done } = await turn({ adapter, runTool: registry(revoked as never).runTool });

    expect(done).toBeUndefined();
    expect(events.filter(({ type }) => type === 'action')).toEqual([]);
    expect(events[events.length - 1]).toEqual({ type: 'error', data: { code: '42501', message: 'this device has been signed out' } });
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
