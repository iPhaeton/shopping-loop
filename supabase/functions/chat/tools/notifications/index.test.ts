import { PAGE } from '../db/constants.ts';
import * as db from '../db/index.ts';
import type { Db } from '../db/types.ts';
import { HandleMap } from '../handles/HandleMap.ts';
import { cardFor, resolve, runTool } from '../index.ts';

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
const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const ACTOR = 'aaaaaaaa-0000-4000-8000-000000000002';
const INVITATION = 'cccccccc-0000-4000-8000-000000000001';
const AT = '2026-10-28T09:00:00.123456+00:00';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

let handles: HandleMap;
beforeEach(() => {
  jest.clearAllMocks();
  handles = new HandleMap();
});

const ok = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
// A handle under two labels, as these tools return it (task 42).
const labelled = (handle: string) => ({ id: handle, name: handle });
const listed = (handle: string | null) => ({ listId: handle, listName: handle });
const user = (handle: string) => ({ userId: handle, userName: handle });
const failure = (status: number, code: string, message: string) =>
  Promise.resolve({ data: null, error: { code, message }, status });

/** One call as the loop makes it: resolved against the map, then run. */
async function call(name: string, input: unknown) {
  const resolution = resolve({ id: 'call_1', name, input }, handles);
  if (!resolution.ok) {
    return { result: { callId: 'call_1', content: resolution.content, isError: resolution.isError }, wrote: false };
  }
  return runTool(resolution, { db: DB, newId: () => 'unused', userId: 'u1', email: null, turn: { searches: 0 }, handles, quarantinedModel: jest.fn(), loaded: [] });
}

/** The model's part carries no id and none of these names (design point 1). */
function blind(content: unknown, ...names: string[]) {
  const text = JSON.stringify(content);
  expect(text).not.toMatch(UUID);
  for (const name of names) expect(text).not.toContain(name);
}

/** Bob's invitation to Groceries, as `list_notifications` would have put it in the map: ⟦V1⟧. */
function invited(): string {
  const list = handles.handle('list', LIST, 'Groceries');
  const person = handles.handle('person', ACTOR, 'Bob');
  return handles.invitation(INVITATION, list, person);
}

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

describe('list_notifications', () => {
  it('maps each kind by handles, and reads page 1 without marking anything read', async () => {
    const OTHER = 'aaaaaaaa-0000-4000-8000-000000000009';
    jest.mocked(db.notificationPage).mockReturnValue(
      ok([
        row(1, { kind: 'list_invitation', invitation_id: INVITATION, role: 'writer', status: 'pending', available: true }),
        row(2, { read_at: AT }),
        row(3, { kind: 'invitation_declined', actor_id: OTHER, actor_name: 'Carol' }),
      ]) as never
    );

    const { result, wrote } = await call('list_notifications', { query: null, exact: false, after: null });

    expect(db.notificationPage).toHaveBeenCalledWith(DB, null);
    // The notification's own id goes: no tool takes it.
    expect(result.content).toEqual({
      notifications: [
        {
          kind: 'list_invitation',
          createdAt: AT,
          read: false,
          actor: labelled('⟦P1⟧'),
          list: labelled('⟦L1⟧'),
          invitation: { id: '⟦V1⟧', role: 'writer', status: 'pending', available: true },
        },
        { kind: 'invitation_accepted', createdAt: AT, read: true, actor: labelled('⟦P1⟧'), list: labelled('⟦L1⟧'), invitation: null },
        { kind: 'invitation_declined', createdAt: AT, read: false, actor: labelled('⟦P2⟧'), list: labelled('⟦L1⟧'), invitation: null },
      ],
      next: null,
    });
    blind(result.content, 'Bob', 'Carol', 'Groceries');
    // The other half: each list and person, and each invitation with both.
    expect(handles.invitationOf(INVITATION)).toEqual({ list: { id: LIST, name: 'Groceries' }, person: { id: ACTOR, name: 'Bob' } });
    expect(handles.named('person', OTHER)).toEqual({ id: OTHER, name: 'Carol' });
    expect(wrote).toBe(false);
  });

  it('drops a kind it predates, and an invitation missing its fields, as toNotification does', async () => {
    jest.mocked(db.notificationPage).mockReturnValue(
      ok([row(1, { kind: 'list_renamed' }), row(2, { kind: 'list_invitation' }), row(3)]) as never
    );
    const { result } = await call('list_notifications', { query: null, exact: false, after: null });
    expect((result.content as { notifications: { kind: string }[] }).notifications.map(({ kind }) => kind)).toEqual([
      'invitation_accepted',
    ]);
  });

  it('takes the next handle from the rows as read, dropped ones included, and pages on from it', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => row(n, n === PAGE - 1 ? { kind: 'list_renamed' } : {}));
    jest.mocked(db.notificationPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_notifications', { query: null, exact: false, after: null });
    const { next } = result.content as { next: string };
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'notifications', at: AT, id: rows[PAGE - 1].id });

    await call('list_notifications', { query: null, exact: false, after: next });
    expect(db.notificationPage).toHaveBeenLastCalledWith(DB, { at: AT, id: rows[PAGE - 1].id });
  });

  it('refuses a next handle of another stream', async () => {
    const after = handles.page('blocked', { at: AT, id: ACTOR });
    const { result } = await call('list_notifications', { query: null, exact: false, after });
    expect(result.isError).toBe(true);
    expect(db.notificationPage).not.toHaveBeenCalled();
  });

  // After step 7a's paid run: an invitation to a list the user is not on could not be found by the
  // list's name, since list_lists reads only the user's own lists.
  describe('with a query', () => {
    const GARDEN = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f20';
    const CAROL = 'aaaaaaaa-0000-4000-8000-000000000009';
    const page = () =>
      ok([
        row(1, {
          kind: 'list_invitation',
          list_id: GARDEN,
          list_name: 'Garden',
          invitation_id: INVITATION,
          role: 'writer',
          status: 'pending',
          available: true,
        }),
        row(2),
        row(3, { kind: 'invitation_declined', actor_id: CAROL, actor_name: 'Carol' }),
      ]);

    it("keeps the notifications whose list's name holds the trimmed query, ignoring case", async () => {
      jest.mocked(db.notificationPage).mockReturnValue(page() as never);

      const { result } = await call('list_notifications', { query: ' gARDEN ', exact: false, after: null });

      // The same call as with no query: the page is matched after it is read.
      expect(db.notificationPage).toHaveBeenCalledWith(DB, null);
      expect(result.content).toEqual({
        notifications: [
          {
            kind: 'list_invitation',
            createdAt: AT,
            read: false,
            actor: labelled('⟦P1⟧'),
            list: labelled('⟦L1⟧'),
            invitation: { id: '⟦V1⟧', role: 'writer', status: 'pending', available: true },
          },
        ],
        next: null,
      });
      expect(handles.invitationOf(INVITATION)).toEqual({ list: { id: GARDEN, name: 'Garden' }, person: { id: ACTOR, name: 'Bob' } });
      // Only what was shown went into the map.
      expect(handles.named('list', LIST)).toBeNull();
      expect(handles.named('person', CAROL)).toBeNull();
    });

    it("keeps the notifications whose sender's name holds the query", async () => {
      jest.mocked(db.notificationPage).mockReturnValue(page() as never);
      const { result } = await call('list_notifications', { query: 'carol', exact: false, after: null });
      expect(result.content).toEqual({
        notifications: [{ kind: 'invitation_declined', createdAt: AT, read: false, actor: labelled('⟦P1⟧'), list: labelled('⟦L1⟧'), invitation: null }],
        next: null,
      });
      expect(handles.named('person', CAROL)).toEqual({ id: CAROL, name: 'Carol' });
    });

    it("keeps only a list's or a sender's whole name with exact, ignoring case", async () => {
      const SHED = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f21';
      const CAROLINE = 'aaaaaaaa-0000-4000-8000-000000000010';
      const rows = () =>
        ok([
          row(1, { list_id: GARDEN, list_name: 'Garden' }),
          row(2, { list_id: SHED, list_name: 'Garden shed' }),
          row(3, { actor_id: CAROL, actor_name: 'Carol' }),
          row(4, { actor_id: CAROLINE, actor_name: 'Caroline' }),
        ]);
      const found = async (query: string) => {
        jest.mocked(db.notificationPage).mockReturnValue(rows() as never);
        const { result } = await call('list_notifications', { query, exact: true, after: null });
        return (result.content as { notifications: unknown[] }).notifications.length;
      };

      expect(await found(' gARDEN ')).toBe(1);
      expect(handles.named('list', GARDEN)).toEqual({ id: GARDEN, name: 'Garden' });
      // What the search left out never reached the map.
      expect(handles.named('list', SHED)).toBeNull();

      expect(await found('carol')).toBe(1);
      expect(handles.named('person', CAROL)).toEqual({ id: CAROL, name: 'Carol' });
      expect(handles.named('person', CAROLINE)).toBeNull();

      // Part of a name is no match.
      expect(await found('gard')).toBe(0);
    });

    it('reads every notification with a null query, whatever exact says', async () => {
      jest.mocked(db.notificationPage).mockReturnValue(page() as never);
      const { result } = await call('list_notifications', { query: null, exact: true, after: null });
      expect((result.content as { notifications: unknown[] }).notifications).toHaveLength(3);
    });

    it('still pages on from the last row read when nothing on a full page matches', async () => {
      const rows = Array.from({ length: PAGE }, (_, n) => row(n));
      jest.mocked(db.notificationPage).mockReturnValue(ok(rows) as never);

      const { result } = await call('list_notifications', { query: 'Garden', exact: false, after: null });
      const { notifications, next } = result.content as { notifications: unknown[]; next: string };

      expect(notifications).toEqual([]);
      expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'notifications', at: AT, id: rows[PAGE - 1].id });
    });
  });
});

describe('answer_invitation', () => {
  it.each([
    ['accept', db.acceptInvitation],
    ['decline', db.declineInvitation],
    ['block', db.blockInviter],
  ])('%s makes its own call', async (answer, query) => {
    const invitation = invited();
    jest.mocked(query).mockReturnValue(ok(answer === 'accept' ? LIST : null) as never);
    const { result, wrote } = await call('answer_invitation', { invitationId: invitation, answer });

    expect(query).toHaveBeenCalledWith(DB, INVITATION);
    // An accept hands back the joined list's handle, the invitation's own.
    expect(result.content).toEqual({
      status: 'applied',
      code: null,
      message: null,
      ...listed(answer === 'accept' ? '⟦L1⟧' : null),
    });
    expect(wrote).toBe(true);
  });

  it("keeps the database's own words for a limit, with no listId", async () => {
    jest.mocked(db.acceptInvitation).mockReturnValue(failure(400, 'LM002', 'they are already on 1000 lists') as never);
    const { result } = await call('answer_invitation', { invitationId: invited(), answer: 'accept' });
    expect(result.content).toEqual({ status: 'refused', code: 'LM002', message: 'they are already on 1000 lists', ...listed(null) });
  });

  it('refuses an answer outside the three', async () => {
    const { result } = await call('answer_invitation', { invitationId: invited(), answer: 'maybe' });
    expect(result.isError).toBe(true);
    expect(db.acceptInvitation).not.toHaveBeenCalled();
  });
});

// Task 36 step 6: only a block waits, as the Notifications screen confirms only a block.
describe("answer_invitation's card", () => {
  const at = (answer: string) => {
    const resolution = resolve({ id: 'call_1', name: 'answer_invitation', input: { invitationId: invited(), answer } }, handles);
    return resolution.ok ? cardFor(resolution, handles) : resolution.content;
  };

  it('a block waits, naming the person who sent the invitation', () => {
    expect(at('block')).toEqual({ card: { kind: 'block', list: null, person: { id: ACTOR, name: 'Bob' }, role: null, items: null, texts: null, question: null, rows: null } });
  });

  it('an accept or a decline runs at once', () => {
    expect(at('accept')).toBeNull();
    expect(at('decline')).toBeNull();
  });

  it('a block of an invitation the map does not hold is refused with look_up_first', () => {
    const resolution = resolve({ id: 'call_1', name: 'answer_invitation', input: { invitationId: '⟦V9⟧', answer: 'block' } }, handles);
    expect(resolution).toEqual(
      expect.objectContaining({ ok: false, content: { status: 'refused', code: 'look_up_first', message: 'read it again with list_notifications' } })
    );
  });
});

describe('list_blocked_people and unblock_person', () => {
  it('reads a page of blocked people by handle, with a next handle from a full one', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => ({
      user_id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`,
      name: `Person ${n}`,
      blocked_at: AT,
    }));
    jest.mocked(db.blockedPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_blocked_people', { query: null, exact: false, after: null });
    const content = result.content as { people: unknown[]; next: string };

    expect(db.blockedPage).toHaveBeenCalledWith(DB, null);
    expect(content.people[0]).toEqual({ ...user('⟦P1⟧'), blockedAt: AT });
    expect(handles.entry(content.next)).toEqual({ kind: 'page', stream: 'blocked', at: AT, id: rows[PAGE - 1].user_id });
    blind(content, 'Person');
  });

  // Task 53 step 12: with two people blocked, Haiku asked the quarantined model which one the user named.
  describe('with a query', () => {
    const BOB = 'aaaaaaaa-0000-4000-8000-000000000011';
    const TESTER = 'aaaaaaaa-0000-4000-8000-000000000012';
    const CELINA = 'aaaaaaaa-0000-4000-8000-000000000013';
    const page = () =>
      ok([
        { user_id: CELINA, name: 'Celina Test', blocked_at: AT },
        { user_id: TESTER, name: 'Bob Tester', blocked_at: AT },
        { user_id: BOB, name: 'Bob Test', blocked_at: AT },
      ]);

    it('keeps the people whose name holds the trimmed query, ignoring case', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);

      const { result } = await call('list_blocked_people', { query: ' bob TEST ', exact: false, after: null });

      // The same call as with no query: the page is matched after it is read.
      expect(db.blockedPage).toHaveBeenCalledWith(DB, null);
      expect(result.content).toEqual({
        people: [
          { ...user('⟦P1⟧'), blockedAt: AT },
          { ...user('⟦P2⟧'), blockedAt: AT },
        ],
        next: null,
      });
      expect(handles.named('person', TESTER)).toEqual({ id: TESTER, name: 'Bob Tester' });
      expect(handles.named('person', BOB)).toEqual({ id: BOB, name: 'Bob Test' });
      // Only what was shown went into the map.
      expect(handles.named('person', CELINA)).toBeNull();
    });

    it('keeps only the whole name with exact', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);

      const { result } = await call('list_blocked_people', { query: 'bob test', exact: true, after: null });

      expect(result.content).toEqual({ people: [{ ...user('⟦P1⟧'), blockedAt: AT }], next: null });
      expect(handles.handleOf('person', BOB)).toBe('⟦P1⟧');
      expect(handles.named('person', TESTER)).toBeNull();
    });

    it('finds no one when no blocked person has the name', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);
      const { result } = await call('list_blocked_people', { query: 'Anna Test', exact: true, after: null });
      expect(result.content).toEqual({ people: [], next: null });
    });

    it('still pages on from the last row read when nothing on a full page matches', async () => {
      const rows = Array.from({ length: PAGE }, (_, n) => ({
        user_id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`,
        name: `Person ${n}`,
        blocked_at: AT,
      }));
      jest.mocked(db.blockedPage).mockReturnValue(ok(rows) as never);

      const { result } = await call('list_blocked_people', { query: 'Bob Test', exact: true, after: null });
      const { people, next } = result.content as { people: unknown[]; next: string };

      expect(people).toEqual([]);
      expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'blocked', at: AT, id: rows[PAGE - 1].user_id });
    });
  });

  it('unblocks by the person’s handle', async () => {
    const person = handles.handle('person', ACTOR, 'Bob');
    jest.mocked(db.unblockUser).mockReturnValue(ok(null) as never);
    const { result, wrote } = await call('unblock_person', { userId: person });
    expect(db.unblockUser).toHaveBeenCalledWith(DB, ACTOR);
    expect(result.content).toEqual({ status: 'applied', code: null, message: null });
    expect(wrote).toBe(true);
  });
});
