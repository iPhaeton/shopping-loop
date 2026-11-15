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
      { name: 'list_lists', input: { bin: false, query: 'Old', after: null } },
      { name: 'ask_quarantined_model', input: { question: 'Which is Old?', rows: ['⟦L1⟧'] } },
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
    ).toEqual([{ name: 'list_items', input: { listId: '⟦L3⟧' } }]);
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
      { name: 'list_lists', input: { bin: true } },
      { name: 'list_items', input: '{"listId":' },
    ]);
  });
});
