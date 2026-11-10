import { modelText } from './transcript.mjs';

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
