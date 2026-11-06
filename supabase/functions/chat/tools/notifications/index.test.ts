import type { Seen } from '../cards/types.ts';
import { decodeCursor, encodeCursor } from '../cursor/index.ts';
import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { cardFor, runTool } from '../index.ts';

/** The database faked at the query-function seam; `db/index.test.ts` checks the queries themselves. */
jest.mock('../db/index.ts', () => {
  const actual = jest.requireActual('../db/index.ts');
  return {
    ...actual,
    notificationPage: jest.fn(),
    acceptInvitation: jest.fn(),
    declineInvitation: jest.fn(),
    blockInviter: jest.fn(),
    blockedPage: jest.fn(),
    unblockUser: jest.fn(),
  };
});

const DB = {} as Db;
const context = { db: DB, newId: () => 'unused', userId: 'u1', email: null, turn: { searches: 0 } };
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const ACTOR = 'aaaaaaaa-0000-4000-8000-000000000002';
const INVITATION = 'cccccccc-0000-4000-8000-000000000001';
const AT = '2026-10-28T09:00:00.123456+00:00';

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

const call = (name: string, input: unknown) => runTool({ id: 'call_1', name, input }, context);

function row(n: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `dddddddd-0000-4000-8000-${String(n).padStart(12, '0')}`,
    kind: 'invitation_accepted',
    created_at: AT,
    read_at: null,
    actor_id: ACTOR,
    actor_name: 'Bob',
    list_id: LIST,
    list_name: 'Groceries',
    invitation_id: null,
    role: null,
    status: null,
    available: null,
    ...overrides,
  };
}

beforeEach(() => jest.clearAllMocks());

describe('list_notifications', () => {
  it('maps each kind, and reads page 1 without marking anything read', async () => {
    jest.mocked(db.notificationPage).mockReturnValue(
      ok([
        row(1, { kind: 'list_invitation', invitation_id: INVITATION, role: 'writer', status: 'pending', available: true }),
        row(2, { read_at: AT }),
        row(3, { kind: 'invitation_declined' }),
      ]) as never
    );

    const { result, wrote } = await call('list_notifications', { after: null });

    expect(db.notificationPage).toHaveBeenCalledWith(DB, null);
    expect(result.content).toEqual({
      notifications: [
        {
          id: row(1).id,
          kind: 'list_invitation',
          createdAt: AT,
          read: false,
          actor: { userId: ACTOR, name: 'Bob' },
          list: { id: LIST, name: 'Groceries' },
          invitation: { id: INVITATION, role: 'writer', status: 'pending', available: true },
        },
        expect.objectContaining({ id: row(2).id, kind: 'invitation_accepted', read: true, invitation: null }),
        expect.objectContaining({ id: row(3).id, kind: 'invitation_declined', read: false, invitation: null }),
      ],
      next: null,
    });
    expect(wrote).toBe(false);
  });

  it('drops a kind it predates, and an invitation missing its fields, as toNotification does', async () => {
    jest.mocked(db.notificationPage).mockReturnValue(
      ok([row(1, { kind: 'list_renamed' }), row(2, { kind: 'list_invitation' }), row(3)]) as never
    );
    const { result } = await call('list_notifications', { after: null });
    expect((result.content as { notifications: { id: string }[] }).notifications.map(({ id }) => id)).toEqual([row(3).id]);
  });

  it('takes the cursor from the rows as read, dropped ones included, and pages on from it', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => row(n, n === PAGE - 1 ? { kind: 'list_renamed' } : {}));
    jest.mocked(db.notificationPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_notifications', { after: null });
    const { next } = result.content as { next: string };
    expect(decodeCursor(next, 'notifications')).toEqual({ at: AT, id: rows[PAGE - 1].id });

    await call('list_notifications', { after: next });
    expect(db.notificationPage).toHaveBeenLastCalledWith(DB, { at: AT, id: rows[PAGE - 1].id });
  });

  it("refuses a cursor of another stream", async () => {
    const after = encodeCursor('blocked', { at: AT, id: ACTOR });
    const { result } = await call('list_notifications', { after });
    expect(result.isError).toBe(true);
    expect(db.notificationPage).not.toHaveBeenCalled();
  });
});

describe('seen', () => {
  it('takes each notification’s list and person, and each invitation with both', async () => {
    const OTHER = 'aaaaaaaa-0000-4000-8000-000000000009';
    jest.mocked(db.notificationPage).mockReturnValue(
      ok([
        row(1, { kind: 'list_invitation', invitation_id: INVITATION, role: 'writer', status: 'pending', available: true }),
        row(2, { actor_id: OTHER, actor_name: 'Carol', list_name: 'Groceries' }),
      ]) as never
    );
    expect((await call('list_notifications', { after: null })).seen).toEqual({
      lists: { [LIST]: 'Groceries' },
      people: { [ACTOR]: 'Bob', [OTHER]: 'Carol' },
      invitations: { [INVITATION]: { userId: ACTOR, listId: LIST } },
    });
  });

  it('takes the blocked people', async () => {
    jest.mocked(db.blockedPage).mockReturnValue(ok([{ user_id: ACTOR, name: 'Bob', blocked_at: AT }]) as never);
    expect((await call('list_blocked_people', { after: null })).seen).toEqual({ people: { [ACTOR]: 'Bob' } });
  });
});

describe('answer_invitation', () => {
  it.each([
    ['accept', db.acceptInvitation],
    ['decline', db.declineInvitation],
    ['block', db.blockInviter],
  ])('%s makes its own call', async (answer, query) => {
    jest.mocked(query).mockReturnValue(ok(answer === 'accept' ? LIST : null) as never);
    const { result, wrote } = await call('answer_invitation', { invitationId: INVITATION, answer });

    expect(query).toHaveBeenCalledWith(DB, INVITATION);
    expect(result.content).toEqual({
      status: 'applied',
      code: null,
      message: null,
      listId: answer === 'accept' ? LIST : null,
    });
    expect(wrote).toBe(true);
  });

  it("keeps the database's own words for a limit, with no listId", async () => {
    jest.mocked(db.acceptInvitation).mockReturnValue(failure(400, 'LM002', 'they are already on 1000 lists') as never);
    const { result } = await call('answer_invitation', { invitationId: INVITATION, answer: 'accept' });
    expect(result.content).toEqual({ status: 'refused', code: 'LM002', message: 'they are already on 1000 lists', listId: null });
  });

  it('refuses an answer outside the three', async () => {
    const { result } = await call('answer_invitation', { invitationId: INVITATION, answer: 'maybe' });
    expect(result.isError).toBe(true);
    expect(db.acceptInvitation).not.toHaveBeenCalled();
  });
});

// Task 36 step 6: only a block waits, as the Notifications screen confirms only a block.
describe("answer_invitation's card", () => {
  const SEEN: Seen = { people: { [ACTOR]: 'Bob' }, invitations: { [INVITATION]: { userId: ACTOR, listId: LIST } } };
  const at = (answer: string, seen = SEEN) => cardFor({ id: 'call_1', name: 'answer_invitation', input: { invitationId: INVITATION, answer } }, seen);

  it('a block waits, naming the person who sent the invitation', () => {
    expect(at('block')).toEqual({ card: { kind: 'block', list: null, person: { id: ACTOR, name: 'Bob' }, role: null } });
  });

  it('an accept or a decline runs at once', () => {
    expect(at('accept')).toBeNull();
    expect(at('decline')).toBeNull();
  });

  it('a block of an invitation not in seen names list_notifications', () => {
    expect(at('block', { people: { [ACTOR]: 'Bob' }, invitations: {} })).toEqual({ lookUp: 'list_notifications' });
  });
});

describe('list_blocked_people and unblock_person', () => {
  it('reads a page of blocked people, with a cursor from a full one', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => ({
      user_id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`,
      name: `Person ${n}`,
      blocked_at: AT,
    }));
    jest.mocked(db.blockedPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_blocked_people', { after: null });
    const content = result.content as { people: unknown[]; next: string };

    expect(db.blockedPage).toHaveBeenCalledWith(DB, null);
    expect(content.people[0]).toEqual({ userId: rows[0].user_id, name: 'Person 0', blockedAt: AT });
    expect(decodeCursor(content.next, 'blocked')).toEqual({ at: AT, id: rows[PAGE - 1].user_id });
  });

  it('unblocks by user id', async () => {
    jest.mocked(db.unblockUser).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call('unblock_person', { userId: ACTOR });
    expect(db.unblockUser).toHaveBeenCalledWith(DB, ACTOR);
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
    expect(wrote).toBe(true);
  });
});
