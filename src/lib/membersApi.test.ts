import {
  fetchInvitations,
  fetchMembers,
  inviteByEmail,
  inviteToList,
  leaveList,
  removeMember,
  searchUsers,
  setMemberRole,
  withdrawInvitation,
} from './membersApi';
import { supabase } from './supabase';

/**
 * `src/lib/supabase.ts` is mocked at the module boundary, the same seam `listsApi.test.ts` mocks —
 * these are RPCs, so there is no builder to fake, only `supabase.rpc` itself, and `inviteByEmail`
 * invokes an Edge Function.
 */
jest.mock('./supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn(), functions: { invoke: jest.fn() } },
}));

type Response = { data: unknown; error: { message: string; code?: string } | null; status?: number };

function respondToRpcWith(response: Response) {
  const rpc = jest.fn().mockResolvedValue(response);
  jest.mocked(supabase.rpc).mockImplementation(rpc as unknown as typeof supabase.rpc);
  return rpc;
}

beforeEach(() => {
  jest.clearAllMocks();
});

/**
 * The roster, the invitations, and the ways to change them — all RPCs because the `list_members`
 * select policy shows the caller exactly one row, their own, and the invitation tables have no
 * policy at all.
 */
describe('the membership calls', () => {
  it('maps the roster onto the client shape, name included', async () => {
    respondToRpcWith({
      data: [
        { user_id: 'u1', email: 'alice@example.com', name: 'Alice', role: 'owner' },
        // A row that hasn't cleared the name gate yet — null, not dropped from the response.
        { user_id: 'u2', email: 'bob@example.com', name: null, role: 'reader' },
      ],
      error: null,
    });

    expect(await fetchMembers('l1')).toEqual({
      members: [
        { userId: 'u1', email: 'alice@example.com', name: 'Alice', role: 'owner' },
        { userId: 'u2', email: 'bob@example.com', name: null, role: 'reader' },
      ],
      error: null,
    });
  });

  it('returns a failed roster read rather than throwing it', async () => {
    respondToRpcWith({ data: null, error: { message: 'JWT expired' } });

    expect(await fetchMembers('l1')).toEqual({ members: null, error: 'JWT expired' });
  });

  /**
   * PostgREST resolves an RPC by argument *name*, so a typo here reads as "function not found"
   * rather than as a bad argument. These assertions are the only thing that would catch it.
   */
  it('names every RPC argument the way the function declares it', async () => {
    const rpc = respondToRpcWith({ data: null, error: null, status: 204 });

    await fetchMembers('l1');
    expect(rpc).toHaveBeenLastCalledWith('list_members_of', { p_list_id: 'l1' });

    await searchUsers('bob');
    expect(rpc).toHaveBeenLastCalledWith('search_users_by_name', { p_query: 'bob' });

    await searchUsers('bob', 'l1');
    expect(rpc).toHaveBeenLastCalledWith('search_users_by_name', { p_query: 'bob', p_list_id: 'l1' });

    await inviteToList('l1', 'u3', 'writer');
    expect(rpc).toHaveBeenLastCalledWith('invite_to_list', {
      p_list_id: 'l1',
      p_user_id: 'u3',
      p_role: 'writer',
    });

    await fetchInvitations('l1');
    expect(rpc).toHaveBeenLastCalledWith('pending_invitations_of', { p_list_id: 'l1' });

    await withdrawInvitation('inv1');
    expect(rpc).toHaveBeenLastCalledWith('withdraw_invitation', { p_invitation_id: 'inv1' });

    await setMemberRole('l1', 'u2', 'owner');
    expect(rpc).toHaveBeenLastCalledWith('set_member_role', {
      p_list_id: 'l1',
      p_user_id: 'u2',
      p_role: 'owner',
    });

    await removeMember('l1', 'u2');
    expect(rpc).toHaveBeenLastCalledWith('remove_member', { p_list_id: 'l1', p_user_id: 'u2' });

    await leaveList('l1');
    expect(rpc).toHaveBeenLastCalledWith('leave_list', { p_list_id: 'l1' });
  });

  it('maps search results onto the client shape', async () => {
    respondToRpcWith({
      data: [
        { user_id: 'u3', name: 'Carol' },
        { user_id: 'u4', name: 'Caroline' },
      ],
      error: null,
    });

    expect(await searchUsers('car')).toEqual({
      users: [
        { userId: 'u3', name: 'Carol' },
        { userId: 'u4', name: 'Caroline' },
      ],
      error: null,
    });
  });

  it('returns a failed search rather than throwing it', async () => {
    respondToRpcWith({ data: null, error: { message: 'JWT expired' } });

    expect(await searchUsers('car')).toEqual({ users: null, error: 'JWT expired' });
  });

  it('maps the open invitations onto the client shape', async () => {
    respondToRpcWith({
      data: [
        { invitation_id: 'inv1', user_id: 'u3', name: 'Carol', role: 'reader', created_at: '2026-10-09T08:00:00+00:00' },
      ],
      error: null,
    });

    expect(await fetchInvitations('l1')).toEqual({
      invitations: [
        { kind: 'person', invitationId: 'inv1', userId: 'u3', name: 'Carol', role: 'reader', createdAt: '2026-10-09T08:00:00+00:00' },
      ],
      error: null,
    });
  });

  /**
   * Task 47: a row with `email` set is an invitation by address — claimable later, or already at an
   * existing account. Its `user_id` and `name` come back null (D2), and only the address is kept.
   */
  it('maps an invitation by name and one by address, each to its own kind', async () => {
    respondToRpcWith({
      data: [
        { invitation_id: 'inv1', user_id: 'u3', name: 'Carol', role: 'reader', created_at: '2026-10-09T08:00:00+00:00', email: null },
        { invitation_id: 'inv2', user_id: null, name: null, role: 'writer', created_at: '2026-10-10T08:00:00+00:00', email: 'anna.kowalska@gmail.com' },
      ],
      error: null,
    });

    expect(await fetchInvitations('l1')).toEqual({
      invitations: [
        { kind: 'person', invitationId: 'inv1', userId: 'u3', name: 'Carol', role: 'reader', createdAt: '2026-10-09T08:00:00+00:00' },
        { kind: 'address', invitationId: 'inv2', email: 'anna.kowalska@gmail.com', role: 'writer', createdAt: '2026-10-10T08:00:00+00:00' },
      ],
      error: null,
    });
  });

  /** A set-returning function with nothing to return may answer with a null body — not an error. */
  it('reads a null invitations body as none', async () => {
    respondToRpcWith({ data: null, error: null, status: 200 });

    expect(await fetchInvitations('l1')).toEqual({ invitations: [], error: null });
  });

  it('returns a failed invitations read rather than throwing it', async () => {
    respondToRpcWith({ data: null, error: { message: 'JWT expired' } });

    expect(await fetchInvitations('l1')).toEqual({ invitations: null, error: 'JWT expired' });
  });

  /**
   * "Already" refusals are `22023`, never `23505` — which `verdictFor` reads as `applied`, and would
   * have reported an invitation that was never sent as a success.
   */
  it('reads an "already invited" refusal as permanent, never as applied', async () => {
    respondToRpcWith({
      data: null,
      error: { message: 'they have already been invited', code: '22023' },
      status: 400,
    });

    expect(await inviteToList('l1', 'u3', 'writer')).toEqual({
      error: 'they have already been invited',
      verdict: 'permanent',
      sessionRevoked: false,
    });
  });

  it('reports a withdrawal that found nothing open in the database\'s words', async () => {
    respondToRpcWith({
      data: null,
      error: { message: 'this invitation is no longer open', code: 'P0002' },
      status: 500,
    });

    expect(await withdrawInvitation('inv1')).toEqual({
      error: 'this invitation is no longer open',
      verdict: 'permanent',
      sessionRevoked: false,
    });
  });

  /**
   * "That account no longer exists" is a user error, and it arrives as an HTTP 500 — which for
   * every other code means "the server is having a moment, send it again". The SQLSTATE has to win.
   * This is a race the UI only reaches if the target account vanishes between a search suggestion
   * and the tap on Invite — `canInvite` requires a `selected` suggestion, so there is no longer a
   * typo path into this refusal the way an unresolved email address once was.
   */
  it('classifies P0002 as a refusal despite its 500', async () => {
    respondToRpcWith({
      data: null,
      error: { message: 'that account no longer exists', code: 'P0002' },
      status: 500,
    });

    expect(await inviteToList('l1', 'deleted-user-id', 'reader')).toEqual({
      error: 'that account no longer exists',
      verdict: 'permanent',
      sessionRevoked: false,
    });
  });

  it('still classifies a plain 500 as worth retrying', async () => {
    respondToRpcWith({ data: null, error: { message: 'upstream is down' }, status: 500 });

    expect(await inviteToList('l1', 'u2', 'reader')).toEqual({
      error: 'upstream is down',
      verdict: 'retryable',
      sessionRevoked: false,
    });
  });

  /**
   * These three keep the database's own words rather than `humanize()`'s, but the detection itself
   * is shared with the outbox writes via `resultFor` — a kicked device's roster edit must redirect
   * exactly like a queued write does.
   */
  it('flags a membership RPC refused for a revoked session the same way a write is', async () => {
    respondToRpcWith({
      data: null,
      error: { message: 'this device has been signed out', code: '42501' },
      status: 403,
    });

    expect(await inviteToList('l1', 'u2', 'reader')).toMatchObject({
      sessionRevoked: true,
    });
  });
});

/**
 * Task 47: inviting an address goes through the `invite-by-email` Edge Function, never the RPC
 * directly, so the email can go after the answer. Its failures are read as `deleteAccountWithApple`'s
 * are, by the shared `functionResult`.
 */
describe('inviteByEmail', () => {
  const invoke = jest.mocked(supabase.functions.invoke);

  /** What functions-js returns for each kind of failure, as `profileApi.test.ts` fakes it. */
  function failedWith(name: string, context?: { status: number; body: unknown }) {
    const error = Object.assign(new Error(`${name} message`), {
      name,
      context: context && { status: context.status, json: async () => context.body },
    });
    invoke.mockResolvedValue({ data: null, error } as never);
  }

  it('sends the list, the address and the role, and reads success with no daily cap', async () => {
    invoke.mockResolvedValue({ data: { dailyCapReached: false }, error: null } as never);

    expect(await inviteByEmail('l1', 'anna@example.com', 'writer')).toEqual({
      error: null,
      verdict: 'ok',
      dailyCapReached: false,
    });
    expect(invoke.mock.calls).toEqual([
      ['invite-by-email', { body: { listId: 'l1', email: 'anna@example.com', role: 'writer' } }],
    ]);
  });

  it('reads dailyCapReached from the answer', async () => {
    invoke.mockResolvedValue({ data: { dailyCapReached: true }, error: null } as never);

    expect(await inviteByEmail('l1', 'anna@example.com', 'reader')).toEqual({
      error: null,
      verdict: 'ok',
      dailyCapReached: true,
    });
  });

  it('reads an answer without dailyCapReached as false', async () => {
    invoke.mockResolvedValue({ data: {}, error: null } as never);
    expect(await inviteByEmail('l1', 'anna@example.com', 'reader')).toMatchObject({ dailyCapReached: false });

    invoke.mockResolvedValue({ data: null, error: null } as never);
    expect(await inviteByEmail('l1', 'anna@example.com', 'reader')).toMatchObject({ dailyCapReached: false });
  });

  it("keeps a refusal's code and the database's words, as a permanent failure", async () => {
    failedWith('FunctionsHttpError', {
      status: 400,
      body: { code: '22023', message: 'they have already been invited' },
    });

    expect(await inviteByEmail('l1', 'anna@example.com', 'writer')).toEqual({
      error: 'they have already been invited',
      verdict: 'permanent',
      sessionRevoked: false,
      dailyCapReached: false,
    });
  });

  it("shows the inviter's daily cap in the database's words", async () => {
    failedWith('FunctionsHttpError', {
      status: 400,
      body: { code: 'IE001', message: 'you can invite 10 people by email a day' },
    });

    expect(await inviteByEmail('l1', 'anna@example.com', 'writer')).toEqual({
      error: 'you can invite 10 people by email a day',
      verdict: 'permanent',
      sessionRevoked: false,
      dailyCapReached: false,
    });
  });

  it('flags a revoked session', async () => {
    failedWith('FunctionsHttpError', {
      status: 403,
      body: { code: '42501', message: 'this device has been signed out' },
    });

    expect(await inviteByEmail('l1', 'anna@example.com', 'writer')).toMatchObject({
      sessionRevoked: true,
      dailyCapReached: false,
    });
  });

  it('reads a request that never got an answer as retryable', async () => {
    failedWith('FunctionsFetchError');

    expect(await inviteByEmail('l1', 'anna@example.com', 'writer')).toMatchObject({
      verdict: 'retryable',
      dailyCapReached: false,
    });
  });
});
