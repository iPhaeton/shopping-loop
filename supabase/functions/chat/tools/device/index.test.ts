import { runTool } from '../index.ts';

/** Device tools run nothing here: no database at all, so a context with none proves it. */
const context = { db: {} as never, newId: () => 'unused', userId: 'u1', email: null, turn: { searches: 0 } };
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';

const call = (name: string, input: unknown) => runTool({ id: 'call_9', name, input }, context);

describe('the device actions', () => {
  it.each([
    ['set_theme', { theme: 'night' }],
    ['set_sort', { listId: null, todo: null, az: 'asc', date: 'desc' }],
    ['set_sort', { listId: LIST, todo: 'first', az: null, date: 'asc' }],
    ['open_screen', { screen: 'ListDetail', listId: LIST, showDeleted: true }],
    ['open_screen', { screen: 'Notifications', listId: null, showDeleted: null }],
    // Passed on as given: the app ignores a list id and a bin flag where a screen takes none.
    ['open_screen', { screen: 'Account', listId: LIST, showDeleted: false }],
    ['open_site_page', { page: 'privacy' }],
  ])('%s %j goes to the app as given', async (name, input) => {
    expect(await call(name, input)).toEqual({
      result: { callId: 'call_9', content: { status: 'sent_to_device' }, isError: false },
      wrote: false,
      action: { id: 'call_9', name, args: input },
    });
  });

  it.each([
    ['a to-do sort for the lists', 'set_sort', { listId: null, todo: 'first', az: null, date: 'asc' }],
    ['ListDetail without a list', 'open_screen', { screen: 'ListDetail', listId: null, showDeleted: null }],
    ['Sharing without a list', 'open_screen', { screen: 'Sharing', listId: null, showDeleted: null }],
    ['a theme outside the three', 'set_theme', { theme: 'dark' }],
    ['a screen the app does not have', 'open_screen', { screen: 'Settings', listId: null, showDeleted: null }],
  ])('refuses %s, and sends nothing', async (_, name, input) => {
    const ran = await call(name, input);
    expect(ran.result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(ran.action).toBeUndefined();
  });
});

// Task 36 step 6, request 6: the chat cannot sign out, sign out everywhere or delete the account. The
// tools are gone, not behind a card, so a call to one is a call to no tool at all.
describe('the session tools', () => {
  it.each(['sign_out', 'sign_out_everywhere', 'delete_account'])('%s is no tool: unknown_tool, and nothing sent', async (name) => {
    const ran = await call(name, {});
    expect(ran).toEqual({
      result: {
        callId: 'call_9',
        content: { error: 'unknown_tool', message: `There is no tool named ${name}.` },
        isError: true,
      },
      wrote: false,
    });
  });
});
