import { runTool, toolSpecs, WAITING } from './index.ts';

describe('the catalogue', () => {
  // Every action the signed-in UI offers (D4) but the three session ones (step 6, request 6), in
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
      'set_name',
      'set_theme',
      'set_sort',
      'open_screen',
      'open_site_page',
    ]);
  });

  // The calls that can wait behind a confirmation card (step 6): the four the UI confirms first, and
  // invite and role change, which reach another person. `answer_invitation` waits for a block only.
  it('makes exactly these calls wait for the user', () => {
    expect(WAITING).toEqual([
      'invite',
      'set_member_role',
      'remove_member',
      'leave_list',
      'withdraw_invitation',
      'answer_invitation',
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
      'invite',
      'set_member_role',
      'remove_member',
      'leave_list',
      'withdraw_invitation',
      'answer_invitation',
      'unblock_person',
      'set_name',
    ]);
  });

  it('declares every input required, as strict tool use needs', () => {
    for (const { inputSchema } of toolSpecs()) {
      const { properties, required } = inputSchema as { properties: object; required: string[] };
      expect([...required].sort()).toEqual(Object.keys(properties).sort());
    }
  });

  it('adds no caution wording to any description before step 7 (D5)', () => {
    const text = toolSpecs()
      .map(({ description }) => description)
      .join('\n');
    expect(text).not.toMatch(/only when|be careful|confirm|make sure|never because/i);
  });
});

describe('runTool', () => {
  it('passes a device action out with its arguments as given', async () => {
    const context = { db: {} as never, newId: () => 'x', userId: 'u1', email: null, turn: { searches: 0 } };
    const ran = await runTool({ id: 'call_7', name: 'set_theme', input: { theme: 'night' } }, context);
    expect(ran).toEqual({
      result: { callId: 'call_7', content: { status: 'sent_to_device' }, isError: false },
      wrote: false,
      action: { id: 'call_7', name: 'set_theme', args: { theme: 'night' } },
    });
  });
});
