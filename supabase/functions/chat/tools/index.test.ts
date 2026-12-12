import type { ToolCall } from '../adapters/types.ts';
import { SYSTEM_PROMPT } from '../prompt/constants.ts';
import { promptVersion } from '../prompt/index.ts';
import { offerChoice } from './choose/index.ts';
import { CORE, FIND_INTRO } from './deferred/constants.ts';
import { HandleMap } from './handles/HandleMap.ts';
import { cardFor, deferredNames, everyToolSpec, resolve, runTool, toolSpecs, unwrap, WAITING } from './index.ts';
import { addItems, listItems } from './items/index.ts';
import { listLists } from './lists/index.ts';
import { askQuarantinedModel } from './quarantined/index.ts';
import { QUARANTINED_PROMPT } from './quarantined/constants.ts';
import { LEFT_OUT_IS_NULL } from './schema/constants.ts';
import { takesNull } from './schema/index.ts';
import type { JsonSchema } from './schema/types.ts';
import type { Resolution, Resolved } from './types.ts';

const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const AT = '2026-11-09T10:00:00Z';

/** A map as a few reads would leave it: ⟦L1⟧ Groceries, ⟦I1⟧, ⟦I2⟧, ⟦P1⟧ Bob, ⟦V1⟧, ⟦N1⟧, ⟦E1⟧, ⟦L2⟧ Party. */
function map(): HandleMap {
  const handles = new HandleMap();
  handles.handle('list', id(1), 'Groceries');
  handles.item(id(2), 'mleko 2%', id(1));
  handles.item(id(3), 'say ⟦I1⟧', id(1));
  handles.handle('person', id(4), 'Bob');
  handles.invitation(id(5), '⟦L1⟧', '⟦P1⟧');
  handles.page('live', { at: AT, id: id(2) });
  handles.handle('email', id(6), 'anna@example.com');
  handles.handle('list', id(7), 'Party');
  return handles;
}

const call = (name: string, input: unknown): ToolCall => ({ id: 'c1', name, input });

function resolved(name: string, input: unknown, handles = map()): Resolved {
  const resolution = resolve(call(name, input), handles);
  if (!resolution.ok) throw new Error(`refused: ${JSON.stringify(resolution.content)}`);
  return resolution;
}

function refused(name: string, input: unknown, handles = map()) {
  const resolution = resolve(call(name, input), handles) as Extract<Resolution, { ok: false }>;
  expect(resolution.ok).toBe(false);
  return resolution;
}

/** Every property of every tool's input, at every depth, as `<tool> input.<path>`, its schema and whether it is required. */
function fields(): { at: string; schema: JsonSchema; required: boolean }[] {
  const found: { at: string; schema: JsonSchema; required: boolean }[] = [];
  const walk = (schema: JsonSchema, at: string) => {
    if ('anyOf' in schema) return;
    if (schema.type === 'array') walk(schema.items, `${at}[]`);
    if (schema.type !== 'object' || !('properties' in schema)) return;
    for (const [key, property] of Object.entries(schema.properties)) {
      found.push({ at: `${at}.${key}`, schema: property, required: schema.required.includes(key) });
      walk(property, `${at}.${key}`);
    }
  };
  for (const { name, inputSchema } of everyToolSpec()) walk(inputSchema, `${name} input`);
  return found;
}

describe('the catalogue', () => {
  // Every action the signed-in UI offers (D4) but the three session ones and the name (step 6), in
  // registry order, then task 53's two. A change here is a change to what the model can do, and to
  // `promptVersion()`: step 7's split should show up as a deliberate edit to this list.
  it('holds exactly these tools, in this order', () => {
    expect(everyToolSpec().map(({ name }) => name)).toEqual([
      'list_lists',
      'list_items',
      'create_list',
      'rename_list',
      'set_list_deleted',
      'add_items',
      'rename_item',
      'set_items_done',
      'set_items_deleted',
      'read_notes',
      'find_items_by_note',
      'set_item_note',
      'list_members',
      'find_people',
      'invite',
      'set_member_role',
      'remove_member',
      'leave_list',
      'withdraw_invitation',
      'list_notifications',
      'answer_invitation',
      'list_blocked_people',
      'unblock_person',
      'get_account',
      'ask_quarantined_model',
      'offer_choice',
      'set_theme',
      'set_sort',
      'open_screen',
      'open_site_page',
      'find_tools',
      'call_tool',
    ]);
  });

  // Task 53: every request carries the core alone, then the two tools that reach the rest.
  it('sends the five core tools in registry order, then find_tools and call_tool', () => {
    expect(toolSpecs().map(({ name }) => name)).toEqual([
      'list_lists',
      'list_items',
      'add_items',
      'ask_quarantined_model',
      'offer_choice',
      'find_tools',
      'call_tool',
    ]);
    expect(deferredNames()).toEqual(
      everyToolSpec()
        .map(({ name }) => name)
        .filter((name) => !CORE.includes(name) && name !== 'find_tools' && name !== 'call_tool')
    );
    expect(deferredNames()).toHaveLength(25);
  });

  // The catalogue in find_tools' description is generated from the registry: one line per deferred
  // tool, in registry order, each its summary.
  it("lists every deferred tool once, in order, in find_tools' description", () => {
    const find = toolSpecs().find(({ name }) => name === 'find_tools')!;
    expect(find.strict).toBe(false);
    const [intro, ...lines] = find.description.split('\n');
    expect(intro).toBe(FIND_INTRO);
    expect(lines.map((line) => /^- ([a-z_]+): /.exec(line)?.[1])).toEqual(deferredNames());
    for (const line of lines) {
      const summary = line.replace(/^- [a-z_]+: /, '');
      expect(summary).not.toBe('undefined');
      expect(summary.length).toBeGreaterThan(0);
      expect(summary.length).toBeLessThanOrEqual(100);
    }
    expect(find.inputSchema).toEqual(
      expect.objectContaining({
        properties: { names: expect.objectContaining({ items: { type: 'string', enum: deferredNames() } }) },
      })
    );
  });

  it('gives no core tool a summary', () => {
    expect([listLists, listItems, addItems, askQuarantinedModel, offerChoice].map(({ spec }) => spec.name)).toEqual(CORE);
    for (const tool of [listLists, listItems, addItems, askQuarantinedModel, offerChoice]) {
      expect(tool.summary).toBeUndefined();
    }
  });

  // Decision 8: a deferred description lives on in old transcripts as text, so changing it must end
  // every open conversation, as changing a core tool does.
  it("changes promptVersion() when a deferred tool's description changes", async () => {
    const every = everyToolSpec();
    const edited = every.map((tool) => (tool.name === 'invite' ? { ...tool, description: `${tool.description} ` } : tool));
    expect(toolSpecs().map(({ name }) => name)).not.toContain('invite');
    expect(await promptVersion(SYSTEM_PROMPT, edited, QUARANTINED_PROMPT)).not.toBe(
      await promptVersion(SYSTEM_PROMPT, every, QUARANTINED_PROMPT)
    );
  });

  // The open object, call_tool's `input` alone, reaches the provider as `{ "type": "object" }`.
  it('declares call_tool with a name and an open input object', () => {
    const callTool = toolSpecs().find(({ name }) => name === 'call_tool')!;
    expect(callTool.strict).toBe(false);
    expect(callTool.inputSchema).toEqual({
      type: 'object',
      properties: {
        name: { type: 'string', description: expect.any(String) },
        input: { type: 'object', description: expect.any(String) },
      },
      required: ['name', 'input'],
      additionalProperties: false,
    });
  });

  // The calls that can wait behind a confirmation card (step 6): the four the UI confirms first, and
  // invite and role change, which reach another person, and a block. The others wait only when a mark
  // says so: since task 56 step 2, every other call that changes the user's data.
  it('makes exactly these calls wait for the user', () => {
    expect(WAITING).toEqual([
      'create_list',
      'rename_list',
      'set_list_deleted',
      'add_items',
      'rename_item',
      'set_items_done',
      'set_items_deleted',
      'set_item_note',
      'invite',
      'set_member_role',
      'remove_member',
      'leave_list',
      'withdraw_invitation',
      'answer_invitation',
      'unblock_person',
      'offer_choice',
    ]);
    // Every database write, and the choose card.
    const writes = everyToolSpec().filter(({ strict }) => strict).map(({ name }) => name);
    expect(WAITING).toEqual([...writes, 'offer_choice']);
  });

  // Task 56 step 2: one call is one card, so the model is told to put every item in one.
  it.each(['set_items_done', 'set_items_deleted'])('asks %s for several items in one call', (tool) => {
    const { description } = everyToolSpec().find(({ name }) => name === tool)!;
    expect(description).toContain('change several items in one call, items of different lists too');
  });

  // At most 20 strict tools fit in one request (`ToolSpec`), so only the writes are strict. A new
  // write is strict too, and has to fit. Since task 53 only the core's reach the provider as strict:
  // a deferred write's definition is a `find_tools` result, and `resolve` checks its input.
  it('makes exactly the database writes strict', () => {
    expect(toolSpecs().filter(({ strict }) => strict).map(({ name }) => name)).toEqual(['add_items']);
    expect(everyToolSpec().filter(({ strict }) => strict).map(({ name }) => name)).toEqual([
      'create_list',
      'rename_list',
      'set_list_deleted',
      'add_items',
      'rename_item',
      'set_items_done',
      'set_items_deleted',
      'set_item_note',
      'invite',
      'set_member_role',
      'remove_member',
      'leave_list',
      'withdraw_invitation',
      'answer_invitation',
      'unblock_person',
    ]);
  });

  // Task 57 (the owner, 2026-12-12): a field that takes null may be left out, and reads as null. A new
  // nullable field still listed in `required` fails here. `set_item_note`'s note stays required, since
  // its null removes the note: a field forgotten would delete it.
  it('requires every input but the ones that take null, at every depth, but for set_item_note’s note', () => {
    const odd = fields().filter(({ schema, required }) => takesNull(schema) === required);
    expect(odd.map(({ at }) => at)).toEqual(['set_item_note input.notes[].note']);
  });

  it('says on every optional input that leaving it out is the same as null', () => {
    const silent = fields().filter(({ schema }) => takesNull(schema) && !schema.description?.endsWith(LEFT_OUT_IS_NULL));
    expect(silent.map(({ at }) => at)).toEqual(['set_item_note input.notes[].note']);
  });

  // OpenAI-compatible strict mode wants every property required, and Anthropic allows at most 24
  // optional ones across a request's strict tools (`ToolSpec`).
  it('gives no strict tool an optional input', () => {
    const strict = everyToolSpec()
      .filter(({ strict }) => strict)
      .map(({ name }) => `${name} input`);
    const optional = fields().filter(({ at, required }) => !required && strict.some((tool) => at.startsWith(`${tool}.`)));
    expect(optional).toEqual([]);
  });

  // Step 7a: an id property takes the handle pattern of its kind, never `format: uuid`.
  it('takes no real id anywhere: every id property is a handle', () => {
    const text = JSON.stringify(everyToolSpec().map(({ inputSchema }) => inputSchema));
    expect(text).not.toMatch(/uuid/);
    expect(text).toMatch(/\^⟦L\[1-9\]\[0-9\]\*⟧\$/);
  });

  // D5 kept it out until step 7; from step 7b the owner keeps caution wording in the quarantined model's
  // prompt alone (2026-11-10). Task 44 (2026-11-19, the owner): open_screen's "only when the user asks"
  // is exempt, by its exact text. It is about the model's own initiative (issue 17), not typed text.
  // Task 52 step 3 (2026-12-01, the owner): set_item_note's on when to show `formerNote`, likewise.
  it('adds no caution wording to any description, but the exempt sentences', () => {
    const exempt = [
      'Call it only when the user asks to see a screen, or says yes when you offer one: it hides the chat.',
      'write `formerNote` in a reply only when the user asks what the note said before, and present it as the old note.',
    ];
    const text = everyToolSpec()
      .map(({ description }) => description)
      .join('\n');
    let rest = text;
    for (const sentence of exempt) {
      expect(rest).toContain(sentence);
      rest = rest.replace(sentence, '');
    }
    expect(rest).not.toMatch(/only when|be careful|confirm|make sure|never because/i);
  });

  // 2026-11-13: told nowhere that a `query` takes handles, Haiku would not search with the user's own.
  it('says in every search query that it may hold handles', () => {
    const queries = everyToolSpec().flatMap(({ name, inputSchema }) => {
      const query = (inputSchema as { properties: Record<string, { description?: string }> }).properties.query;
      return query ? [[name, query.description]] : [];
    });
    expect(queries.map(([name]) => name)).toEqual([
      'list_lists',
      'list_items',
      'find_items_by_note',
      'list_members',
      'find_people',
      'list_notifications',
      'list_blocked_people',
    ]);
    for (const [, description] of queries) {
      expect(description).toMatch(/It may hold handles, each searched for as its text, such as ⟦[A-Z]3⟧/);
    }
    // Task 53 step 4: the core searches name no person, since Haiku searched items for one. Step 9: they say so.
    const core = queries.filter(([name]) => name === 'list_lists' || name === 'list_items');
    for (const [, description] of core) {
      expect(description).not.toContain('⟦P3⟧');
      expect(description).toContain('It never finds people.');
    }
  });

  // Task 56 step 1: every search by name looks for exact matches first, so none takes `exact` any more.
  // Its advice, "use true when the user gave the whole name", is in each `query` instead.
  it('takes no exact anywhere, and asks for the whole name in the query of every search by name', () => {
    for (const { inputSchema } of everyToolSpec()) {
      expect((inputSchema as { properties: object }).properties).not.toHaveProperty('exact');
    }
    const queryOf = (name: string) => {
      const { inputSchema } = everyToolSpec().find((tool) => tool.name === name)!;
      return (inputSchema as { properties: Record<string, { description?: string }> }).properties.query.description;
    };
    for (const name of ['list_lists', 'list_members', 'list_notifications', 'list_blocked_people']) {
      expect(queryOf(name)).toContain('Search for the whole name when the user gave it, not for a part of it.');
    }
    expect(queryOf('list_items')).toContain('Search for the whole title when the user gave it, not for a part of it.');
    expect(queryOf('find_people')).toContain('the whole name when the user gave it, not a part of it.');
    expect(queryOf('find_items_by_note')).not.toContain('whole');
  });

  // Task 53 step 9: after loading `list_members`, Haiku called `list_items` with the inputs meant for it.
  it('points list_items at list_members for people, and says how it is called', () => {
    const { description } = everyToolSpec().find(({ name }) => name === 'list_items')!;
    expect(description).toContain(
      'It never reads people: list_members reads who is on a list, called with call_tool once find_tools has loaded it.'
    );
  });
});

// Task 53: each row of `unwrap`'s table.
describe('unwrap', () => {
  const via = (input: unknown): ToolCall => ({ id: 'c9', name: 'call_tool', input });
  const INVITE = { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'writer' };
  const refusal = (result: ReturnType<typeof unwrap>) => {
    if (result.ok) throw new Error('unwrapped');
    expect(result.invalid).toBe(true);
    expect(result.isError).toBe(true);
    return { name: result.call.name, id: result.call.id, ...(result.content as { error: string; message: string }) };
  };

  it('refuses a call_tool whose input is not { name, input }, naming call_tool when no name can be read', () => {
    expect(refusal(unwrap(via({ input: {} }), []))).toEqual(
      expect.objectContaining({ name: 'call_tool', id: 'c9', error: 'invalid_input', message: 'input.name is missing' })
    );
    expect(refusal(unwrap(via({ name: 'invite', input: 'x' }), ['invite']))).toEqual(
      expect.objectContaining({ name: 'invite', error: 'invalid_input', message: 'input.input must be an object' })
    );
    expect(refusal(unwrap(via({ name: 'invite', input: [] }), ['invite'])).error).toBe('invalid_input');
    expect(refusal(unwrap(via({ name: 'invite', input: {}, extra: 1 }), ['invite'])).error).toBe('invalid_input');
    expect(refusal(unwrap(via(null), [])).name).toBe('call_tool');
  });

  it('refuses a call_tool naming call_tool or find_tools', () => {
    for (const name of ['call_tool', 'find_tools']) {
      expect(refusal(unwrap(via({ name, input: {} }), []))).toEqual(expect.objectContaining({ name, error: 'invalid_input' }));
    }
  });

  it('refuses a call_tool naming no tool as unknown_tool', () => {
    expect(refusal(unwrap(via({ name: 'delete_account', input: {} }), []))).toEqual(
      expect.objectContaining({ name: 'delete_account', error: 'unknown_tool', message: 'There is no tool named delete_account.' })
    );
  });

  it('unwraps a call_tool naming a core tool, loaded or not, under the same id, its left-out nullable fields as null', () => {
    expect(unwrap(via({ name: 'list_lists', input: { bin: false } }), [])).toEqual({
      ok: true,
      call: { id: 'c9', name: 'list_lists', input: { bin: false, query: null, after: null } },
    });
  });

  // Task 57 (the owner, 2026-12-12): it runs, marked, so a refusal of its input can say why (`resolve`).
  it('unwraps a call_tool naming a deferred tool not loaded yet, marked unloaded', () => {
    expect(unwrap(via({ name: 'invite', input: INVITE }), ['find_people'])).toEqual({
      ok: true,
      call: { id: 'c9', name: 'invite', input: INVITE },
      unloaded: true,
    });
    expect(unwrap(via({ name: 'set_sort', input: { date: 'asc' } }), [])).toEqual({
      ok: true,
      call: { id: 'c9', name: 'set_sort', input: { listId: null, todo: null, az: null, date: 'asc' } },
      unloaded: true,
    });
  });

  it('unwraps a call_tool naming a loaded deferred tool, its input as the model wrote it', () => {
    expect(unwrap(via({ name: 'invite', input: INVITE }), ['invite'])).toEqual({
      ok: true,
      call: { id: 'c9', name: 'invite', input: INVITE },
    });
  });

  it('refuses a direct call of a deferred tool, loaded or not, as unknown_tool', () => {
    for (const loaded of [[], ['invite']]) {
      expect(refusal(unwrap(call('invite', {}), loaded))).toEqual({
        name: 'invite',
        id: 'c1',
        error: 'unknown_tool',
        message: 'There is no tool named invite in your tool list. Load it with find_tools, then call it with call_tool.',
      });
    }
  });

  it('refuses a find_tools naming a tool already in the tool list, naming the first such tool', () => {
    for (const sent of ['list_items', 'offer_choice', 'find_tools', 'call_tool']) {
      expect(refusal(unwrap(call('find_tools', { names: ['invite', sent, 'list_lists'] }), []))).toEqual({
        name: 'find_tools',
        id: 'c1',
        error: 'invalid_input',
        message: `${sent} is already in your tool list: call it directly. find_tools loads only the tools listed in its description.`,
      });
    }
  });

  it('refuses a find_tools naming only tools already loaded, naming each once', () => {
    const one =
      'invite is already loaded: its definition is in an earlier find_tools result. Every tool you loaded stays ' +
      'loaded for the whole conversation, so call it with call_tool now and never load a tool twice.';
    const two =
      'rename_list, invite are already loaded: their definitions are in earlier find_tools results. Every tool you ' +
      'loaded stays loaded for the whole conversation, so call them with call_tool now and never load a tool twice.';
    for (const [names, message] of [
      [['invite'], one],
      [['invite', 'invite'], one],
      [['rename_list', 'invite', 'rename_list'], two],
    ] as const) {
      expect(refusal(unwrap(call('find_tools', { names }), ['invite', 'rename_list']))).toEqual({
        name: 'find_tools',
        id: 'c1',
        error: 'invalid_input',
        message,
      });
    }
  });

  // An empty list is find_tools' own check's to refuse.
  it('passes a find_tools that also names a tool not loaded yet or an unknown one, and an empty one', () => {
    for (const names of [['invite', 'rename_list'], ['rename_list', 'invite'], ['invite', 'delete_account'], []]) {
      expect(unwrap(call('find_tools', { names }), ['invite'])).toEqual({ ok: true, call: call('find_tools', { names }) });
    }
  });

  it('passes a find_tools naming only deferred or unknown tools, for the schema check to judge', () => {
    for (const names of [['invite', 'rename_list'], ['delete_account'], [], 'list_items']) {
      expect(unwrap(call('find_tools', { names }), [])).toEqual({ ok: true, call: call('find_tools', { names }) });
    }
  });

  it('passes a direct call of find_tools or an unknown tool as it came, and of a core tool with its left-out nullable fields as null', () => {
    for (const name of ['find_tools', 'sign_out']) {
      expect(unwrap(call(name, { a: 1 }), [])).toEqual({ ok: true, call: call(name, { a: 1 }) });
    }
    // A key no schema knows stays, for the schema check to refuse by name, and a required one left out stays out.
    expect(unwrap(call('list_items', { listId: '⟦L1⟧', a: 1 }), [])).toEqual({
      ok: true,
      call: call('list_items', { listId: '⟦L1⟧', query: null, after: null, a: 1 }),
    });
    expect(unwrap(call('list_lists', 'x'), [])).toEqual({ ok: true, call: call('list_lists', 'x') });
  });
});

describe('resolve', () => {
  it("searches for the text a person's or an answer's handle in a query stands for, with no card", () => {
    const handles = map();
    handles.remember({ question: 'q', text: 'Bob Test', rows: [], texts: [] });
    expect(resolved('find_people', { query: '⟦P1⟧', listId: null }, handles).input).toEqual({ query: 'Bob', listId: null });
    const answer = resolved('find_people', { query: '⟦A1⟧', listId: null }, handles);
    expect(answer.input).toEqual({ query: 'Bob Test', listId: null });
    expect(cardFor(answer, handles)).toBeNull();
    expect(resolved('list_items', { listId: '⟦L1⟧', bin: false, query: '⟦I1⟧', after: null }, handles).input).toMatchObject({
      query: 'mleko 2%',
    });
  });

  it('turns each id argument into its real id, and after into its keyset', () => {
    expect(resolved('set_items_done', { itemIds: ['⟦I1⟧', '⟦I2⟧'], done: true }).input).toEqual({
      itemIds: [id(2), id(3)],
      done: true,
    });
    expect(resolved('list_items', { listId: '⟦L1⟧', bin: false, query: null, after: '⟦N1⟧' }).input).toEqual({
      listId: id(1),
      bin: false,
      query: null,
      after: { stream: 'live', at: AT, id: id(2) },
    });
    expect(resolved('find_people', { query: 'Bob', listId: null }).input).toEqual({ query: 'Bob', listId: null });
  });

  it('keeps the model’s own call beside the input, for pending and for add_items’ echo', () => {
    const { call: own } = resolved('rename_list', { listId: '⟦L1⟧', name: 'Weekend' });
    expect(own).toEqual(call('rename_list', { listId: '⟦L1⟧', name: 'Weekend' }));
  });

  it('refuses a raw UUID, and a handle of another kind, as invalid_input', () => {
    for (const listId of [id(1), '⟦I1⟧', '⟦L01⟧', 'Groceries']) {
      const { content, invalid, isError } = refused('rename_list', { listId, name: 'Weekend' });
      expect(content).toEqual({ error: 'invalid_input', message: 'input.listId must be a list handle from a tool result, such as ⟦L1⟧' });
      expect(invalid).toBe(true);
      expect(isError).toBe(true);
    }
  });

  it.each([
    ['rename_list', { listId: '⟦L9⟧', name: 'x' }, 'list_lists'],
    ['set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I9⟧'], deleted: true }, 'list_items'],
    ['invite', { listId: '⟦L1⟧', userId: '⟦P9⟧', role: 'writer' }, 'find_people'],
    ['set_member_role', { listId: '⟦L1⟧', userId: '⟦P9⟧', role: 'writer' }, 'list_members'],
    ['unblock_person', { userId: '⟦P9⟧' }, 'list_blocked_people'],
    ['withdraw_invitation', { listId: '⟦L1⟧', invitationId: '⟦V9⟧' }, 'list_members'],
    ['answer_invitation', { invitationId: '⟦V9⟧', answer: 'accept' }, 'list_notifications'],
    ['list_items', { listId: '⟦L1⟧', bin: false, query: null, after: '⟦N9⟧' }, 'list_items'],
    ['list_notifications', { query: null, after: '⟦N9⟧' }, 'list_notifications'],
  ])('refuses %s naming a handle the map does not hold with look_up_first', (name, input, read) => {
    const { content, invalid, isError } = refused(name, input);
    expect(content).toEqual({ status: 'refused', code: 'look_up_first', message: `read it again with ${read}` });
    expect(invalid).toBe(false);
    expect(isError).toBe(false);
  });

  it('swaps the handles in text in one pass: titles that are item handles copy those items', () => {
    expect(resolved('add_items', { listId: '⟦L2⟧', titles: ['⟦I1⟧', '⟦I2⟧', 'more ⟦I1⟧ for ⟦P1⟧'] }).input).toEqual({
      listId: id(7),
      titles: ['mleko 2%', 'say ⟦I1⟧', 'more mleko 2% for Bob'],
    });
    expect(resolved('rename_list', { listId: '⟦L2⟧', name: '⟦L1⟧ copy' }).input).toEqual({ listId: id(7), name: 'Groceries copy' });
    expect(resolved('list_items', { listId: '⟦L1⟧', bin: false, query: '⟦I1⟧', after: null }).input).toEqual(
      expect.objectContaining({ query: 'mleko 2%' })
    );
  });

  it('refuses an invitation or a page handle in text as invalid_input', () => {
    for (const title of ['⟦V1⟧', 'page ⟦N1⟧']) {
      const { content, invalid } = refused('add_items', { listId: '⟦L1⟧', titles: ['ok', title] });
      expect(content).toEqual({
        error: 'invalid_input',
        message: expect.stringMatching(/^input\.titles\[1\] holds ⟦[VN]1⟧: an invitation or next handle stands for no text$/),
      });
      expect(invalid).toBe(true);
    }
  });

  it('refuses an unknown handle in text with look_up_first', () => {
    expect(refused('rename_item', { renames: [{ itemId: '⟦I1⟧', name: 'like ⟦I9⟧' }] }).content).toEqual({
      status: 'refused',
      code: 'look_up_first',
      message: 'read it again with list_items',
    });
  });

  it('answers an id problem before a text problem', () => {
    expect(refused('rename_list', { listId: '⟦L9⟧', name: '⟦V1⟧' }).content).toEqual(
      expect.objectContaining({ code: 'look_up_first', message: 'read it again with list_lists' })
    );
  });

  it('checks a title or a name after the swap: not blank, and at most 100 characters', () => {
    const handles = map();
    handles.item(id(20), 'x'.repeat(60));
    const long = refused('add_items', { listId: '⟦L1⟧', titles: ['⟦I3⟧ ⟦I3⟧'] }, handles);
    expect(long.content).toEqual({
      error: 'invalid_input',
      message: 'titles[0] must be at most 100 characters, counting each handle in it as the name it stands for',
    });
    expect(long.invalid).toBe(true);
    // Code points, as `char_length` counts them: 100 emoji pass.
    expect(resolved('rename_list', { listId: '⟦L1⟧', name: '🍎'.repeat(100) }, handles).input).toEqual({
      listId: id(1),
      name: '🍎'.repeat(100),
    });
    expect(refused('create_list', { name: '🍎'.repeat(101) }).content).toEqual(expect.objectContaining({ error: 'invalid_input' }));
    expect(refused('rename_item', { renames: [{ itemId: '⟦I1⟧', name: '   ' }] }).content).toEqual({
      error: 'invalid_input',
      message: 'renames[0].name must not be empty',
    });
  });

  // After task 56 step 1's paid run: Haiku left `after` out of 28 of 155 list_lists calls, each refused.
  // Task 57 (the owner, 2026-12-12); task 56 had let off `after` alone (`fromFirstPage`).
  it('reads every nullable field the model left out as null, and changes nothing else', () => {
    const calls: [string, Record<string, unknown>, Record<string, null>][] = [
      ['list_lists', { bin: false, query: 'Groceries' }, { after: null }],
      ['list_lists', { bin: false }, { query: null, after: null }],
      ['list_items', { listId: '⟦L1⟧', bin: true }, { query: null, after: null }],
      ['find_items_by_note', { query: 'deli' }, { listId: null, after: null }],
      ['list_members', { listId: '⟦L1⟧' }, { query: null }],
      ['find_people', { query: 'Bob' }, { listId: null }],
      ['list_notifications', {}, { query: null, after: null }],
      ['list_blocked_people', { query: null }, { after: null }],
      ['set_sort', { date: 'asc' }, { listId: null, todo: null, az: null }],
      ['open_screen', { screen: 'Account' }, { listId: null, showDeleted: null }],
    ];
    // Every tool with an optional input, so a new one joins this list.
    const optional = new Set(fields().flatMap(({ at, required }) => (required ? [] : [at.split(' ')[0]])));
    expect([...new Set(calls.map(([name]) => name))].sort()).toEqual([...optional].sort());

    for (const [name, input, nulls] of calls) {
      const without = resolved(name, input);
      expect(without.input).toEqual(resolved(name, { ...input, ...nulls }).input);
      expect(without.input).toMatchObject(nulls);
      // The call stays as it came.
      expect(without.call.input).toEqual(input);
    }
    expect(resolved('list_lists', { bin: false, after: '⟦N1⟧' }).input).toMatchObject({ query: null, after: { stream: 'live' } });
  });

  it('still refuses an input that leaves out a required field, or sends no object', () => {
    expect(refused('list_lists', {}).content).toEqual({ error: 'invalid_input', message: 'input.bin is missing' });
    expect(refused('list_items', {}).content).toEqual({ error: 'invalid_input', message: 'input.listId is missing' });
    // Its null removes the note, so it is never read into a call.
    expect(refused('set_item_note', { notes: [{ itemId: '⟦I1⟧' }] }).content).toEqual({
      error: 'invalid_input',
      message: 'input.notes[0].note is missing',
    });
    expect(refused('list_lists', { bin: false, query: null, after: 'x' }).invalid).toBe(true);
    for (const input of [null, 'x', []]) {
      expect(refused('list_lists', input).content).toEqual({ error: 'invalid_input', message: 'input must be an object' });
    }
    // A tool with no pages takes no after.
    expect(refused('find_people', { query: 'Bob', listId: null, after: null }).content).toEqual({
      error: 'invalid_input',
      message: 'input.after is not an input of this tool',
    });
  });

  // Task 57: a deferred tool its message did not find loaded runs, and only a refused input says so.
  it('says an input refused for a tool not loaded was written without its schema, and changes nothing else', () => {
    const SAID =
      'was not loaded when you called it, so you wrote this input without its schema: read the schema in the ' +
      'find_tools result that loads it before you call it again.';
    const unloaded = (name: string, input: unknown) => resolve(call(name, input), map(), true);
    const INVITE = { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'reader' };

    expect(unloaded('invite', { listId: '⟦L1⟧', userId: '⟦P1⟧' })).toEqual(
      expect.objectContaining({ content: { error: 'invalid_input', message: `input.role is missing. invite ${SAID}` }, invalid: true })
    );
    // A tool's own check, on the swapped input.
    expect(unloaded('set_sort', { listId: null, todo: 'first', date: 'asc' })).toEqual(
      expect.objectContaining({
        content: {
          error: 'invalid_input',
          message: `todo must be null when listId is null: the lists have no to-do sort. set_sort ${SAID}`,
        },
      })
    );
    // Loaded, the same input is refused as before.
    expect(refused('invite', { listId: '⟦L1⟧', userId: '⟦P1⟧' }).content).toEqual({
      error: 'invalid_input',
      message: 'input.role is missing',
    });
    // A handle never read, and a right input, give what they would loaded.
    for (const input of [{ ...INVITE, listId: '⟦L9⟧' }, INVITE]) {
      expect(unloaded('invite', input)).toEqual(resolve(call('invite', input), map()));
    }
    expect(unloaded('invite', INVITE).ok).toBe(true);
  });

  it('refuses an unknown tool and an input its schema refuses, as calls the model got wrong', () => {
    expect(refused('delete_account', {})).toEqual(
      expect.objectContaining({ content: { error: 'unknown_tool', message: 'There is no tool named delete_account.' }, invalid: true })
    );
    expect(refused('set_theme', { theme: 'dark' }).invalid).toBe(true);
  });
});

describe('cardFor', () => {
  const card = (name: string, input: unknown) => {
    const handles = map();
    return cardFor(resolved(name, input, handles), handles);
  };
  const GROCERIES = { id: id(1), name: 'Groceries' };
  const BOB = { id: id(4), name: 'Bob' };

  it('names the six kinds’ targets from the map', () => {
    expect(card('invite', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'writer' })).toEqual({
      card: { kind: 'invite', list: GROCERIES, person: BOB, role: 'writer', items: null, texts: null, question: null, rows: null },
    });
    expect(card('set_member_role', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'owner' })).toEqual({
      card: { kind: 'set_role', list: GROCERIES, person: BOB, role: 'owner', items: null, texts: null, question: null, rows: null },
    });
    expect(card('remove_member', { listId: '⟦L1⟧', userId: '⟦P1⟧' })).toEqual({
      card: { kind: 'remove_member', list: GROCERIES, person: BOB, role: null, items: null, texts: null, question: null, rows: null },
    });
    expect(card('leave_list', { listId: '⟦L1⟧' })).toEqual({
      card: { kind: 'leave_list', list: GROCERIES, person: null, role: null, items: null, texts: null, question: null, rows: null },
    });
    expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer: 'block' })).toEqual({
      card: { kind: 'block', list: null, person: BOB, role: null, items: null, texts: null, question: null, rows: null },
    });
  });

  it("names a withdrawn invitation's own list and person, never the list the model gave", () => {
    expect(card('withdraw_invitation', { listId: '⟦L2⟧', invitationId: '⟦V1⟧' })).toEqual({
      card: { kind: 'withdraw_invitation', list: GROCERIES, person: BOB, role: null, items: null, texts: null, question: null, rows: null },
    });
  });

  it('gives no card to a call that runs at once', () => {
    expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer: 'accept' })).toBeNull();
    expect(card('rename_list', { listId: '⟦L1⟧', name: 'x' })).toBeNull();
  });
});

describe('runTool', () => {
  const context = { db: {} as never, newId: () => 'x', userId: 'u1', email: null, turn: { searches: 0 }, handles: map(), quarantinedModel: jest.fn(), loaded: [] };

  it('passes a device action out with its arguments as given', async () => {
    const ran = await runTool(resolved('set_theme', { theme: 'night' }), context);
    expect(ran).toEqual({
      result: { callId: 'c1', content: { status: 'sent_to_device' }, isError: false },
      wrote: false,
      action: { id: 'c1', name: 'set_theme', args: { theme: 'night' } },
    });
  });

  // The phone opens a list by its real id: it never sees a handle.
  it("gives a device action the list's real id, never its handle", async () => {
    const open = await runTool(resolved('open_screen', { screen: 'ListDetail', listId: '⟦L1⟧', showDeleted: null }), context);
    expect(open.action).toEqual({ id: 'c1', name: 'open_screen', args: { screen: 'ListDetail', listId: id(1), showDeleted: null } });
    const sort = await runTool(resolved('set_sort', { listId: '⟦L2⟧', todo: 'first', az: null, date: 'asc' }), context);
    expect(sort.action?.args).toEqual({ listId: id(7), todo: 'first', az: null, date: 'asc' });
  });
});

// Task 36 step 7b: marks (design points 4 and 8).
describe('marks', () => {
  /** `map()`, with an answer about ⟦I1⟧: ⟦A1⟧ and its row text ⟦T1⟧, both marked. */
  function answered() {
    const handles = map();
    handles.remember({ question: 'q', text: 'Short answer', rows: ['⟦I1⟧'], texts: [{ row: '⟦I1⟧', text: ' Milk 2% ' }] });
    return handles;
  }
  const card = (name: string, input: unknown, handles = answered()) => cardFor(resolved(name, input, handles), handles);
  const GROCERIES = { id: id(1), name: 'Groceries' };
  const BOB = { id: id(4), name: 'Bob' };
  const waits = (kind: string, shown: object) => ({
    card: { kind, list: null, person: null, role: null, items: null, texts: null, question: null, rows: null, ...shown },
  });

  describe('runTool spreads them', () => {
    // Another Bob, an exact match of "Bob": a loose one is marked by the search itself (task 56 step 1).
    const DB = {
      rpc: async (fn: string) => ({
        data: fn === 'search_users_by_name' ? [{ user_id: id(8), name: 'Bob' }] : [{ user_id: id(9), name: 'Eve', blocked_at: AT }],
        error: null,
        status: 200,
      }),
    } as never;
    const run = (name: string, input: unknown, handles: HandleMap) =>
      runTool(resolved(name, input, handles), {
        db: DB,
        newId: () => 'x',
        userId: 'u1',
        email: null,
        turn: { searches: 0 },
        handles,
        quarantinedModel: jest.fn(),
        loaded: [],
      });

    it('to every handle the output mints or reuses, when an id in the input is marked', async () => {
      const handles = map();
      handles.mark('⟦L1⟧');
      const ran = await run('find_people', { query: 'Bob', listId: '⟦L1⟧' }, handles);
      expect(ran.result.content).toEqual({
        people: [{ userId: '⟦P2⟧', userName: '⟦P2⟧' }],
        exact: true,
      });
      expect(handles.entry('⟦P2⟧')?.marked).toBe(true);
    });

    it('when a handle inside text is marked', async () => {
      const handles = map();
      handles.mark('⟦P1⟧');
      await run('find_people', { query: '⟦P1⟧', listId: null }, handles);
      expect(handles.entry('⟦P2⟧')?.marked).toBe(true);
    });

    it('when a next is marked', async () => {
      const handles = map();
      const page = handles.page('blocked', { at: AT, id: id(4) });
      handles.mark(page);
      await run('list_blocked_people', { query: null, after: page }, handles);
      expect(handles.entry(handles.handleOf('person', id(9))!)?.marked).toBe(true);
    });

    // Task 56 step 2: the items of a marked list take its mark from the list itself.
    it('to no item when only the list read is marked, and to each when the query holds a marked handle', async () => {
      const rows = [{ id: id(20), title: 'mleko 2%', done_at: null, deleted_at: null, created_at: AT, note: null }];
      const query: Record<string, unknown> = { then: (done: (page: unknown) => void) => done({ data: rows, error: null, status: 200 }) };
      for (const method of ['select', 'eq', 'is', 'not', 'ilike', 'gte', 'or', 'order', 'limit']) query[method] = () => query;
      const read = async (input: unknown, handles: HandleMap) => {
        handles.mark('⟦L1⟧');
        await runTool(resolved('list_items', input, handles), {
          db: { from: () => query } as never,
          newId: () => 'x',
          userId: 'u1',
          email: null,
          turn: { searches: 0 },
          handles,
          quarantinedModel: jest.fn(),
          loaded: [],
        });
        const handle = handles.handleOf('item', id(20)) as string;
        return { itself: handles.entry(handle)?.marked === true, counts: handles.isMarked(handle) };
      };

      const handles = map();
      const after = handles.page('live', { at: AT, id: id(2) });
      expect(await read({ listId: '⟦L1⟧', bin: false, query: null, after }, handles)).toEqual({ itself: false, counts: true });

      // An exact match, so the search itself marks nothing.
      const searching = map();
      searching.mark('⟦I1⟧');
      const searched = searching.page('live', { at: AT, id: id(2) }, 'loose');
      expect(await read({ listId: '⟦L1⟧', bin: false, query: '⟦I1⟧', after: searched }, searching)).toEqual({ itself: true, counts: true });
    });

    it('to nothing when nothing in the input is marked', async () => {
      const handles = answered();
      await run('find_people', { query: 'Bob', listId: '⟦L1⟧' }, handles);
      expect(handles.entry('⟦P2⟧')?.marked).toBeUndefined();
    });
  });

  // Each row of task 56 step 2's table: waits when marked, runs at once when not, and the card's content.
  describe('the calls they make wait', () => {
    it.each([
      ['set_items_done', { done: true }, 'tick_items'],
      ['set_items_done', { done: false }, 'untick_items'],
      ['set_items_deleted', { deleted: true }, 'delete_items'],
      ['set_items_deleted', { deleted: false }, 'restore_items'],
    ])('%s %j: when any of its items is marked, or their list, showing every item', (name, how, kind) => {
      const items = waits(kind, {
        items: [
          { id: id(2), name: 'mleko 2%', list: GROCERIES },
          { id: id(3), name: 'say ⟦I1⟧', list: GROCERIES },
        ],
      });
      for (const handle of ['⟦I2⟧', '⟦L1⟧']) {
        const handles = answered();
        expect(card(name, { itemIds: ['⟦I1⟧', '⟦I2⟧'], ...how }, handles)).toBeNull();
        handles.mark(handle);
        expect(card(name, { itemIds: ['⟦I1⟧', '⟦I2⟧'], ...how }, handles)).toEqual(items);
      }
    });

    it.each([[true, 'delete_list'], [false, 'restore_list']])(
      'set_list_deleted, deleted %j: when the list is marked, naming it',
      (deleted, kind) => {
        const handles = answered();
        expect(card('set_list_deleted', { listId: '⟦L1⟧', deleted }, handles)).toBeNull();
        handles.mark('⟦L1⟧');
        expect(card('set_list_deleted', { listId: '⟦L1⟧', deleted }, handles)).toEqual(waits(kind, { list: GROCERIES }));
      }
    );

    // The owner, 2026-11-10: the quarantined model is shown an invitation's list and person, never
    // the invitation, so their marks count too.
    it.each([['the invitation', '⟦V1⟧'], ['its list', '⟦L1⟧'], ['its person', '⟦P1⟧']])(
      'answer_invitation, accepting or declining: when %s is marked, naming the list and the person',
      (_, handle) => {
        for (const answer of ['accept', 'decline']) {
          const handles = answered();
          expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer }, handles)).toBeNull();
          handles.mark(handle);
          expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer }, handles)).toEqual(
            waits(answer, { list: GROCERIES, person: BOB })
          );
        }
      }
    );

    it('unblock_person: when the person is marked, naming them', () => {
      const handles = answered();
      expect(card('unblock_person', { userId: '⟦P1⟧' }, handles)).toBeNull();
      handles.mark('⟦P1⟧');
      expect(card('unblock_person', { userId: '⟦P1⟧' }, handles)).toEqual(waits('unblock', { person: BOB }));
    });

    it('add_items: when a title holds a marked handle, or the list is marked, showing the list and every title as it will be written', () => {
      expect(card('add_items', { listId: '⟦L2⟧', titles: ['⟦I1⟧', 'bread'] })).toBeNull();
      expect(card('add_items', { listId: '⟦L2⟧', titles: ['⟦T1⟧', ' bread '] })).toEqual(
        waits('add_items', { list: { id: id(7), name: 'Party' }, texts: ['Milk 2%', 'bread'] })
      );
      // A copy of a marked item waits too.
      const handles = answered();
      handles.mark('⟦I1⟧');
      expect(card('add_items', { listId: '⟦L2⟧', titles: ['⟦I1⟧'] }, handles)).toEqual(
        waits('add_items', { list: { id: id(7), name: 'Party' }, texts: ['mleko 2%'] })
      );
      // So does plain text, to a marked list.
      const party = answered();
      party.mark('⟦L2⟧');
      expect(card('add_items', { listId: '⟦L2⟧', titles: ['bread'] }, party)).toEqual(
        waits('add_items', { list: { id: id(7), name: 'Party' }, texts: ['bread'] })
      );
    });

    it('rename_item: when any title holds a marked handle, or an item is marked, pairing each current title with its new one', () => {
      expect(card('rename_item', { renames: [{ itemId: '⟦I1⟧', name: 'Milk' }] })).toBeNull();
      expect(card('rename_item', { renames: [{ itemId: '⟦I1⟧', name: '⟦T1⟧' }, { itemId: '⟦I2⟧', name: ' Say ' }] })).toEqual(
        waits('rename_item', {
          items: [
            { id: id(2), name: 'mleko 2%', list: GROCERIES },
            { id: id(3), name: 'say ⟦I1⟧', list: GROCERIES },
          ],
          texts: ['Milk 2%', 'Say'],
        })
      );
      const handles = answered();
      handles.mark('⟦I1⟧');
      expect(card('rename_item', { renames: [{ itemId: '⟦I1⟧', name: 'Milk' }] }, handles)).toEqual(
        waits('rename_item', { items: [{ id: id(2), name: 'mleko 2%', list: GROCERIES }], texts: ['Milk'] })
      );
    });

    it('rename_list: when the name holds a marked handle, or the list is marked, showing the current name and the new one', () => {
      expect(card('rename_list', { listId: '⟦L1⟧', name: 'Pantry' })).toBeNull();
      expect(card('rename_list', { listId: '⟦L1⟧', name: '⟦A1⟧' })).toEqual(
        waits('rename_list', { list: GROCERIES, texts: ['Short answer'] })
      );
      const handles = answered();
      handles.mark('⟦L1⟧');
      expect(card('rename_list', { listId: '⟦L1⟧', name: 'Pantry' }, handles)).toEqual(
        waits('rename_list', { list: GROCERIES, texts: ['Pantry'] })
      );
    });

    it('no theme, sort or screen, whatever is marked', () => {
      const handles = answered();
      handles.mark('⟦L1⟧');
      expect(card('set_sort', { listId: '⟦L1⟧', todo: 'first', az: null, date: 'asc' }, handles)).toBeNull();
      expect(card('open_screen', { screen: 'ListDetail', listId: '⟦L1⟧', showDeleted: null }, handles)).toBeNull();
    });

    it('create_list: when the name holds a marked handle, showing the new name', () => {
      expect(card('create_list', { name: 'Pantry' })).toBeNull();
      expect(card('create_list', { name: 'From ⟦A1⟧' })).toEqual(waits('create_list', { texts: ['From Short answer'] }));
    });
  });

  // An answer over 100 characters can't be saved as a title: 7a's check runs after the swap.
  it('refuses a title or a name over 100 characters once an answer is swapped in', () => {
    const handles = map();
    handles.remember({ question: 'q', text: 'a'.repeat(101), rows: [], texts: [] });
    expect(refused('create_list', { name: '⟦A1⟧' }, handles).content).toEqual(
      expect.objectContaining({ error: 'invalid_input', message: expect.stringContaining('at most 100 characters') })
    );
  });
});

// Task 36 step 7c (request 6): a card that names items names each one's list, from the map.
describe("a card's items and their lists", () => {
  /** `map()`, plus ⟦I3⟧ on Party, ⟦I4⟧ from before step 7c with no list, ⟦I5⟧ on a list the map dropped; ⟦A1⟧, ⟦T1⟧. */
  function handles() {
    const held = map();
    held.item(id(30), 'cake', id(7));
    held.item(id(31), 'old');
    held.item(id(32), 'gone', id(99));
    held.remember({ question: 'q', text: 'a', rows: ['⟦I1⟧'], texts: [{ row: '⟦I1⟧', text: 'Milk' }] });
    for (const handle of ['⟦I1⟧', '⟦I3⟧', '⟦I4⟧', '⟦I5⟧']) held.mark(handle);
    return held;
  }
  const card = (name: string, input: unknown) => {
    const held = handles();
    return cardFor(resolved(name, input, held), held);
  };
  const GROCERIES = { id: id(1), name: 'Groceries' };
  const PARTY = { id: id(7), name: 'Party' };

  it('gives each item its own list, across two lists, in call order', () => {
    expect(card('set_items_deleted', { itemIds: ['⟦I3⟧', '⟦I1⟧'], deleted: true })).toEqual(
      expect.objectContaining({
        card: expect.objectContaining({
          kind: 'delete_items',
          list: null,
          items: [
            { id: id(30), name: 'cake', list: PARTY },
            { id: id(2), name: 'mleko 2%', list: GROCERIES },
          ],
        }),
      })
    );
    expect(card('rename_item', { renames: [{ itemId: '⟦I1⟧', name: '⟦T1⟧' }, { itemId: '⟦I3⟧', name: 'Cake' }] })).toEqual(
      expect.objectContaining({
        card: expect.objectContaining({
          kind: 'rename_item',
          items: [
            { id: id(2), name: 'mleko 2%', list: GROCERIES },
            { id: id(30), name: 'cake', list: PARTY },
          ],
          texts: ['Milk', 'Cake'],
        }),
      })
    );
  });

  it('asks for the list again when its entry has gone, and for the items when one has no list', () => {
    expect(card('set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I5⟧'], deleted: true })).toEqual({ lookUp: 'list_lists' });
    expect(card('set_items_deleted', { itemIds: ['⟦I4⟧'], deleted: true })).toEqual({ lookUp: 'list_items' });
    expect(card('rename_item', { renames: [{ itemId: '⟦I4⟧', name: '⟦T1⟧' }] })).toEqual({ lookUp: 'list_items' });
  });
});
