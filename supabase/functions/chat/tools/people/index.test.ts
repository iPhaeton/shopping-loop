import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { cardFor, runTool } from '../index.ts';
import type { ToolContext } from '../tool/types.ts';
import { MAX_SEARCHES } from './constants.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the queries themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return {
    ...actual,
    membersOf: jest.fn(),
    invitationsOf: jest.fn(),
    searchPeople: jest.fn(),
    inviteToList: jest.fn(),
    setMemberRole: jest.fn(),
    removeMember: jest.fn(),
    leaveList: jest.fn(),
    withdrawInvitation: jest.fn(),
  };
});

const DB = {} as Db;
const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
const BOB = 'aaaaaaaa-0000-4000-8000-000000000002';
const NONAME = 'aaaaaaaa-0000-4000-8000-000000000003';
const CAROL = 'aaaaaaaa-0000-4000-8000-000000000004';
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const INVITATION = 'cccccccc-0000-4000-8000-000000000001';

let context: ToolContext;
beforeEach(() => {
  jest.clearAllMocks();
  context = { db: DB, newId: () => 'unused', userId: ME, email: 'me@example.com', turn: { searches: 0 } };
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

const call = (name: string, input: unknown) => runTool({ id: 'call_1', name, input }, context);

function roster(myRole: string) {
  return [
    { user_id: ME, email: 'me@example.com', name: 'Anna', role: myRole },
    { user_id: BOB, email: 'bob@example.com', name: 'Bob', role: 'writer' },
    { user_id: NONAME, email: 'old@example.com', name: null, role: 'reader' },
  ];
}

describe('list_members', () => {
  it("reads an owner's roster and its open invitations, a missing name shown as the email", async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner')) as never);
    jest.mocked(db.invitationsOf).mockReturnValue(
      ok([{ invitation_id: INVITATION, user_id: BOB, name: 'Carol', role: 'reader', created_at: '2026-10-28T09:00:00+00:00' }]) as never
    );

    const { result, wrote } = await call('list_members', { listId: LIST });

    expect(db.membersOf).toHaveBeenCalledWith(DB, LIST);
    expect(db.invitationsOf).toHaveBeenCalledWith(DB, LIST);
    expect(result.content).toEqual({
      members: [
        { userId: ME, name: 'Anna', role: 'owner', you: true },
        { userId: BOB, name: 'Bob', role: 'writer', you: false },
        { userId: NONAME, name: 'old@example.com', role: 'reader', you: false },
      ],
      invitations: [
        { invitationId: INVITATION, userId: BOB, name: 'Carol', role: 'reader', createdAt: '2026-10-28T09:00:00+00:00' },
      ],
    });
    expect(wrote).toBe(false);
  });

  it('puts every member and invitee in seen, and each invitation with its list', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner')) as never);
    jest.mocked(db.invitationsOf).mockReturnValue(
      ok([{ invitation_id: INVITATION, user_id: CAROL, name: 'Carol', role: 'reader', created_at: '2026-10-28T09:00:00+00:00' }]) as never
    );

    expect((await call('list_members', { listId: LIST })).seen).toEqual({
      people: { [ME]: 'Anna', [BOB]: 'Bob', [NONAME]: 'old@example.com', [CAROL]: 'Carol' },
      invitations: { [INVITATION]: { userId: CAROL, listId: LIST } },
    });
  });

  it('sends no email when the member has a name', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: LIST });
    expect(JSON.stringify(result.content)).not.toContain('bob@example.com');
    expect(JSON.stringify(result.content)).not.toContain('me@example.com');
  });

  it('reads no invitations for a member who does not own the list', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: LIST });
    expect(db.invitationsOf).not.toHaveBeenCalled();
    expect(result.content).toEqual(expect.objectContaining({ invitations: [] }));
  });

  it("answers not_found for a list the user isn't on", async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(null) as never);
    const { result } = await call('list_members', { listId: LIST });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'not_found' }) }));
  });

  it('reports a failed read with its code and words', async () => {
    jest.mocked(db.membersOf).mockReturnValue(failure(0, '', 'TypeError: fetch failed') as never);
    const { result } = await call('list_members', { listId: LIST });
    expect(result.content).toEqual({ error: 'read_failed', code: null, message: 'TypeError: fetch failed' });
  });
});

describe('find_people', () => {
  it('searches by the trimmed name, with the list when given', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(ok([{ user_id: BOB, name: 'Bob Stone' }]) as never);

    const { result } = await call('find_people', { query: '  bob ', listId: LIST });
    await call('find_people', { query: 'bob', listId: null });

    expect(db.searchPeople).toHaveBeenNthCalledWith(1, DB, 'bob', LIST);
    expect(db.searchPeople).toHaveBeenNthCalledWith(2, DB, 'bob', null);
    expect(result.content).toEqual({ people: [{ userId: BOB, name: 'Bob Stone', exact: false }] });
  });

  it('puts the people it found in seen', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(ok([{ user_id: BOB, name: 'Bob Stone' }]) as never);
    expect((await call('find_people', { query: 'bob', listId: null })).seen).toEqual({ people: { [BOB]: 'Bob Stone' } });
  });

  it('marks the person whose whole name is the query, ignoring case and spaces around it', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(
      ok([
        { user_id: BOB, name: 'Celina Test' },
        { user_id: CAROL, name: 'Celina Tester' },
      ]) as never
    );

    const { result } = await call('find_people', { query: ' celina TEST ', listId: null });

    expect(result.content).toEqual({
      people: [
        { userId: BOB, name: 'Celina Test', exact: true },
        { userId: CAROL, name: 'Celina Tester', exact: false },
      ],
    });
  });

  it('refuses a query under 3 characters without a call, and does not count it', async () => {
    const { result } = await call('find_people', { query: ' bo ', listId: null });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(db.searchPeople).not.toHaveBeenCalled();
    expect(context.turn.searches).toBe(0);
  });

  it(`refuses a search past ${MAX_SEARCHES} in one turn, without a call`, async () => {
    jest.mocked(db.searchPeople).mockReturnValue(ok([]) as never);
    for (let n = 0; n < MAX_SEARCHES; n++) {
      expect((await call('find_people', { query: `name ${n}`, listId: null })).result.content).toEqual({ people: [] });
    }

    const { result } = await call('find_people', { query: 'one more', listId: null });

    expect(result.content).toEqual(expect.objectContaining({ status: 'refused', code: 'too_many_searches' }));
    expect(db.searchPeople).toHaveBeenCalledTimes(MAX_SEARCHES);
  });
});

describe('the sharing writes', () => {
  it.each([
    ['invite', { listId: LIST, userId: BOB, role: 'reader' }, db.inviteToList, [DB, LIST, BOB, 'reader']],
    ['set_member_role', { listId: LIST, userId: BOB, role: 'owner' }, db.setMemberRole, [DB, LIST, BOB, 'owner']],
    ['remove_member', { listId: LIST, userId: BOB }, db.removeMember, [DB, LIST, BOB]],
    ['leave_list', { listId: LIST }, db.leaveList, [DB, LIST]],
    // `withdrawInvitation` sends the invitation alone.
    ['withdraw_invitation', { listId: LIST, invitationId: INVITATION }, db.withdrawInvitation, [DB, INVITATION]],
  ])('%s makes its call and reports applied', async (name, input, query, args) => {
    jest.mocked(query).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call(name, input);
    expect(query).toHaveBeenCalledWith(...args);
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
    expect(wrote).toBe(true);
  });

  it("passes the database's refusal on with its code and words", async () => {
    jest.mocked(db.inviteToList).mockReturnValue(failure(400, '22023', 'they have already been invited') as never);
    const { result, wrote } = await call('invite', { listId: LIST, userId: BOB, role: 'writer' });
    expect(result.content).toEqual({ status: 'refused', code: '22023', message: 'they have already been invited' });
    expect(wrote).toBe(false);
  });

  it('refuses a role outside the three', async () => {
    const { result } = await call('set_member_role', { listId: LIST, userId: BOB, role: 'admin' });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(db.setMemberRole).not.toHaveBeenCalled();
  });

  it('ends the turn on a revoked session', async () => {
    jest.mocked(db.removeMember).mockReturnValue(failure(403, '42501', 'this device has been signed out') as never);
    await expect(call('remove_member', { listId: LIST, userId: BOB })).rejects.toThrow('this device has been signed out');
  });
});

// Task 36 step 6: each sharing write waits behind a card that names its targets from `seen` alone.
describe('the cards', () => {
  const at = (name: string, input: unknown) => cardFor({ id: 'call_1', name, input }, SEEN);
  const SEEN = {
    lists: { [LIST]: 'Groceries' },
    people: { [BOB]: 'Bob', [CAROL]: 'Carol' },
    invitations: { [INVITATION]: { userId: CAROL, listId: LIST } },
  };
  const GROCERIES = { id: LIST, name: 'Groceries' };

  it.each([
    ['invite', { listId: LIST, userId: BOB, role: 'reader' }, { kind: 'invite', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: 'reader' }],
    ['set_member_role', { listId: LIST, userId: BOB, role: 'owner' }, { kind: 'set_role', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: 'owner' }],
    ['remove_member', { listId: LIST, userId: BOB }, { kind: 'remove_member', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: null }],
    ['leave_list', { listId: LIST }, { kind: 'leave_list', list: GROCERIES, person: null, role: null }],
  ])('%s waits, its card built from seen', (name, input, card) => {
    expect(at(name, input)).toEqual({ card });
  });

  it("names a withdrawn invitation's own list and person, never the list the model gave", () => {
    const OTHER = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f20';
    expect(at('withdraw_invitation', { listId: OTHER, invitationId: INVITATION })).toEqual({
      card: { kind: 'withdraw_invitation', list: GROCERIES, person: { id: CAROL, name: 'Carol' }, role: null },
    });
  });

  it.each([
    ['invite', { listId: NONAME, userId: BOB, role: 'reader' }, 'list_lists'],
    ['invite', { listId: LIST, userId: NONAME, role: 'reader' }, 'find_people'],
    ['set_member_role', { listId: LIST, userId: NONAME, role: 'reader' }, 'list_members'],
    ['remove_member', { listId: LIST, userId: NONAME }, 'list_members'],
    ['remove_member', { listId: NONAME, userId: BOB }, 'list_lists'],
    ['leave_list', { listId: NONAME }, 'list_lists'],
    ['withdraw_invitation', { listId: LIST, invitationId: NONAME }, 'list_members'],
  ])('%s %j with an id not in seen names the read to make first', (name, input, lookUp) => {
    expect(at(name, input)).toEqual({ lookUp });
  });

  it('runs none of the reads at once', () => {
    expect(at('list_members', { listId: LIST })).toBeNull();
    expect(at('find_people', { query: 'bob', listId: null })).toBeNull();
  });
});
