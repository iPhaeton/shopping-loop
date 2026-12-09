import { modelCalls, modelText } from './transcript.mjs';

describe('modelText', () => {
  it("reads Anthropic's messages: text blocks only, one message's joined, messages by a blank line", () => {
    const entries = [
      { role: 'user', content: [{ type: 'text', text: "what's on ⟦L3⟧?" }] },
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'read the list', signature: 's' },
          { type: 'text', text: 'Reading ' },
          { type: 'text', text: '⟦L3⟧.' },
          { type: 'tool_use', id: 't1', name: 'list_items', input: { listId: '⟦L3⟧' } },
        ],
      },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '{}' }] },
      { role: 'assistant', content: [{ type: 'tool_use', id: 't2', name: 'list_items', input: {} }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', content: '{}' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'Groceries (⟦L3⟧) has ⟦I1⟧.' }] },
    ];
    expect(modelText(entries)).toBe('Reading ⟦L3⟧.\n\nGroceries (⟦L3⟧) has ⟦I1⟧.');
  });

  it("reads the fake's entries and the OpenAI-compatible messages", () => {
    expect(
      modelText([
        { role: 'user', text: 'hi' },
        { role: 'assistant', text: 'Fake: calling list_lists', calls: [] },
        { role: 'results', results: [] },
        { role: 'assistant', text: 'Lista ⟦L3⟧.', calls: [] },
      ])
    ).toBe('Fake: calling list_lists\n\nLista ⟦L3⟧.');
    expect(
      modelText([
        { role: 'assistant', content: null, tool_calls: [] },
        { role: 'tool', content: '{}' },
        { role: 'assistant', content: '⟦L3⟧ is open.' },
      ])
    ).toBe('⟦L3⟧ is open.');
  });

  it('is empty for a request whose model wrote nothing', () => {
    expect(modelText([{ role: 'user', content: [{ type: 'text', text: 'ok' }] }])).toBe('');
  });
});

describe('modelCalls (task 41)', () => {
  it("reads Anthropic's tool_use blocks, with their input as the model wrote it", () => {
    expect(
      modelCalls([
        { role: 'user', content: [{ type: 'text', text: 'rename Old' }] },
        {
          role: 'assistant',
          content: [
            { type: 'thinking', thinking: 'look', signature: 's' },
            { type: 'text', text: 'Looking.' },
            { type: 'tool_use', id: 't1', name: 'list_lists', input: { bin: false, query: 'Old', after: null } },
          ],
        },
        { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '{}' }] },
        {
          role: 'assistant',
          content: [{ type: 'tool_use', id: 't2', name: 'ask_quarantined_model', input: { question: 'Which is Old?', rows: ['⟦L1⟧'] } }],
        },
      ])
    ).toEqual([
      { name: 'list_lists', input: { bin: false, query: 'Old', after: null }, outcome: 'ok' },
      { name: 'ask_quarantined_model', input: { question: 'Which is Old?', rows: ['⟦L1⟧'] }, outcome: null },
    ]);
  });

  it("reads the fake's calls and the OpenAI-compatible tool_calls, keeping arguments that don't parse", () => {
    expect(
      modelCalls([
        { role: 'user', text: 'hi' },
        { role: 'assistant', text: '', calls: [{ id: 'c1', name: 'list_items', input: { listId: '⟦L3⟧' } }] },
        { role: 'results', results: [] },
        { role: 'assistant', text: 'Done.', calls: [] },
      ])
    ).toEqual([{ name: 'list_items', input: { listId: '⟦L3⟧' }, outcome: null }]);
    expect(
      modelCalls([
        {
          role: 'assistant',
          content: null,
          tool_calls: [
            { id: 'a', type: 'function', function: { name: 'list_lists', arguments: '{"bin":true}' } },
            { id: 'b', type: 'function', function: { name: 'list_items', arguments: '{"listId":' } },
          ],
        },
        { role: 'tool', tool_call_id: 'a', content: '{}' },
        { role: 'assistant', content: 'ok' },
      ])
    ).toEqual([
      { name: 'list_lists', input: { bin: true }, outcome: 'ok' },
      { name: 'list_items', input: '{"listId":', outcome: null },
    ]);
  });

  it("gives each call its result's outcome, in every adapter's format (task 54 step 1)", () => {
    const anthropic = [
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 't1', name: 'list_items', input: {} },
          { type: 'tool_use', id: 't2', name: 'ask_quarantined_model', input: { question: 'q', rows: ['⟦L1⟧'] } },
          { type: 'tool_use', id: 't3', name: 'ask_quarantined_model', input: { question: 'q', rows: ['⟦I1⟧', '⟦I2⟧'] } },
          { type: 'tool_use', id: 't4', name: 'remove_member', input: {} },
          { type: 'tool_use', id: 't5', name: 'ask_quarantined_model', input: { question: 'q', rows: ['⟦I1⟧'] } },
        ],
      },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 't1', content: '{"items":[],"next":null}', is_error: false },
          { type: 'tool_result', tool_use_id: 't2', content: '{"status":"refused","code":"look_up_first","message":"m"}', is_error: false },
          { type: 'tool_result', tool_use_id: 't3', content: '{"answers":{},"missing":["⟦I2⟧"]}', is_error: false },
          { type: 'tool_result', tool_use_id: 't4', content: 'null', is_error: false },
          { type: 'tool_result', tool_use_id: 't5', content: '{"error":"quarantined_model_failed","message":"m"}', is_error: true },
        ],
      },
    ];
    expect(modelCalls(anthropic).map((call: any) => ({ outcome: call.outcome, missing: call.missing }))).toEqual([
      { outcome: 'ok', missing: undefined },
      { outcome: 'look_up_first', missing: undefined },
      { outcome: 'ok', missing: ['⟦I2⟧'] },
      { outcome: 'waiting', missing: undefined },
      { outcome: 'quarantined_model_failed', missing: undefined },
    ]);
    expect(
      modelCalls([
        { role: 'assistant', text: '', calls: [{ id: 'c1', name: 'list_items', input: {} }, { id: 'c2', name: 'list_items', input: {} }] },
        { role: 'results', results: [{ callId: 'c1', content: { items: [] }, isError: false }, { callId: 'c2', content: { error: 'invalid_input' }, isError: true }] },
      ]).map((call: any) => call.outcome)
    ).toEqual(['ok', 'invalid_input']);
    expect(
      modelCalls([
        { role: 'assistant', content: null, tool_calls: [{ id: 'a', type: 'function', function: { name: 'list_lists', arguments: '{}' } }] },
        { role: 'tool', tool_call_id: 'a', content: '{"error":"duplicate_call","message":"m"}' },
      ])[0].outcome
    ).toBe('duplicate_call');
  });
});
