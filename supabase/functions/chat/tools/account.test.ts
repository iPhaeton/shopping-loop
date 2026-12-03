import * as db from './db/index.ts';
import type { Db } from './db/types.ts';
import { HandleMap } from './handles/HandleMap.ts';
import { resolve, runTool } from './index.ts';

jest.mock('./db/index.ts', () => {
  const actual = jest.requireActual('./db/index.ts');
  return { ...actual, profileOf: jest.fn() };
});

const DB = {} as Db;
const ME = 'aaaaaaaa-0000-4000-8000-000000000001';

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });

let handles: HandleMap;
beforeEach(() => {
  jest.clearAllMocks();
  handles = new HandleMap();
});

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown, email: string | null = 'anna@example.com') {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, { db: DB, newId: () => 'unused', userId: ME, email, turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] });
}

describe('get_account', () => {
  it("reads the caller's own name and the email the session carries, as a person and an email handle", async () => {
    jest.mocked(db.profileOf).mockReturnValue(ok({ name: 'Anna' }) as never);
    const { result, wrote } = await call('get_account', {});
    expect(db.profileOf).toHaveBeenCalledWith(DB, ME);
    expect(result.content).toEqual({ you: '⟦P1⟧', email: '⟦E1⟧' });
    expect(handles.entry('⟦P1⟧')).toEqual({ kind: 'person', id: ME, name: 'Anna' });
    expect(handles.entry('⟦E1⟧')).toEqual({ kind: 'email', id: ME, name: 'anna@example.com' });
    expect(wrote).toBe(false);
  });

  it('names a user with no name yet by the email, as list_members does', async () => {
    jest.mocked(db.profileOf).mockReturnValue(ok(null) as never);
    expect((await call('get_account', {})).result.content).toEqual({ you: '⟦P1⟧', email: '⟦E1⟧' });
    expect(handles.named('person', ME)).toEqual({ id: ME, name: 'anna@example.com' });
  });

  it('says null for an account with no email', async () => {
    jest.mocked(db.profileOf).mockReturnValue(ok({ name: 'Anna' }) as never);
    expect((await call('get_account', {}, null)).result.content).toEqual({ you: '⟦P1⟧', email: null });
  });
});

// The owner, task 36 step 6: the chat cannot change the name. The tool is gone, not behind a card.
describe('set_name', () => {
  it('is no tool: unknown_tool, and nothing written', async () => {
    const { result, wrote } = await call('set_name', { name: 'Bob' });
    expect(result).toEqual({
      callId: 'call_1',
      content: { error: 'unknown_tool', message: 'There is no tool named set_name.' },
      isError: true,
    });
    expect(wrote).toBe(false);
  });
});
