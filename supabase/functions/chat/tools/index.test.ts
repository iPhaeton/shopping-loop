import type { ToolCall } from '../adapters/types.ts';
import { HandleMap } from './handles/HandleMap.ts';
import { cardFor, resolve, runTool, toolSpecs, WAITING } from './index.ts';
import { QUERY_HOLDS_HANDLES } from './schema/constants.ts';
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

describe('the catalogue', () => {
  // Every action the signed-in UI offers (D4) but the three session ones and the name (step 6), in
  // registry order. A change here is a change to what the model can do, and to `promptVersion()`:
  // step 7's split should show up as a deliberate edit to this list.
  it('holds exactly these tools, in this order', () => {
    expect(toolSpecs().map(({ name }) => name)).toEqual([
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
    ]);
  });

  // The calls that can wait behind a confirmation card (step 6): the four the UI confirms first, and
  // invite and role change, which reach another person. `answer_invitation` waits for a block, and,
  // since step 7b, for a marked accept. Step 7b's others wait only when a mark says so, and so does
  // task 49 step 4's set_item_note.
  it('makes exactly these calls wait for the user', () => {
    expect(WAITING).toEqual([
      'create_list',
      'rename_list',
      'set_list_deleted',
      'add_items',
      'rename_item',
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
  });

  // At most 20 strict tools fit in one request (`ToolSpec`), so only the writes are strict. A new
  // write is strict too, and has to fit.
  it('makes exactly the database writes strict', () => {
    expect(toolSpecs().filter(({ strict }) => strict).map(({ name }) => name)).toEqual([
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

  it('declares every input required, as strict tool use needs', () => {
    for (const { inputSchema } of toolSpecs()) {
      const { properties, required } = inputSchema as { properties: object; required: string[] };
      expect([...required].sort()).toEqual(Object.keys(properties).sort());
    }
  });

  // Step 7a: an id property takes the handle pattern of its kind, never `format: uuid`.
  it('takes no real id anywhere: every id property is a handle', () => {
    const text = JSON.stringify(toolSpecs().map(({ inputSchema }) => inputSchema));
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
    const text = toolSpecs()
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
    const queries = toolSpecs().flatMap(({ name, inputSchema }) => {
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
    ]);
    for (const [, description] of queries) expect(description).toContain(QUERY_HOLDS_HANDLES);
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
  const context = { db: {} as never, newId: () => 'x', userId: 'u1', email: null, turn: { searches: 0 }, handles: map(), quarantinedModel: jest.fn() };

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
    const DB = {
      rpc: async (fn: string) => ({
        data: fn === 'search_users_by_name' ? [{ user_id: id(8), name: 'Bobby' }] : [{ user_id: id(9), name: 'Eve', blocked_at: AT }],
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
      });

    it('to every handle the output mints or reuses, when an id in the input is marked', async () => {
      const handles = map();
      handles.mark('⟦L1⟧');
      const ran = await run('find_people', { query: 'Bob', listId: '⟦L1⟧' }, handles);
      expect(ran.result.content).toEqual({
        people: [{ userId: '⟦P2⟧', userName: '⟦P2⟧', exact: false }],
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
      await run('list_blocked_people', { after: page }, handles);
      expect(handles.entry(handles.handleOf('person', id(9))!)?.marked).toBe(true);
    });

    it('to nothing when nothing in the input is marked', async () => {
      const handles = answered();
      await run('find_people', { query: 'Bob', listId: '⟦L1⟧' }, handles);
      expect(handles.entry('⟦P2⟧')?.marked).toBeUndefined();
    });
  });

  it('notes a marked handle in a text argument, never a marked id', () => {
    expect(resolved('rename_list', { listId: '⟦L1⟧', name: 'x ⟦T1⟧' }, answered()).markedText).toBe(true);
    const marked = answered();
    marked.mark('⟦L1⟧');
    expect(resolved('rename_list', { listId: '⟦L1⟧', name: 'Pantry' }, marked).markedText).toBe(false);
    expect(resolved('rename_list', { listId: '⟦L1⟧', name: '⟦I1⟧' }, answered()).markedText).toBe(false);
  });

  // Each row of the step's table: waits when marked, runs at once when not, and the card's content.
  describe('the calls they make wait', () => {
    it('set_items_deleted, binning: when any of its items is marked, showing every item', () => {
      const handles = answered();
      expect(card('set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I2⟧'], deleted: true }, handles)).toBeNull();
      handles.mark('⟦I2⟧');
      expect(card('set_items_deleted', { itemIds: ['⟦I1⟧', '⟦I2⟧'], deleted: true }, handles)).toEqual(
        waits('delete_items', {
          items: [
            { id: id(2), name: 'mleko 2%', list: GROCERIES },
            { id: id(3), name: 'say ⟦I1⟧', list: GROCERIES },
          ],
        })
      );
      // Restoring runs at once, marked or not; so does ticking.
      expect(card('set_items_deleted', { itemIds: ['⟦I2⟧'], deleted: false }, handles)).toBeNull();
      expect(card('set_items_done', { itemIds: ['⟦I2⟧'], done: true }, handles)).toBeNull();
    });

    it('set_list_deleted, binning: when the list is marked, naming it', () => {
      const handles = answered();
      expect(card('set_list_deleted', { listId: '⟦L1⟧', deleted: true }, handles)).toBeNull();
      handles.mark('⟦L1⟧');
      expect(card('set_list_deleted', { listId: '⟦L1⟧', deleted: true }, handles)).toEqual(waits('delete_list', { list: GROCERIES }));
      expect(card('set_list_deleted', { listId: '⟦L1⟧', deleted: false }, handles)).toBeNull();
    });

    // The owner, 2026-11-10: the quarantined model is shown an invitation's list and person, never
    // the invitation, so their marks count too.
    it.each([['the invitation', '⟦V1⟧'], ['its list', '⟦L1⟧'], ['its person', '⟦P1⟧']])(
      'answer_invitation, accepting: when %s is marked, naming the list and the person',
      (_, handle) => {
        const handles = answered();
        expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer: 'accept' }, handles)).toBeNull();
        handles.mark(handle);
        expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer: 'accept' }, handles)).toEqual(
          waits('accept', { list: GROCERIES, person: BOB })
        );
        // Declining runs at once.
        expect(card('answer_invitation', { invitationId: '⟦V1⟧', answer: 'decline' }, handles)).toBeNull();
      }
    );

    it('unblock_person: when the person is marked, naming them', () => {
      const handles = answered();
      expect(card('unblock_person', { userId: '⟦P1⟧' }, handles)).toBeNull();
      handles.mark('⟦P1⟧');
      expect(card('unblock_person', { userId: '⟦P1⟧' }, handles)).toEqual(waits('unblock', { person: BOB }));
    });

    it('add_items: when a title holds a marked handle, showing the list and every title as it will be written', () => {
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
    });

    it('rename_item: when any title holds a marked handle, pairing each current title with its new one', () => {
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
    });

    it('rename_list: when the name holds a marked handle, showing the current name and the new one', () => {
      expect(card('rename_list', { listId: '⟦L1⟧', name: 'Pantry' })).toBeNull();
      expect(card('rename_list', { listId: '⟦L1⟧', name: '⟦A1⟧' })).toEqual(
        waits('rename_list', { list: GROCERIES, texts: ['Short answer'] })
      );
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
