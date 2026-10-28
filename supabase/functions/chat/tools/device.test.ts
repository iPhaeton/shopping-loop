import { runTool } from './index.ts';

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
  ])('%s %j goes to the app as given, and does not end the turn', async (name, input) => {
    expect(await call(name, input)).toEqual({
      result: { callId: 'call_9', content: { status: 'sent_to_device' }, isError: false },
      wrote: false,
      action: { id: 'call_9', name, args: input, endsTurn: false },
    });
  });

  it.each(['sign_out', 'sign_out_everywhere', 'delete_account'])('%s ends the turn', async (name) => {
    expect((await call(name, {})).action).toEqual({ id: 'call_9', name, args: {}, endsTurn: true });
  });

  it.each([
    ['a to-do sort for the lists', 'set_sort', { listId: null, todo: 'first', az: null, date: 'asc' }],
    ['ListDetail without a list', 'open_screen', { screen: 'ListDetail', listId: null, showDeleted: null }],
    ['Sharing without a list', 'open_screen', { screen: 'Sharing', listId: null, showDeleted: null }],
    ['a theme outside the three', 'set_theme', { theme: 'dark' }],
    ['a screen the app does not have', 'open_screen', { screen: 'Settings', listId: null, showDeleted: null }],
    ['an input a session action does not take', 'delete_account', { confirm: true }],
  ])('refuses %s, and sends nothing', async (_, name, input) => {
    const ran = await call(name, input);
    expect(ran.result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(ran.action).toBeUndefined();
  });
});
