import * as db from './db/index.ts';
import type { Db } from './db/types.ts';
import { runTool } from './index.ts';

jest.mock('./db/index.ts', () => {
  const actual = jest.requireActual('./db/index.ts');
  return { ...actual, profileOf: jest.fn() };
});

const DB = {} as Db;
const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
const context = { db: DB, newId: () => 'unused', userId: ME, email: 'anna@example.com', turn: { searches: 0 } };

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const call = (name: string, input: unknown) => runTool({ id: 'call_1', name, input }, context);

beforeEach(() => jest.clearAllMocks());

describe('get_account', () => {
  it("reads the caller's own name, and the email the session carries", async () => {
    jest.mocked(db.profileOf).mockReturnValue(ok({ name: 'Anna' }) as never);
    const { result, wrote } = await call('get_account', {});
    expect(db.profileOf).toHaveBeenCalledWith(DB, ME);
    expect(result.content).toEqual({ name: 'Anna', email: 'anna@example.com' });
    expect(wrote).toBe(false);
  });

  it('says null for a name not chosen yet', async () => {
    jest.mocked(db.profileOf).mockReturnValue(ok(null) as never);
    expect((await call('get_account', {})).result.content).toEqual({ name: null, email: 'anna@example.com' });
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
