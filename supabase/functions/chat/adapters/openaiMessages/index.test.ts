import { toolSpecs } from '../../tools/index.ts';
import { PRICES } from '../../usage/constants.ts';
import { costMicros, priceOf } from '../../usage/index.ts';
import { FORMS, MAX_TOKENS } from './constants.ts';
import {
  afterAnswer,
  answerText,
  appendAdd,
  assembler,
  buildAskParams,
  buildParams,
  formOf,
  inputOf,
  reasoningEffortFor,
  stopOf,
  usageOf,
  validateTranscript,
} from './index.ts';
import type { Chunk } from './types.ts';

const TOOLS = toolSpecs();
const PART = formOf('scaleway:qwen3.5-397b-a17b');
const JOINED = { ...PART, context: 'joined' as const };

function params(messages: unknown[] = [], form = PART) {
  return buildParams({ model: 'qwen3.5-397b-a17b', form, effort: 'low', system: 'You are…', tools: TOOLS, messages });
}

/** Runs chunks through the assembler, collecting the text it streamed. */
function assemble(chunks: Chunk[]) {
  const texts: string[] = [];
  const answer = assembler((delta) => texts.push(delta));
  for (const chunk of chunks) answer.push(chunk);
  return { ...answer.result(), texts };
}

describe('buildParams', () => {
  it('puts the system prompt first, byte for byte, and streams', () => {
    const request = params([{ role: 'user', content: 'hi' }]);
    expect(request.messages).toEqual([
      { role: 'system', content: 'You are…' },
      { role: 'user', content: 'hi' },
    ]);
    expect(request).toEqual(expect.objectContaining({ model: 'qwen3.5-397b-a17b', max_tokens: MAX_TOKENS, stream: true }));
    expect(request.tool_choice).toBe('auto');
  });

  it('sends every tool in registry order, as a function strict as its spec says', () => {
    const { tools } = params();
    expect(tools.map(({ function: fn }) => fn.name)).toEqual(TOOLS.map(({ name }) => name));
    expect(tools.map(({ function: fn }) => fn.strict)).toEqual(TOOLS.map(({ strict }) => strict));
    expect(tools[0]).toEqual({
      type: 'function',
      function: {
        name: TOOLS[0].name,
        description: TOOLS[0].description,
        parameters: TOOLS[0].inputSchema,
        strict: TOOLS[0].strict,
      },
    });
  });

  // Task 53: call_tool's `input`, the one open object, reaches the host as declared, and not strict.
  it("passes call_tool's open input object through as declared", () => {
    const callTool = params().tools.find(({ function: fn }) => fn.name === 'call_tool')!;
    expect(callTool.function.strict).toBe(false);
    expect((callTool.function.parameters as { properties: Record<string, unknown> }).properties.input).toEqual({
      type: 'object',
      description: expect.any(String),
    });
  });

  it('drops strict for a host that rejects it', () => {
    const { tools } = params([], { ...PART, strict: false });
    expect(tools.some(({ function: fn }) => 'strict' in fn)).toBe(false);
  });

  it('asks for usage in the stream only where the host takes stream_options', () => {
    expect(params().stream_options).toEqual({ include_usage: true });
    expect(params([], formOf('mistral:mistral-small-2603'))).not.toHaveProperty('stream_options');
  });

  it('produces the same bytes on every call', () => {
    expect(JSON.stringify(params())).toBe(JSON.stringify(params()));
  });
});

// Task 36 step 7b: the quarantined model on these put-aside hosts, unverified against any of them.
describe('buildAskParams', () => {
  it('sends its own prompt and one message, with no tools', () => {
    const ask = buildAskParams({ model: 'qwen3.5-397b-a17b', form: PART, effort: 'low', system: 'You answer…', text: 'rows' });
    expect(ask.messages).toEqual([
      { role: 'system', content: 'You answer…' },
      { role: 'user', content: 'rows' },
    ]);
    expect(ask).not.toHaveProperty('tools');
    expect(ask).not.toHaveProperty('tool_choice');
  });

  it('reads the answer’s text, whole or in parts', () => {
    expect(answerText(assemble([{ choices: [{ delta: { content: '{"a":' } }] }, { choices: [{ delta: { content: '1}' } }] }]))).toBe('{"a":1}');
  });
});

describe('reasoning effort', () => {
  it('gives each reasoning model its lowest value at low, the stack’s own effort', () => {
    expect(reasoningEffortFor(formOf('scaleway:qwen3.5-397b-a17b'), 'low')).toBe('none');
    expect(reasoningEffortFor(formOf('scaleway:gemma-4-26b-a4b-it'), 'low')).toBe('none');
    expect(reasoningEffortFor(formOf('mistral:mistral-small-2603'), 'low')).toBe('none');
    // gpt-oss can't turn reasoning off.
    expect(reasoningEffortFor(formOf('scaleway:gpt-oss-120b'), 'low')).toBe('low');
  });

  it('maps x-chat-effort where the model takes the value, and the lowest otherwise', () => {
    expect(reasoningEffortFor(formOf('scaleway:gpt-oss-120b'), 'medium')).toBe('medium');
    expect(reasoningEffortFor(formOf('mistral:mistral-small-2603'), 'high')).toBe('high');
    expect(reasoningEffortFor(formOf('mistral:mistral-small-2603'), 'medium')).toBe('none');
  });

  it('sends none to a model that takes none', () => {
    expect(reasoningEffortFor(formOf('scaleway:qwen3-235b-a22b-instruct-2507'), 'high')).toBeNull();
    expect(params([], formOf('scaleway:qwen3-235b-a22b-instruct-2507'))).not.toHaveProperty('reasoning_effort');
    expect(params().reasoning_effort).toBe('none');
  });

  it('has a form for every open model that has a price', () => {
    const open = Object.keys(PRICES).filter((id) => !id.startsWith('anthropic:'));
    expect(open.length).toBeGreaterThan(0);
    for (const id of open) expect(Object.hasOwn(FORMS, id)).toBe(true);
  });
});

describe('appendAdd', () => {
  const earlier = [
    { role: 'user', content: [{ type: 'text', text: 'add milk' }, { type: 'text', text: 'From the app: …' }] },
    {
      role: 'assistant',
      content: null,
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'list_lists', arguments: '{}' } }],
      reasoning_content: 'kept as returned',
    },
    { role: 'tool', tool_call_id: 'c1', content: '{"lists":[]}' },
    { role: 'assistant', content: 'Done.' },
  ];

  it('puts the context in a second text part of the same user message', () => {
    expect(
      appendAdd(PART, [], [
        { kind: 'user', text: 'add eggs' },
        { kind: 'context', text: 'From the app:\nnow: x' },
      ])
    ).toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: 'add eggs' },
          { type: 'text', text: 'From the app:\nnow: x' },
        ],
      },
    ]);
  });

  it('joins them as one text, context first, for a host that refuses content arrays', () => {
    expect(
      appendAdd(JOINED, [], [
        { kind: 'user', text: 'add eggs' },
        { kind: 'context', text: 'From the app:\nnow: x' },
      ])
    ).toEqual([{ role: 'user', content: 'From the app:\nnow: x\n\nadd eggs' }]);
  });

  it('answers each call with its own tool message, in call order', () => {
    expect(
      appendAdd(PART, [], [
        {
          kind: 'results',
          results: [
            { callId: 'c1', content: { lists: [] }, isError: false },
            { callId: 'c2', content: { error: 'invalid_input' }, isError: true },
          ],
        },
      ])
    ).toEqual([
      { role: 'tool', tool_call_id: 'c1', content: '{"lists":[]}' },
      { role: 'tool', tool_call_id: 'c2', content: '{"error":"invalid_input"}' },
    ]);
  });

  it('passes an earlier transcript through untouched, by value and in place', () => {
    const before = JSON.stringify(earlier);
    const messages = appendAdd(PART, earlier, [{ kind: 'user', text: 'and eggs' }]);
    expect(messages.slice(0, 4)).toEqual(earlier);
    expect(messages[1]).toBe(earlier[1]);
    expect(messages[4]).toEqual({ role: 'user', content: 'and eggs' });
    expect(JSON.stringify(earlier)).toBe(before);
  });

  it('builds the request for a fixture transcript: system, history, then the new turn', () => {
    const messages = appendAdd(PART, earlier, [
      { kind: 'user', text: 'tick it' },
      { kind: 'context', text: 'From the app: …' },
    ]);
    const request = params(messages);
    expect(request.messages.map((message) => (message as { role: string }).role)).toEqual([
      'system',
      'user',
      'assistant',
      'tool',
      'assistant',
      'user',
    ]);
    expect(request.messages[2]).toEqual(expect.objectContaining({ reasoning_content: 'kept as returned' }));
  });
});

describe('assembler', () => {
  it('streams text as it comes', () => {
    const { texts, message } = assemble([
      { choices: [{ index: 0, delta: { role: 'assistant', content: 'Do' } }] },
      { choices: [{ index: 0, delta: { content: 'ne.' }, finish_reason: 'stop' }] },
    ]);
    expect(texts).toEqual(['Do', 'ne.']);
    expect(message).toEqual({ role: 'assistant', content: 'Done.' });
  });

  it('puts tool calls split across chunks back together, by index', () => {
    const { calls, message, finish } = assemble([
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'a1', function: { name: 'list_lists', arguments: '' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"bin":fal' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 1, id: 'a2', function: { name: 'get_account', arguments: '{}' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'se,"query":null,"after":null}' } }] } }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
    ]);
    expect(finish).toBe('tool_calls');
    expect(calls).toEqual([
      { id: 'a1', name: 'list_lists', arguments: '{"bin":false,"query":null,"after":null}' },
      { id: 'a2', name: 'get_account', arguments: '{}' },
    ]);
    expect(message).toEqual({
      role: 'assistant',
      content: null,
      tool_calls: [
        { id: 'a1', type: 'function', function: { name: 'list_lists', arguments: '{"bin":false,"query":null,"after":null}' } },
        { id: 'a2', type: 'function', function: { name: 'get_account', arguments: '{}' } },
      ],
    });
  });

  it('keeps a host’s reasoning fields on the assistant message, as returned, and never shows them', () => {
    const { texts, message } = assemble([
      { choices: [{ delta: { reasoning: 'The user ' } }] },
      { choices: [{ delta: { reasoning: 'wants milk.' } }] },
      { choices: [{ delta: { content: 'Added.' }, finish_reason: 'stop' }] },
    ]);
    expect(texts).toEqual(['Added.']);
    expect(message).toEqual({ role: 'assistant', content: 'Added.', reasoning: 'The user wants milk.' });
  });

  it('keeps content streamed as chunks, showing only their text', () => {
    const thinking = { type: 'thinking', thinking: [{ type: 'text', text: 'hmm' }] };
    const { texts, message } = assemble([
      { choices: [{ delta: { content: [thinking] } }] },
      { choices: [{ delta: { content: [{ type: 'text', text: 'Do' }] } }] },
      { choices: [{ delta: { content: 'ne.' }, finish_reason: 'stop' }] },
    ]);
    expect(texts).toEqual(['Do', 'ne.']);
    expect(message.content).toEqual([thinking, { type: 'text', text: 'Done.' }]);
  });

  it('keeps the usage from the last chunk, which has no choices', () => {
    const { usage } = assemble([
      { choices: [{ delta: { content: 'Hi' }, finish_reason: 'stop' }] },
      { choices: [], usage: { prompt_tokens: 5000, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 4096 } } },
    ]);
    expect(usage).toEqual({ prompt_tokens: 5000, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 4096 } });
  });

  it('gives an id to a call the host sent without one', () => {
    const { calls } = assemble([
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { name: 'get_account', arguments: '{}' } }] }, finish_reason: 'tool_calls' }] },
    ]);
    expect(calls[0].id).toBe('call_0');
  });
});

describe('the answer', () => {
  const messages = [{ role: 'user', content: 'hi' }];
  const withCalls = (args: string) =>
    assemble([
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'a1', function: { name: 'set_theme', arguments: args } }] } }] },
    ]);

  it('maps each stop reason', () => {
    expect(stopOf('tool_calls', true)).toEqual({ stop: 'tools', known: true });
    expect(stopOf('stop', false)).toEqual({ stop: 'done', known: true });
    expect(stopOf('length', false)).toEqual({ stop: 'max_tokens', known: true });
    expect(stopOf('content_filter', false)).toEqual({ stop: 'refused', known: true });
  });

  it('runs the calls of a stop that carries them, and reads a tool_calls with none as done', () => {
    expect(stopOf('stop', true)).toEqual({ stop: 'tools', known: false });
    expect(stopOf('tool_calls', false)).toEqual({ stop: 'done', known: false });
    expect(stopOf(null, false)).toEqual({ stop: 'done', known: false });
  });

  it('appends the assistant message whole and returns the calls with parsed input', () => {
    const answer = withCalls('{"theme":"night"}');
    const { transcript, calls } = afterAnswer(messages, answer, 'tools');
    expect(transcript).toEqual([...messages, answer.message]);
    expect(calls).toEqual([{ id: 'a1', name: 'set_theme', input: { theme: 'night' } }]);
  });

  it('passes arguments that do not parse on as text, which makes the call invalid', () => {
    const { calls } = afterAnswer(messages, withCalls('{"theme": "night"'), 'tools');
    expect(calls[0].input).toBe('{"theme": "night"');
    expect(inputOf('')).toEqual({});
    expect(inputOf('  ')).toEqual({});
  });

  it('discards a refusal’s partial output', () => {
    expect(afterAnswer(messages, assemble([{ choices: [{ delta: { content: 'Part' } }] }]), 'refused')).toEqual({
      transcript: messages,
      calls: [],
    });
  });

  it('answers the calls of a reply cut off by length, so the transcript stays valid', () => {
    const { transcript, calls } = afterAnswer(messages, withCalls('{"the'), 'max_tokens');
    expect(calls).toEqual([]);
    expect(transcript[2]).toEqual({
      role: 'tool',
      tool_call_id: 'a1',
      content: JSON.stringify({ error: 'not_run', message: 'The reply was cut off before this call ran.' }),
    });
  });
});

describe('usageOf', () => {
  it('counts cached prompt tokens as cache reads, and the rest as input', () => {
    expect(usageOf({ prompt_tokens: 5000, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 4096 } })).toEqual({
      input: 904,
      output: 40,
      cacheRead: 4096,
      cacheWrite: 0,
    });
  });

  it('counts every prompt token as input when the host reports no cached ones', () => {
    expect(usageOf({ prompt_tokens: 5000, completion_tokens: 40 })).toEqual({
      input: 5000,
      output: 40,
      cacheRead: 0,
      cacheWrite: 0,
    });
  });

  it('prices cached tokens at the host’s cached rate', () => {
    // 904 × 0.15 + 40 × 0.6 + 4,096 × 0.015 = 135.6 + 24 + 61.44 = 221.04, rounded up
    const usage = usageOf({ prompt_tokens: 5000, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 4096 } });
    expect(costMicros(priceOf('mistral:mistral-small-2603')!, usage)).toBe(222);
  });
});

describe('validateTranscript', () => {
  it('accepts user, assistant and tool messages, starting with the user', () => {
    expect(validateTranscript([])).toBe(true);
    expect(
      validateTranscript([
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: null, tool_calls: [] },
        { role: 'tool', tool_call_id: 'a', content: '{}' },
      ])
    ).toBe(true);
  });

  it.each([
    ['not an array', {}],
    ['a first message from the assistant', [{ role: 'assistant', content: 'hi' }]],
    ['a system message, which is never in the transcript', [{ role: 'user', content: 'hi' }, { role: 'system', content: 'x' }]],
    ['a message that is not an object', [{ role: 'user', content: 'hi' }, 'x']],
  ])('refuses %s', (_, transcript) => {
    expect(validateTranscript(transcript)).toBe(false);
  });
});
