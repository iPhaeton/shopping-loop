import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve, runTool } from '../index.ts';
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

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

/**
 * The turn's map, as reads earlier in the chat left it: ⟦L1⟧ Groceries, ⟦P1⟧ Bob, ⟦P2⟧ Carol, and
 * ⟦V1⟧ Carol's invitation to Groceries.
 */
let handles: HandleMap;
let context: ToolContext;
beforeEach(() => {
  jest.clearAllMocks();
  handles = new HandleMap();
  handles.handle('list', LIST, 'Groceries');
  handles.handle('person', BOB, 'Bob');
  handles.handle('person', CAROL, 'Carol');
  handles.invitation(INVITATION, '⟦L1⟧', '⟦P2⟧');
  context = { db: DB, newId: () => 'unused', userId: ME, email: 'me@example.com', turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] };
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
// A person's handle as these tools return it: under two labels (task 42).
const user = (handle: string) => ({ userId: handle, userName: handle });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, context);
}

/** The model's part carries no id and none of these names or addresses (design point 1). */
function blind(content: unknown, ...names: string[]) {
  const text = JSON.stringify(content);
  expect(text).not.toMatch(UUID);
  for (const name of names) expect(text).not.toContain(name);
}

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
    const OTHER = 'cccccccc-0000-4000-8000-000000000002';
    jest.mocked(db.invitationsOf).mockReturnValue(
      ok([
        { invitation_id: INVITATION, user_id: CAROL, name: 'Carol', role: 'reader', created_at: '2026-10-28T09:00:00+00:00' },
        { invitation_id: OTHER, user_id: BOB, name: 'Bob', role: 'writer', created_at: '2026-10-29T09:00:00+00:00' },
      ]) as never
    );

    const { result, wrote } = await call('list_members', { listId: '⟦L1⟧', query: null });

    expect(db.membersOf).toHaveBeenCalledWith(DB, LIST);
    expect(db.invitationsOf).toHaveBeenCalledWith(DB, LIST);
    expect(result.content).toEqual({
      members: [
        { ...user('⟦P3⟧'), role: 'owner', you: true },
        { ...user('⟦P1⟧'), role: 'writer', you: false },
        { ...user('⟦P4⟧'), role: 'reader', you: false },
      ],
      invitations: [
        { invitationId: '⟦V1⟧', ...user('⟦P2⟧'), role: 'reader', createdAt: '2026-10-28T09:00:00+00:00' },
        { invitationId: '⟦V2⟧', ...user('⟦P1⟧'), role: 'writer', createdAt: '2026-10-29T09:00:00+00:00' },
      ],
    });
    const { members, invitations } = result.content as { members: object[]; invitations: object[] };
    expect(Object.keys(members[0])).toEqual(['userId', 'userName', 'role', 'you']);
    expect(Object.keys(invitations[0])).toEqual(['invitationId', 'userId', 'userName', 'role', 'createdAt']);
    blind(result.content, 'Anna', 'Bob', 'Carol', 'Groceries', '@example.com');
    // The other half: each person's name, a missing one the email, and each invitation with its list.
    expect(handles.named('person', NONAME)).toEqual({ id: NONAME, name: 'old@example.com' });
    expect(handles.named('person', ME)).toEqual({ id: ME, name: 'Anna' });
    expect(handles.invitationOf(OTHER)).toEqual({ list: { id: LIST, name: 'Groceries' }, person: { id: BOB, name: 'Bob' } });
    expect(wrote).toBe(false);
  });

  it('reads no invitations for a member who does not own the list', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: null });
    expect(db.invitationsOf).not.toHaveBeenCalled();
    expect(result.content).toEqual(expect.objectContaining({ invitations: [] }));
  });

  it("answers not_found for a list the user isn't on", async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(null) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: null });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'not_found' }) }));
  });

  it('reports a failed read with its code and words', async () => {
    jest.mocked(db.membersOf).mockReturnValue(failure(0, '', 'TypeError: fetch failed') as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: null });
    expect(result.content).toEqual({ error: 'read_failed', code: null, message: 'TypeError: fetch failed' });
  });

  // After step 7a's paid run: a member named in the request took a detour through find_people.
  it('keeps only the members and invitations whose whole name is the trimmed query, ignoring case', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner')) as never);
    const OTHER = 'cccccccc-0000-4000-8000-000000000002';
    jest.mocked(db.invitationsOf).mockReturnValue(
      ok([
        { invitation_id: INVITATION, user_id: CAROL, name: 'Carol', role: 'reader', created_at: '2026-10-28T09:00:00+00:00' },
        { invitation_id: OTHER, user_id: BOB, name: 'Bob', role: 'writer', created_at: '2026-10-29T09:00:00+00:00' },
      ]) as never
    );

    const { result } = await call('list_members', { listId: '⟦L1⟧', query: '  bOB ' });

    // The same reads as with no query: the roster is matched after it is read.
    expect(db.membersOf).toHaveBeenCalledWith(DB, LIST);
    expect(db.invitationsOf).toHaveBeenCalledWith(DB, LIST);
    expect(result.content).toEqual({
      members: [{ ...user('⟦P1⟧'), role: 'writer', you: false }],
      invitations: [{ invitationId: '⟦V2⟧', ...user('⟦P1⟧'), role: 'writer', createdAt: '2026-10-29T09:00:00+00:00' }],
      exact: true,
    });
    expect(['⟦P1⟧', '⟦V2⟧', '⟦L1⟧'].map((handle) => handles.isMarked(handle))).toEqual([false, false, false]);
    // Only what was shown went into the map.
    expect(handles.named('person', ME)).toBeNull();
    expect(handles.named('person', NONAME)).toBeNull();
  });

  it('matches a member with no name by the email shown for them', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: 'OLD@' });
    expect(result.content).toEqual({ members: [{ ...user('⟦P3⟧'), role: 'reader', you: false }], invitations: [], exact: false });
  });

  it("answers an empty roster, not not_found, when nobody's name holds the query", async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: 'Zofia' });
    expect(result).toEqual(expect.objectContaining({ content: { members: [], invitations: [], exact: false } }));
    expect(result.isError).toBeFalsy();
  });

  // Task 56 step 1: the exact matches if there are any, otherwise the loose ones, marked.
  it('decides once over members and invitations: an exact match among either leaves out every loose one', async () => {
    const OTHER = 'cccccccc-0000-4000-8000-000000000002';
    const invited = (name: string) =>
      ok([{ invitation_id: OTHER, user_id: CAROL, name, role: 'reader', created_at: '2026-10-28T09:00:00+00:00' }]);
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner')) as never);

    jest.mocked(db.invitationsOf).mockReturnValue(invited('Bobby') as never);
    const member = await call('list_members', { listId: '⟦L1⟧', query: 'bob' });
    expect(member.result.content).toEqual({ members: [{ ...user('⟦P1⟧'), role: 'writer', you: false }], invitations: [], exact: true });

    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner').map((row) => (row.name === 'Bob' ? { ...row, name: 'Bobby' } : row))) as never);
    jest.mocked(db.invitationsOf).mockReturnValue(invited('Bob') as never);
    const invitee = await call('list_members', { listId: '⟦L1⟧', query: 'bob' });
    expect(invitee.result.content).toEqual({
      members: [],
      invitations: [{ invitationId: '⟦V2⟧', ...user('⟦P2⟧'), role: 'reader', createdAt: '2026-10-28T09:00:00+00:00' }],
      exact: true,
    });
    expect(['⟦P1⟧', '⟦P2⟧', '⟦V2⟧'].map((handle) => handles.isMarked(handle))).toEqual([false, false, false]);
  });

  it('marks each person and invitation found by only part of the name, and never the list', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('owner')) as never);
    jest.mocked(db.invitationsOf).mockReturnValue(
      ok([{ invitation_id: INVITATION, user_id: CAROL, name: 'Bo Derek', role: 'reader', created_at: '2026-10-28T09:00:00+00:00' }]) as never
    );
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: 'bo' });
    expect(result.content).toEqual({
      members: [{ ...user('⟦P1⟧'), role: 'writer', you: false }],
      invitations: [{ invitationId: '⟦V1⟧', ...user('⟦P2⟧'), role: 'reader', createdAt: '2026-10-28T09:00:00+00:00' }],
      exact: false,
    });
    expect(['⟦P1⟧', '⟦P2⟧', '⟦V1⟧', '⟦L1⟧'].map((handle) => handles.isMarked(handle))).toEqual([true, true, true, false]);
  });

  it('matches a whole email shown for a missing name', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: 'old@example.com' });
    expect(result.content).toEqual({ members: [{ ...user('⟦P3⟧'), role: 'reader', you: false }], invitations: [], exact: true });
  });

  it('reads everyone for a query of only spaces, as list_lists does', async () => {
    jest.mocked(db.membersOf).mockReturnValue(ok(roster('writer')) as never);
    const { result } = await call('list_members', { listId: '⟦L1⟧', query: '   ' });
    expect((result.content as { members: unknown[] }).members).toHaveLength(3);
    expect(result.content).not.toHaveProperty('exact');
  });
});

describe('find_people', () => {
  it('searches by the trimmed name, with the list when given', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(ok([{ user_id: BOB, name: 'Bob Stone' }]) as never);

    const { result } = await call('find_people', { query: '  bob ', listId: '⟦L1⟧' });
    await call('find_people', { query: 'bob', listId: null });

    expect(db.searchPeople).toHaveBeenNthCalledWith(1, DB, 'bob', LIST);
    expect(db.searchPeople).toHaveBeenNthCalledWith(2, DB, 'bob', null);
    expect(result.content).toEqual({ people: [user('⟦P1⟧')], exact: false });
    blind(result.content, 'Bob');
    expect(handles.named('person', BOB)).toEqual({ id: BOB, name: 'Bob Stone' });
  });

  // Task 56 step 1: names are unique ignoring case, so a whole match is the one person meant.
  it('gives only the person whose whole name is the query, ignoring case and spaces around it, unmarked', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(
      ok([
        { user_id: BOB, name: 'Celina Test' },
        { user_id: NONAME, name: 'Celina Tester' },
      ]) as never
    );

    const { result } = await call('find_people', { query: ' celina TEST ', listId: null });

    expect(db.searchPeople).toHaveBeenCalledWith(DB, 'celina TEST', null);
    expect(result.content).toEqual({ people: [user('⟦P1⟧')], exact: true });
    expect(handles.isMarked('⟦P1⟧')).toBe(false);
    // Only what was shown went into the map.
    expect(handles.named('person', NONAME)).toBeNull();
  });

  it('gives everyone the search found when no whole name is the query, each marked', async () => {
    jest.mocked(db.searchPeople).mockReturnValue(
      ok([
        { user_id: BOB, name: 'Celina Test' },
        { user_id: CAROL, name: 'Celina Tester' },
      ]) as never
    );

    const { result } = await call('find_people', { query: 'celina', listId: '⟦L1⟧' });

    expect(result.content).toEqual({ people: [user('⟦P1⟧'), user('⟦P2⟧')], exact: false });
    expect(['⟦P1⟧', '⟦P2⟧', '⟦L1⟧'].map((handle) => handles.isMarked(handle))).toEqual([true, true, false]);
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
      expect((await call('find_people', { query: `name ${n}`, listId: null })).result.content).toEqual({ people: [], exact: false });
    }

    const { result } = await call('find_people', { query: 'one more', listId: null });

    expect(result.content).toEqual(expect.objectContaining({ status: 'refused', code: 'too_many_searches' }));
    expect(db.searchPeople).toHaveBeenCalledTimes(MAX_SEARCHES);
  });
});

describe('the sharing writes', () => {
  it.each([
    ['invite', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'reader' }, db.inviteToList, [DB, LIST, BOB, 'reader']],
    ['set_member_role', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'owner' }, db.setMemberRole, [DB, LIST, BOB, 'owner']],
    ['remove_member', { listId: '⟦L1⟧', userId: '⟦P1⟧' }, db.removeMember, [DB, LIST, BOB]],
    ['leave_list', { listId: '⟦L1⟧' }, db.leaveList, [DB, LIST]],
    // `withdrawInvitation` sends the invitation alone.
    ['withdraw_invitation', { listId: '⟦L1⟧', invitationId: '⟦V1⟧' }, db.withdrawInvitation, [DB, INVITATION]],
  ])('%s makes its call and reports applied', async (name, input, query, args) => {
    jest.mocked(query).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call(name, input);
    expect(query).toHaveBeenCalledWith(...args);
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
    expect(wrote).toBe(true);
  });

  it("passes the database's refusal on with its code and words", async () => {
    jest.mocked(db.inviteToList).mockReturnValue(failure(400, '22023', 'they have already been invited') as never);
    const { result, wrote } = await call('invite', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'writer' });
    expect(result.content).toEqual({ status: 'refused', code: '22023', message: 'they have already been invited' });
    expect(wrote).toBe(false);
  });

  it('refuses a role outside the three', async () => {
    const { result } = await call('set_member_role', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'admin' });
    expect(result).toEqual(expect.objectContaining({ isError: true, content: expect.objectContaining({ error: 'invalid_input' }) }));
    expect(db.setMemberRole).not.toHaveBeenCalled();
  });

  it('ends the turn on a revoked session', async () => {
    jest.mocked(db.removeMember).mockReturnValue(failure(403, '42501', 'this device has been signed out') as never);
    await expect(call('remove_member', { listId: '⟦L1⟧', userId: '⟦P1⟧' })).rejects.toThrow('this device has been signed out');
  });
});

// Task 36 step 6: each sharing write waits behind a card that names its targets from the map alone
// (step 7a).
describe('the cards', () => {
  const at = (name: string, input: unknown) => {
    const resolution = resolve({ id: 'call_1', name, input }, handles);
    return resolution.ok ? cardFor(resolution, handles) : resolution.content;
  };
  const GROCERIES = { id: LIST, name: 'Groceries' };

  it.each([
    ['invite', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'reader' }, { kind: 'invite', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: 'reader', items: null, texts: null, question: null, rows: null }],
    ['set_member_role', { listId: '⟦L1⟧', userId: '⟦P1⟧', role: 'owner' }, { kind: 'set_role', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: 'owner', items: null, texts: null, question: null, rows: null }],
    ['remove_member', { listId: '⟦L1⟧', userId: '⟦P1⟧' }, { kind: 'remove_member', list: GROCERIES, person: { id: BOB, name: 'Bob' }, role: null, items: null, texts: null, question: null, rows: null }],
    ['leave_list', { listId: '⟦L1⟧' }, { kind: 'leave_list', list: GROCERIES, person: null, role: null, items: null, texts: null, question: null, rows: null }],
  ])('%s waits, its card named from the map', (name, input, card) => {
    expect(at(name, input)).toEqual({ card });
  });

  it("names a withdrawn invitation's own list and person, never the list the model gave", () => {
    handles.handle('list', '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f20', 'Other');
    expect(at('withdraw_invitation', { listId: '⟦L2⟧', invitationId: '⟦V1⟧' })).toEqual({
      card: { kind: 'withdraw_invitation', list: GROCERIES, person: { id: CAROL, name: 'Carol' }, role: null, items: null, texts: null, question: null, rows: null },
    });
  });

  it.each([
    ['invite', { listId: '⟦L9⟧', userId: '⟦P1⟧', role: 'reader' }, 'list_lists'],
    ['invite', { listId: '⟦L1⟧', userId: '⟦P9⟧', role: 'reader' }, 'find_people'],
    ['set_member_role', { listId: '⟦L1⟧', userId: '⟦P9⟧', role: 'reader' }, 'list_members'],
    ['remove_member', { listId: '⟦L1⟧', userId: '⟦P9⟧' }, 'list_members'],
    ['remove_member', { listId: '⟦L9⟧', userId: '⟦P1⟧' }, 'list_lists'],
    ['leave_list', { listId: '⟦L9⟧' }, 'list_lists'],
    ['withdraw_invitation', { listId: '⟦L1⟧', invitationId: '⟦V9⟧' }, 'list_members'],
  ])('%s %j naming a handle the map does not hold gets no card, and names the read to make again', (name, input, read) => {
    expect(at(name, input)).toEqual({ status: 'refused', code: 'look_up_first', message: `read it again with ${read}` });
  });

  it('runs none of the reads at once', () => {
    expect(at('list_members', { listId: '⟦L1⟧', query: null })).toBeNull();
    expect(at('find_people', { query: 'bob', listId: null })).toBeNull();
  });
});
