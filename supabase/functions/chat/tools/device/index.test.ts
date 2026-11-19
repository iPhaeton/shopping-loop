import { HandleMap } from '../handles/HandleMap.ts';
import { resolve, runTool } from '../index.ts';
import { openScreen, setSort } from './index.ts';

const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';

/** The open list, ⟦L1⟧, as the loop puts it in the map. */
const handles = new HandleMap();
handles.handle('list', LIST, 'Groceries');

/** Device tools run nothing here: no database at all, so a context with none proves it. */
const context = { db: {} as never, newId: () => 'unused', userId: 'u1', email: null, turn: { searches: 0 }, handles, quarantinedModel: jest.fn() };

async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_9', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_9', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, context);
}

describe('the device actions', () => {
  it.each([
    ['set_theme', { theme: 'night' }, { theme: 'night' }],
    ['set_sort', { listId: null, todo: null, az: 'asc', date: 'desc' }, { listId: null, todo: null, az: 'asc', date: 'desc' }],
    ['set_sort', { listId: '⟦L1⟧', todo: 'first', az: null, date: 'asc' }, { listId: LIST, todo: 'first', az: null, date: 'asc' }],
    ['open_screen', { screen: 'ListDetail', listId: '⟦L1⟧', showDeleted: true }, { screen: 'ListDetail', listId: LIST, showDeleted: true }],
    ['open_screen', { screen: 'Notifications', listId: null, showDeleted: null }, { screen: 'Notifications', listId: null, showDeleted: null }],
    // Passed on: the app ignores a list id and a bin flag where a screen takes none.
    ['open_screen', { screen: 'Account', listId: '⟦L1⟧', showDeleted: false }, { screen: 'Account', listId: LIST, showDeleted: false }],
    ['open_site_page', { page: 'privacy' }, { page: 'privacy' }],
  ])('%s %j goes to the app with its arguments resolved: a list by its real id', async (name, input, args) => {
    expect(await call(name, input)).toEqual({
      result: { callId: 'call_9', content: { status: 'sent_to_device' }, isError: false },
      wrote: false,
      action: { id: 'call_9', name, args },
    });
  });

  it.each([
    ['a to-do sort for the lists', 'set_sort', { listId: null, todo: 'first', az: null, date: 'asc' }],
    ['ListDetail without a list', 'open_screen', { screen: 'ListDetail', listId: null, showDeleted: null }],
    ['Sharing without a list', 'open_screen', { screen: 'Sharing', listId: null, showDeleted: null }],
    ['a theme outside the three', 'set_theme', { theme: 'dark' }],
    ['a screen the app does not have', 'open_screen', { screen: 'Settings', listId: null, showDeleted: null }],
    ['a real list id in place of its handle', 'open_screen', { screen: 'ListDetail', listId: LIST, showDeleted: null }],
  ])('refuses %s, and sends nothing', async (_, name, input) => {
    const ran = await call(name, input);
    expect(ran.result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect('action' in ran && ran.action).toBeFalsy();
  });
});

// Task 44, issue 17: a screen hides the chat, so the description says when to open one.
describe('open_screen', () => {
  it('is called only when the user asks to see a screen, or agrees to an offer', () => {
    expect(openScreen.spec.description).toMatch(
      /^Call it only when the user asks to see a screen, or says yes when you offer one: it hides the chat\. /
    );
  });
});

// Task 45, issue 16: "A null key is off" had the model turn `date` off, sure it would undo A–Z.
describe('set_sort', () => {
  it('says date is never off and only breaks ties, and what to pass when the context shows no sort', () => {
    const { description, inputSchema } = setSort.spec;
    expect(description).not.toContain('A null key is off');
    expect(description).toContain(
      'The keys apply in that order, so `date` only orders rows the keys before it leave tied, and never undoes them.'
    );
    expect(description).toContain('`todo` and `az` can be null, for off; `date` is never off.');
    expect(description).toContain('Keep the date order the context shows, or pass "asc" when it shows none for that list.');
    expect(inputSchema.properties?.date).toEqual({ type: 'string', enum: ['asc', 'desc'], description: 'asc or desc; never off.' });
  });

  it('still refuses a date that is off, and sends nothing', async () => {
    for (const date of [null, 'null']) {
      const ran = await call('set_sort', { listId: '⟦L1⟧', todo: 'first', az: 'asc', date });
      expect(ran.result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
      expect('action' in ran && ran.action).toBeFalsy();
    }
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
