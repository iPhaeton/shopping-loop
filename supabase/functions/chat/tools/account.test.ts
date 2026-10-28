import * as db from './db.ts';
import { runTool } from './index.ts';

jest.mock('./db.ts', () => {
  const actual = jest.requireActual('./db.ts');
  return { ...actual, profileOf: jest.fn(), setName: jest.fn() };
});

const DB = {} as db.Db;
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

describe('set_name', () => {
  it('sets the name and reports applied', async () => {
    jest.mocked(db.setName).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call('set_name', { name: 'Anna K' });
    expect(db.setName).toHaveBeenCalledWith(DB, 'Anna K');
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
    expect(wrote).toBe(true);
  });

  it('reads a taken name as refused, not as success', async () => {
    jest.mocked(db.setName).mockReturnValue(
      Promise.resolve({ data: null, error: { code: '22023', message: 'that name is taken' }, status: 400 }) as never
    );
    const { result, wrote } = await call('set_name', { name: 'Bob' });
    expect(result.content).toEqual({ status: 'refused', code: '22023', message: 'that name is taken' });
    expect(wrote).toBe(false);
  });
});
