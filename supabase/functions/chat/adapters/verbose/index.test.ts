import { readSettings } from '../../protocol/index.ts';
import { ANSWER_SCHEMA } from '../../tools/quarantined/constants.ts';
import { Aborted } from '../Aborted.ts';
import { LOCAL_SUPABASE_URL } from '../constants.ts';
import { ModelFailure } from '../ModelFailure.ts';
import type { Add, ModelAdapter } from '../types.ts';
import { MAX_VALUE_CHARS } from './constants.ts';
import { verboseAdapter, verboseOn } from './index.ts';

const USAGE = { input: 10, output: 5, cacheRead: 2, cacheWrite: 0, costMicros: 1200 };
const CALL = { id: 'toolu_01abcdef', name: 'add_items', input: { listId: '⟦L1⟧', titles: ['milk'] } };
const ANSWER = { transcript: ['grown'], calls: [CALL], stop: 'tools' as const, usage: USAGE };
const REPLY = { text: '{"answer":"Food","rows":[1],"texts":[]}', stop: 'done' as const, usage: USAGE };

/** A model that streams its text in two pieces and calls `add_items`. */
function stub(overrides: Partial<ModelAdapter> = {}): ModelAdapter {
  return {
    id: 'fake:scripted',
    append: (transcript, add) => [...transcript, ...add],
    validateTranscript: (transcript) => transcript === 'valid',
    async call({ onText }) {
      onText('Adding ');
      onText('it to ⟦L1⟧.');
      return ANSWER;
    },
    async ask() {
      return REPLY;
    },
    ...overrides,
  };
}

/** The adapter wrapped, the blocks it printed without their colours, and a clock that moves 0.7 s a reading. */
function wrap(inner: ModelAdapter, role: 'main' | 'quarantined' = 'main') {
  const printed: string[] = [];
  let time = 0;
  const now = () => (time += 700);
  const adapter = verboseAdapter(inner, role, (block) => printed.push(block.replace(/\u001b\[[0-9;]*m/g, '')), now);
  return { adapter, printed };
}

const signal = new AbortController().signal;
const callWith = (adapter: ModelAdapter, add: Add[], onText: (delta: string) => void = () => {}) =>
  adapter.call({ system: 's', tools: [], transcript: [], add, onText, signal });

describe('verboseAdapter', () => {
  it('passes every piece of text on, returns the answer as it came, and prints one block', async () => {
    const { adapter, printed } = wrap(stub());
    const deltas: string[] = [];

    const answer = await callWith(
      adapter,
      [
        { kind: 'user', text: 'Add milk' },
        { kind: 'context', text: 'From the app:\nnow: 2026-11-13' },
      ],
      (delta) => deltas.push(delta)
    );

    expect(answer).toBe(ANSWER);
    expect(deltas).toEqual(['Adding ', 'it to ⟦L1⟧.']);
    expect(printed).toEqual([
      [
        '┏━━ chat · main model · fake:scripted',
        '┃ ▸ user',
        '┃   Add milk',
        '┃ ▸ context',
        '┃   From the app:',
        '┃   now: 2026-11-13',
        '┃ ◂ text',
        '┃   Adding it to ⟦L1⟧.',
        '┃ ◂ tool call add_items #abcdef',
        '┃   {"listId":"⟦L1⟧","titles":["milk"]}',
        '┗━━ stop=tools  in=10 out=5 cache_read=2 cache_write=0  $0.0012  0.7s',
      ].join('\n'),
    ]);
  });

  // Task 53 step 5: the Anthropic adapter gives the thinking summaries while the log is on.
  it('prints the thinking an adapter gives before the text, its blocks a blank line apart', async () => {
    const thinking = ['Bob is a person, not an item.', 'list_members reads who is on the list.'];
    const { adapter, printed } = wrap(stub({ call: async () => ({ ...ANSWER, thinking }) }));

    await callWith(adapter, [{ kind: 'user', text: 'remove Bob' }]);

    expect(printed[0].split('\n').slice(3, 8)).toEqual([
      '┃ ◂ thinking',
      '┃   Bob is a person, not an item.',
      '┃   ',
      '┃   list_members reads who is on the list.',
      '┃ ◂ tool call add_items #abcdef',
    ]);
  });

  it('prints no thinking section when the adapter gives none or an empty list', async () => {
    for (const answer of [ANSWER, { ...ANSWER, thinking: [] }]) {
      const { adapter, printed } = wrap(stub({ call: async () => answer }));
      await callWith(adapter, [{ kind: 'user', text: 'remove Bob' }]);
      expect(printed[0]).not.toContain('thinking');
    }
  });

  it('names the tool a later result answers, or shows its id alone, and marks an error', async () => {
    const { adapter, printed } = wrap(stub());
    await callWith(adapter, [{ kind: 'user', text: 'Add milk' }]);
    await callWith(adapter, [
      {
        kind: 'results',
        results: [
          { callId: 'toolu_01abcdef', content: { added: 1 }, isError: false },
          { callId: 'toolu_01before', content: 'cancelled', isError: true },
        ],
      },
    ]);

    expect(printed[1].split('\n').slice(1, 5)).toEqual([
      '┃ ▸ tool result add_items #abcdef ✓',
      '┃   {"added":1}',
      '┃ ▸ tool result #before ✗ error',
      '┃   cancelled',
    ]);
  });

  it('lays out JSON too long for a line one level at a time, a row per line', async () => {
    const items = [1, 2, 3].map((n) => ({ item: `⟦I${n}⟧`, done: false, createdAt: '2026-11-13T10:00:00.000Z' }));
    const { adapter, printed } = wrap(stub());
    await callWith(adapter, [{ kind: 'results', results: [{ callId: 'fake_7_0', content: { items, next: null }, isError: false }] }]);

    // The fake's short id is shown whole; Anthropic's long ones by their last six characters.
    expect(printed[0].split('\n').slice(1, 10)).toEqual([
      '┃ ▸ tool result #fake_7_0 ✓',
      '┃   {',
      '┃     "items": [',
      '┃       {"item":"⟦I1⟧","done":false,"createdAt":"2026-11-13T10:00:00.000Z"},',
      '┃       {"item":"⟦I2⟧","done":false,"createdAt":"2026-11-13T10:00:00.000Z"},',
      '┃       {"item":"⟦I3⟧","done":false,"createdAt":"2026-11-13T10:00:00.000Z"}',
      '┃     ],',
      '┃     "next": null',
      '┃   }',
    ]);
  });

  it('cuts a value longer than MAX_VALUE_CHARS, saying how much is left out', async () => {
    const { adapter, printed } = wrap(stub());
    await callWith(adapter, [{ kind: 'user', text: 'a'.repeat(MAX_VALUE_CHARS + 5) }]);

    expect(printed[0]).toContain(`┃   ${'a'.repeat(MAX_VALUE_CHARS)}\n┃   … 5 more characters\n`);
  });

  it('prints what a failed call had, with the reason, and throws the same error on', async () => {
    const failure = new ModelFailure('model_unavailable');
    const { adapter, printed } = wrap(
      stub({
        async call({ onText }) {
          onText('Half a');
          throw failure;
        },
      })
    );

    await expect(callWith(adapter, [{ kind: 'user', text: 'Hi' }])).rejects.toBe(failure);
    expect(printed[0].split('\n').slice(-3)).toEqual(['┃ ◂ text', '┃   Half a', '┗━━ failed: model_unavailable  0.7s']);
  });

  it('shows the quarantined model its question and answer, the answer laid out as JSON', async () => {
    const { adapter, printed } = wrap(stub(), 'quarantined');
    const question = '{"row":1,"kind":"list","text":"Groceries"}\n{"question":"Which is about food?"}';

    const reply = await adapter.ask({ system: 's', text: question, schema: ANSWER_SCHEMA, signal });

    expect(reply).toBe(REPLY);
    expect(printed).toEqual([
      [
        '┏━━ chat · quarantined model · fake:scripted',
        '┃ ▸ question',
        '┃   {"row":1,"kind":"list","text":"Groceries"}',
        '┃   {"question":"Which is about food?"}',
        '┃ ◂ answer',
        '┃   {"answer":"Food","rows":[1],"texts":[]}',
        '┗━━ stop=done  in=10 out=5 cache_read=2 cache_write=0  $0.0012  0.7s',
      ].join('\n'),
    ]);
  });

  it('shows an answer that is not JSON as it came, an empty one as such, and an aborted ask', async () => {
    const answers = ['not json', ''];
    const { adapter, printed } = wrap(
      stub({
        async ask() {
          const text = answers.shift();
          if (text === undefined) throw new Aborted();
          return { ...REPLY, text, stop: text ? 'done' : 'refused' };
        },
      })
    );
    const ask = () => adapter.ask({ system: 's', text: 'q', schema: ANSWER_SCHEMA, signal });

    await ask();
    await ask();
    await expect(ask()).rejects.toBeInstanceOf(Aborted);

    expect(printed[0]).toContain('┃ ◂ answer\n┃   not json\n');
    expect(printed[1]).toContain('┃ ◂ answer\n┃   (empty)\n┗━━ stop=refused');
    expect(printed[2].split('\n').slice(-1)).toEqual(['┗━━ failed: aborted  0.7s']);
  });

  it('prints results appended without a model call, and keeps id and validateTranscript', () => {
    const { adapter, printed } = wrap(stub());
    const add: Add[] = [{ kind: 'results', results: [{ callId: 'toolu_01waited', content: 'cancelled', isError: true }] }];

    expect(adapter.append(['old'], add)).toEqual(['old', ...add]);
    expect(printed[0].split('\n').slice(1)).toEqual([
      '┃ ▸ tool result #waited ✗ error',
      '┃   cancelled',
      '┗━━ added without a model call',
    ]);
    expect(adapter.id).toBe('fake:scripted');
    expect(adapter.validateTranscript('valid')).toBe(true);
    expect(adapter.validateTranscript('other')).toBe(false);
  });
});

describe('verboseOn', () => {
  const settings = (env: Record<string, string>) => readSettings((name) => env[name])!;

  it('is on only when CHAT_VERBOSE is set on the local stack', () => {
    expect(verboseOn(settings({ CHAT_VERBOSE: '1', SUPABASE_URL: LOCAL_SUPABASE_URL }))).toBe(true);
    expect(verboseOn(settings({ CHAT_VERBOSE: '1', SUPABASE_URL: 'https://gvosanjceygakbubjfkv.supabase.co' }))).toBe(false);
    expect(verboseOn(settings({ CHAT_VERBOSE: '1' }))).toBe(false);
    expect(verboseOn(settings({ SUPABASE_URL: LOCAL_SUPABASE_URL }))).toBe(false);
  });
});
