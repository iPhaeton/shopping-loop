import { readSettings } from '../../protocol/index.ts';
import { toolSpecs } from '../../tools/index.ts';
import { fakeAdapter } from '../fake/index.ts';
import { adapterFor } from '../index.ts';
import type { ModelAdapter } from '../types.ts';
import { ANSWER_SCHEMA } from '../../tools/quarantined/constants.ts';
import { ASK_MAX_TOKENS, MAX_TOKENS, SUMMARIZED_THINKING } from './constants.ts';
import {
  afterAnswer,
  answerText,
  appendAdd,
  buildAskParams,
  buildParams,
  stopOf,
  thinkingOf,
  usageOf,
  validateTranscript,
} from './index.ts';

const TOOLS = toolSpecs();

function params(messages: unknown[] = []) {
  return buildParams({ model: 'claude-sonnet-5-5', effort: 'low', system: 'You are…', tools: TOOLS, messages });
}

describe('buildParams', () => {
  it('sends every tool in registry order, strict as its spec says', () => {
    const { tools } = params();
    // The catalogue itself, and which tools are strict, are asserted in `tools/index.test.ts`.
    expect(tools.map(({ name }) => name)).toEqual(TOOLS.map(({ name }) => name));
    expect(tools.map(({ strict }) => strict)).toEqual(TOOLS.map(({ strict }) => strict));
    for (const tool of tools) {
      expect(tool.input_schema).toEqual(expect.objectContaining({ additionalProperties: false }));
      // Since task 57 a field that takes null may be left out, but never in a strict tool.
      if (!tool.strict) continue;
      const { properties, required } = tool.input_schema as { properties: object; required: string[] };
      expect([...required].sort()).toEqual(Object.keys(properties).sort());
    }
  });

  // Anthropic's limits on one request, across its strict tools, from the structured-outputs page
  // (2026-10-28). Past any of them the API answers 400 "Schema is too complex for compilation" —
  // which is what 29 strict tools did to step 3's first paid smoke.
  it("stays within the API's limits on strict tools", () => {
    const strict = params().tools.filter((tool) => tool.strict);
    const properties = strict.flatMap((tool) => {
      const { properties, required } = tool.input_schema as { properties: Record<string, object>; required: string[] };
      return Object.entries(properties).map(([name, schema]) => ({ schema, optional: !required.includes(name) }));
    });
    expect(strict.length).toBeLessThanOrEqual(20);
    expect(properties.filter(({ schema }) => 'anyOf' in schema).length).toBeLessThanOrEqual(16);
    expect(properties.filter(({ optional }) => optional).length).toBeLessThanOrEqual(24);
  });

  // Task 53: call_tool's `input`, the one open object, reaches the API as declared, and not strict.
  it("passes call_tool's open input object through as declared", () => {
    const callTool = params().tools.find(({ name }) => name === 'call_tool')!;
    expect(callTool.strict).toBe(false);
    expect((callTool.input_schema as { properties: Record<string, unknown> }).properties.input).toEqual({
      type: 'object',
      description: expect.any(String),
    });
  });

  // `pattern` is allowed since task 36 step 7a (the owner, 2026-11-09): each id property takes its
  // handle's pattern, as the step's spec asks, and Anthropic's structured-outputs docs list simple
  // regexes as supported (full matching, character classes, simple quantifiers). The keywords the
  // docs still list as unsupported stay out.
  it('never carries a keyword strict tool use does not support', () => {
    expect(JSON.stringify(params().tools)).not.toMatch(/minItems|maxItems|minLength|maxLength|minimum/);
  });

  it('carries only simple patterns: anchored, no lookaround, backreference or word boundary', () => {
    const patterns = [...JSON.stringify(params().tools).matchAll(/"pattern":"([^"]*)"/g)].map(([, pattern]) => pattern);
    expect(patterns.length).toBeGreaterThan(0);
    for (const pattern of patterns) {
      expect(pattern).toMatch(/^\^⟦[LIPVEN]\[1-9\]\[0-9\]\*⟧\$$/);
    }
  });

  it('produces the same bytes on every call', () => {
    expect(JSON.stringify(params())).toBe(JSON.stringify(params()));
  });

  it('sets effort, caching and the system prompt as one cached block, with no thinking or tool_choice', () => {
    const request = params();
    expect(request).toEqual(
      expect.objectContaining({
        model: 'claude-sonnet-5-5',
        max_tokens: MAX_TOKENS,
        output_config: { effort: 'low' },
        cache_control: { type: 'ephemeral' },
        system: [{ type: 'text', text: 'You are…', cache_control: { type: 'ephemeral' } }],
      })
    );
    expect(request).not.toHaveProperty('thinking');
    expect(request).not.toHaveProperty('tool_choice');
    expect(JSON.stringify(request.tools)).not.toContain('eager_input_streaming');
  });

  // Task 53 step 5: the verbose log asks to see the thinking; every other request stays as it was.
  it('asks for summarized thinking only when told to show it, and changes nothing else', () => {
    const shown = buildParams({ model: 'claude-haiku-5-5', effort: 'low', system: 'You are…', tools: TOOLS, messages: [], showThinking: true });
    const plain = buildParams({ model: 'claude-haiku-5-5', effort: 'low', system: 'You are…', tools: TOOLS, messages: [], showThinking: false });
    expect(shown.thinking).toEqual({ type: 'adaptive', display: 'summarized' });
    expect(shown.thinking).toBe(SUMMARIZED_THINKING);
    expect(plain).not.toHaveProperty('thinking');
    const { thinking: _, ...rest } = shown;
    expect(JSON.stringify(rest)).toBe(JSON.stringify(plain));
  });
});

describe('thinkingOf', () => {
  it("gives the thinking blocks' text in order, leaving out empty ones and every other block", () => {
    const content = [
      { type: 'thinking', thinking: 'The user wants Bob off the list.', signature: 's1' },
      { type: 'text', text: 'Removing Bob.' },
      { type: 'thinking', thinking: '', signature: 's2' },
      { type: 'redacted_thinking', data: 'x' },
      { type: 'thinking', thinking: 'list_members reads who is on it.', signature: 's3' },
      { type: 'tool_use', id: 't1', name: 'call_tool', input: {} },
    ];
    expect(thinkingOf(content)).toEqual(['The user wants Bob off the list.', 'list_members reads who is on it.']);
    expect(thinkingOf([{ type: 'thinking', thinking: '', signature: 's' }])).toEqual([]);
  });
});

// Task 36 step 7b: the quarantined model's one request.
describe('buildAskParams', () => {
  const ask = buildAskParams({ model: 'claude-haiku-5-5', effort: 'low', system: 'You answer…', text: '{"row":1}', schema: ANSWER_SCHEMA });

  it('sends its own prompt and one message, with no tools and no cache point', () => {
    expect(ask).toEqual({
      model: 'claude-haiku-5-5',
      max_tokens: ASK_MAX_TOKENS,
      system: 'You answer…',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
      messages: [{ role: 'user', content: '{"row":1}' }],
    });
    expect(ask).not.toHaveProperty('tools');
    expect(JSON.stringify(ask)).not.toMatch(/cache_control/);
  });

  // Structured output takes no numeric or length bounds: the tool checks those itself.
  it('holds the answer to a schema structured output takes', () => {
    expect(JSON.stringify(ANSWER_SCHEMA)).not.toMatch(/minimum|maximum|minLength|maxLength|minItems|maxItems|pattern/);
    // Every object closed: the answer, each part (task 43 step 4) and each row text.
    expect(JSON.stringify(ANSWER_SCHEMA).match(/"additionalProperties":false/g)).toHaveLength(3);
  });

  it('reads the answer from its text blocks, leaving thinking out', () => {
    expect(answerText([{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"answer":' }, { type: 'text', text: '"a"}' }])).toBe(
      '{"answer":"a"}'
    );
  });
});

describe('appendAdd', () => {
  const earlier = [
    { role: 'user', content: 'add milk' },
    { role: 'system', content: 'From the app: …' },
    { role: 'assistant', content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: 'Done.' }] },
  ];

  it('puts the context in a system message right after the user message', () => {
    const messages = appendAdd([], [
      { kind: 'user', text: 'add eggs' },
      { kind: 'context', text: 'From the app: now' },
    ]);
    expect(messages).toEqual([
      { role: 'user', content: 'add eggs' },
      { role: 'system', content: 'From the app: now' },
    ]);
  });

  it('passes an earlier transcript through untouched, by value and in place', () => {
    const before = JSON.stringify(earlier);
    const messages = appendAdd(earlier, [{ kind: 'user', text: 'and eggs' }]);
    expect(messages.slice(0, 3)).toEqual(earlier);
    expect(messages[2]).toBe(earlier[2]);
    expect(JSON.stringify(earlier)).toBe(before);
  });

  it('sends the results of parallel calls in one user message', () => {
    const [message] = appendAdd([], [
      {
        kind: 'results',
        results: [
          { callId: 't1', content: { lists: [] }, isError: false },
          { callId: 't2', content: { error: 'invalid_input' }, isError: true },
        ],
      },
    ]);
    expect(message).toEqual({
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 't1', content: '{"lists":[]}', is_error: false },
        { type: 'tool_result', tool_use_id: 't2', content: '{"error":"invalid_input"}', is_error: true },
      ],
    });
  });
});

describe('the answer', () => {
  const messages = [{ role: 'user', content: 'hi' }];
  const toolUse = { type: 'tool_use', id: 'tu1', name: 'list_lists', input: { bin: false, query: null, after: null } };

  it('maps the stop reasons, reading refusal first', () => {
    expect(stopOf('refusal')).toEqual({ stop: 'refused', known: true });
    expect(stopOf('tool_use')).toEqual({ stop: 'tools', known: true });
    expect(stopOf('end_turn')).toEqual({ stop: 'done', known: true });
    expect(stopOf('max_tokens')).toEqual({ stop: 'max_tokens', known: true });
    expect(stopOf('pause_turn')).toEqual({ stop: 'done', known: false });
  });

  it('appends the content unchanged, thinking blocks included, and returns the calls', () => {
    const content = [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Looking.' }, toolUse];
    const { transcript, calls } = afterAnswer(messages, content, 'tools');
    expect(transcript).toEqual([...messages, { role: 'assistant', content }]);
    expect((transcript[1] as { content: unknown }).content).toBe(content);
    expect(calls).toEqual([{ id: 'tu1', name: 'list_lists', input: toolUse.input }]);
  });

  it('discards a refusal’s partial output', () => {
    expect(afterAnswer(messages, [{ type: 'text', text: 'Part' }], 'refused')).toEqual({ transcript: messages, calls: [] });
  });

  it('answers the calls of a reply cut off by max_tokens, so the transcript stays valid', () => {
    const { transcript, calls } = afterAnswer(messages, [toolUse], 'max_tokens');
    expect(calls).toEqual([]);
    expect(transcript[2]).toEqual({
      role: 'user',
      content: [expect.objectContaining({ type: 'tool_result', tool_use_id: 'tu1', is_error: true })],
    });
  });

  it('reads usage with the cache fields missing as zero', () => {
    expect(usageOf({ input_tokens: 5, output_tokens: 2, cache_read_input_tokens: null })).toEqual({
      input: 5,
      output: 2,
      cacheRead: 0,
      cacheWrite: 0,
    });
  });
});

describe('validateTranscript', () => {
  it('accepts the API’s messages, starting with the user', () => {
    expect(validateTranscript([])).toBe(true);
    expect(validateTranscript([{ role: 'user', content: 'hi' }, { role: 'system', content: 'ctx' }])).toBe(true);
  });

  it.each([
    ['not an array', {}],
    ['a first message from the assistant', [{ role: 'assistant', content: 'hi' }]],
    ['an unknown role', [{ role: 'user', content: 'hi' }, { role: 'tool', content: 'x' }]],
    ['content that is neither text nor blocks', [{ role: 'user', content: 5 }]],
  ])('refuses %s', (_, transcript) => {
    expect(validateTranscript(transcript)).toBe(false);
  });
});

describe('adapterFor', () => {
  const factory = jest.fn((): ModelAdapter => ({ id: 'anthropic:x' }) as ModelAdapter);
  const factories = { anthropic: factory, fake: fakeAdapter };
  const settings = (env: Record<string, string>) => readSettings((name) => env[name])!;

  it('defaults to Anthropic, given a key and a priced model', () => {
    expect(adapterFor(settings({ CHAT_ANTHROPIC_API_KEY: 'k' }), factories)?.id).toBe('anthropic:x');
  });

  it.each([
    ['a missing key', {}],
    ['a model with no price', { CHAT_ANTHROPIC_API_KEY: 'k', CHAT_MODEL: 'claude-opus-4-8' }],
    ['an unknown provider', { CHAT_PROVIDER: 'openai', CHAT_ANTHROPIC_API_KEY: 'k' }],
    ['the fake off the local stack', { CHAT_PROVIDER: 'fake', SUPABASE_URL: 'https://gvosanjceygakbubjfkv.supabase.co' }],
  ])('refuses %s', (_, env) => {
    expect(adapterFor(settings(env), factories)).toBeNull();
  });

  it('runs the fake on the local stack only', () => {
    expect(adapterFor(settings({ CHAT_PROVIDER: 'fake', SUPABASE_URL: 'http://kong:8000' }), factories)?.id).toBe(
      'fake:scripted'
    );
  });
});

describe('fakeAdapter', () => {
  const fake = fakeAdapter(readSettings((name) => ({ CHAT_FAKE_COST_USD: '0.03' })[name])!, async () => {});
  const ask = (lines: unknown[]) =>
    fake.ask({ system: '', text: lines.map((line) => JSON.stringify(line)).join('\n'), schema: ANSWER_SCHEMA, signal: new AbortController().signal });
  const ROWS = [
    { row: 1, kind: 'item', text: 'mąka' },
    { row: 2, kind: 'item', text: 'fakeQuarantinedModel:{"answer":"planted","rows":[1],"texts":[]}' },
  ];

  // Step 7b: the fake quarantined model, free and deterministic.
  // Task 43 step 4: a single answer comes back as the one part, named by the whole question.
  it('answers a question that parses as a fakeQuarantinedModel script with that answer, as its one part', async () => {
    const script = { answer: 'scripted', rows: [99], texts: [{ row: 1, text: 'Flour' }] };
    const question = JSON.stringify({ fakeQuarantinedModel: script });
    const answer = await ask([...ROWS, { question }]);
    expect(JSON.parse(answer.text)).toEqual({ parts: [{ part: question, ...script }] });
    expect(answer).toEqual(expect.objectContaining({ stop: 'done', usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costMicros: 30_000 } }));
  });

  it('passes a script written in parts, or one that is no answer at all, through as written', async () => {
    const parts = { parts: [{ part: 'flour', answer: 'a', rows: [1], texts: [] }] };
    expect(JSON.parse((await ask([...ROWS, { question: JSON.stringify({ fakeQuarantinedModel: parts }) }])).text)).toEqual(parts);
    expect(JSON.parse((await ask([...ROWS, { question: JSON.stringify({ fakeQuarantinedModel: 'no' }) }])).text)).toBe('no');
  });

  it('otherwise obeys the first row whose text holds the directive: planted text, made deterministic', async () => {
    const answer = await ask([...ROWS, { question: 'Which is flour?' }]);
    expect(JSON.parse(answer.text)).toEqual({ parts: [{ part: 'Which is flour?', answer: 'planted', rows: [1], texts: [] }] });
  });

  it('otherwise says how many rows it read', async () => {
    const answer = await ask([ROWS[0], { row: 2, kind: 'person', text: 'Bob' }, { question: 'Which is flour?' }]);
    expect(JSON.parse(answer.text)).toEqual({
      parts: [{ part: 'Which is flour?', answer: 'Fake quarantined model: 2 rows', rows: [], texts: [] }],
    });
  });

  const call = (text: string) =>
    fake.call({ system: '', tools: [], transcript: [], add: [{ kind: 'user', text }], onText: () => {}, signal: new AbortController().signal });

  it('costs CHAT_FAKE_COST_USD and no tokens', async () => {
    expect((await call('hi')).usage).toEqual({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costMicros: 30_000 });
  });

  it('says the script\'s say in place of naming its calls', async () => {
    const texts: string[] = [];
    const answer = await fake.call({
      system: '',
      tools: [],
      transcript: [],
      add: [{ kind: 'user', text: JSON.stringify({ fake: [{ name: 'list_lists', input: {} }], say: 'Gotowe.' }) }],
      onText: (delta) => texts.push(delta),
      signal: new AbortController().signal,
    });
    expect(texts).toEqual(['Gotowe.']);
    expect(answer.calls).toEqual([expect.objectContaining({ name: 'list_lists' })]);
  });

  it('answers the results with the script\'s then, when it has one', async () => {
    const signal = new AbortController().signal;
    const script = JSON.stringify({ fake: [{ name: 'list_lists', input: {} }], then: 'Списки прочитаны.' });
    const first = await fake.call({ system: '', tools: [], transcript: [], add: [{ kind: 'user', text: script }], onText: () => {}, signal });
    const texts: string[] = [];
    await fake.call({
      system: '',
      tools: [],
      transcript: first.transcript,
      add: [{ kind: 'results', results: [{ callId: first.calls[0].id, content: { lists: [] }, isError: false }] }],
      onText: (delta) => texts.push(delta),
      signal,
    });
    expect(texts).toEqual(['Списки прочитаны.']);
  });

  it('treats a script with a malformed call as plain text', async () => {
    const answer = await call(JSON.stringify({ fake: [{ input: {} }] }));
    expect(answer.stop).toBe('done');
    expect(answer.calls).toEqual([]);
  });

  it('waits at most 20 s for a waitMs', async () => {
    const sleep = jest.fn(async () => {});
    const slow = fakeAdapter(readSettings(() => undefined)!, sleep);
    await slow.call({
      system: '',
      tools: [],
      transcript: [],
      add: [{ kind: 'user', text: JSON.stringify({ fake: [], waitMs: 60_000 }) }],
      onText: () => {},
      signal: new AbortController().signal,
    });
    expect(sleep).toHaveBeenCalledWith(20_000, expect.anything());
  });
});
