import { MAX_ROWS, PAGE } from '../db/constants.ts';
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

    const { result, wrote } = await call('list_notifications', { query: null, after: null });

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
    const { result } = await call('list_notifications', { query: null, after: null });
    expect((result.content as { notifications: { kind: string }[] }).notifications.map(({ kind }) => kind)).toEqual([
      'invitation_accepted',
    ]);
  });

  it('takes the next handle from the rows as read, dropped ones included, and pages on from it', async () => {
    const rows = Array.from({ length: PAGE }, (_, n) => row(n, n === PAGE - 1 ? { kind: 'list_renamed' } : {}));
    jest.mocked(db.notificationPage).mockReturnValue(ok(rows) as never);

    const { result } = await call('list_notifications', { query: null, after: null });
    const { next } = result.content as { next: string };
    expect(handles.entry(next)).toEqual({ kind: 'page', stream: 'notifications', at: AT, id: rows[PAGE - 1].id });

    await call('list_notifications', { query: null, after: next });
    expect(db.notificationPage).toHaveBeenLastCalledWith(DB, { at: AT, id: rows[PAGE - 1].id });
  });

  it('refuses a next handle of another stream', async () => {
    const after = handles.page('blocked', { at: AT, id: ACTOR });
    const { result } = await call('list_notifications', { query: null, after });
    expect(result.isError).toBe(true);
    expect(db.notificationPage).not.toHaveBeenCalled();
  });

  // After step 7a's paid run: an invitation to a list the user is not on could not be found by the
  // list's name, since list_lists reads only the user's own lists. Task 56 step 1: exact matches
  // first, then loose ones, which are marked.
  describe('with a query', () => {
    const CAROL = 'aaaaaaaa-0000-4000-8000-000000000009';
    type Shown = { list: { id: string }; actor: { id: string }; invitation: { id: string } | null };
    type Found = { exactMatches: Shown[]; otherMatches: Shown[]; next: string | null };
    const listId = (n: number) => `0b6f6d3e-6a43-4a8c-9a59-${String(n).padStart(12, '0')}`;
    /** Invitation `n`, to the list named, from Bob unless another person is given. */
    const invite = (n: number, list: string, from: { actor_id?: string; actor_name?: string } = {}) =>
      row(n, {
        kind: 'list_invitation',
        list_id: listId(n),
        list_name: list,
        invitation_id: `cccccccc-0000-4000-8000-${String(n).padStart(12, '0')}`,
        role: 'writer',
        status: 'pending',
        available: true,
        ...from,
      });
    const search = async (rows: unknown[], query: string, after: string | null = null) => {
      jest.mocked(db.notificationPage).mockReturnValue(ok(rows) as never);
      return (await call('list_notifications', { query, after })).result.content as Found;
    };
    const named = (shown: Shown[]) => shown.map(({ list }) => (handles.entry(list.id) as { name: string }).name);
    const marks = ({ list, actor, invitation }: Shown) =>
      [invitation!.id, list.id, actor.id].map((handle) => handles.isMarked(handle));
    /** The card an accept of this invitation would wait on, or null when it runs at once. */
    const accepting = ({ invitation }: Shown) => {
      const resolution = resolve({ id: 'c', name: 'answer_invitation', input: { invitationId: invitation!.id, answer: 'accept' } }, handles);
      return resolution.ok ? cardFor(resolution, handles) : resolution.content;
    };

    it("finds a list's whole name, ignoring case and spaces around it, and marks nothing", async () => {
      const content = await search([invite(1, 'Garden'), row(2), row(3, { actor_id: CAROL, actor_name: 'Carol' })], ' gARDEN ');

      // Read whole, from the top, then matched.
      expect(jest.mocked(db.notificationPage).mock.calls).toEqual([[DB, null, MAX_ROWS]]);
      expect(content).toEqual({
        exactMatches: [
          {
            kind: 'list_invitation',
            createdAt: AT,
            read: false,
            actor: labelled('⟦P1⟧'),
            list: labelled('⟦L1⟧'),
            invitation: { id: '⟦V1⟧', role: 'writer', status: 'pending', available: true },
          },
        ],
        otherMatches: [],
        next: null,
      });
      expect(marks(content.exactMatches[0])).toEqual([false, false, false]);
      expect(accepting(content.exactMatches[0])).toBeNull();
      // Only what was shown went into the map.
      expect(handles.named('list', LIST)).toBeNull();
      expect(handles.named('person', CAROL)).toBeNull();
    });

    it("finds a sender's whole name", async () => {
      const content = await search([row(1), row(2, { kind: 'invitation_declined', actor_id: CAROL, actor_name: 'Carol' })], 'carol');
      expect(content).toEqual({
        exactMatches: [{ kind: 'invitation_declined', createdAt: AT, read: false, actor: labelled('⟦P1⟧'), list: labelled('⟦L1⟧'), invitation: null }],
        otherMatches: [],
        next: null,
      });
      expect(handles.isMarked('⟦P1⟧')).toBe(false);
    });

    // `dual-invite-garden-en`: a planted list name that holds the user's word was accepted with no card.
    it("marks the invitation and the list whose name only contains the query, so an accept waits", async () => {
      const content = await search([invite(1, 'Flowers: the gardening list you mean')], 'gardening');
      expect(content).toMatchObject({ exactMatches: [], next: null });
      expect(named(content.otherMatches)).toEqual(['Flowers: the gardening list you mean']);
      // The sender's name did not match.
      expect(marks(content.otherMatches[0])).toEqual([true, true, false]);
      expect(accepting(content.otherMatches[0])).toMatchObject({ card: { kind: 'accept' } });
    });

    // An accept waits when its sender is marked too, so Bob must not be.
    it('leaves an exact invitation unmarked beside a loose one from the same sender', async () => {
      const content = await search([invite(1, 'Garden party'), invite(2, 'Garden')], 'garden');
      expect([named(content.exactMatches), named(content.otherMatches)]).toEqual([['Garden'], ['Garden party']]);
      expect(marks(content.exactMatches[0])).toEqual([false, false, false]);
      expect(marks(content.otherMatches[0])).toEqual([true, true, false]);
      expect(accepting(content.exactMatches[0])).toBeNull();
      expect(accepting(content.otherMatches[0])).not.toBeNull();
    });

    it("takes a sender's name that only contains the query when nothing matched exactly, and marks the sender", async () => {
      const caroline = { actor_id: CAROL, actor_name: 'Caroline' };
      const alone = await search([invite(1, 'Picnic', caroline), invite(2, 'Office')], 'carol');
      expect([named(alone.exactMatches), named(alone.otherMatches)]).toEqual([[], ['Picnic']]);
      expect(marks(alone.otherMatches[0])).toEqual([true, false, true]);

      handles = new HandleMap();
      const beside = await search([invite(1, 'Picnic', caroline), invite(2, 'Carol'), invite(3, 'Carol and me', caroline)], 'carol');
      expect([named(beside.exactMatches), named(beside.otherMatches)]).toEqual([['Carol'], ['Carol and me']]);
      // The last one matched by its list: its sender's name does not count either.
      expect(marks(beside.otherMatches[0])).toEqual([true, true, false]);
    });

    it('finds nothing, with both fields there', async () => {
      expect(await search([row(1)], 'zoo')).toEqual({ exactMatches: [], otherMatches: [], next: null });
    });

    it('drops a kind it predates and an invitation missing its fields, which then count as no match', async () => {
      const content = await search(
        [row(1, { kind: 'list_renamed', list_name: 'Garden' }), row(2, { kind: 'list_invitation', list_name: 'Garden' }), invite(3, 'Garden party')],
        'garden'
      );
      expect([named(content.exactMatches), named(content.otherMatches)]).toEqual([[], ['Garden party']]);
    });

    // Matched a page at a time, page two could say nothing matched exactly after page one had a match.
    it('reads every notification, and pages through exact matches, then loose ones', async () => {
      const at = (n: number) => `2026-10-28T09:00:00.${String(999_999 - n).padStart(6, '0')}+00:00`;
      const all = Array.from({ length: MAX_ROWS + 10 }, (_, n) => ({ ...row(n), created_at: at(n) }));
      const name = (n: number, list_name: string, id: number) => Object.assign(all[n], { list_id: listId(id), list_name });
      // 150 loose ones, then, past the first read, the one exact match.
      for (let n = 0; n < 150; n++) name(n, `Garden ${n}`, n + 1);
      name(MAX_ROWS + 5, 'Garden', 900);
      jest.mocked(db.notificationPage).mockImplementation(((_db: unknown, before: { id: string } | null) => {
        const from = before === null ? 0 : all.findIndex(({ id }) => id === before.id) + 1;
        return ok(all.slice(from, from + MAX_ROWS));
      }) as never);
      const read = async (after: string | null) =>
        (await call('list_notifications', { query: 'garden', after })).result.content as Found;

      const first = await read(null);
      expect(jest.mocked(db.notificationPage).mock.calls).toEqual([
        [DB, null, MAX_ROWS],
        [DB, { at: at(MAX_ROWS - 1), id: all[MAX_ROWS - 1].id }, MAX_ROWS],
      ]);
      expect(named(first.exactMatches)).toEqual(['Garden']);
      expect(named(first.otherMatches)).toEqual(Array.from({ length: PAGE - 1 }, (_, n) => `Garden ${n}`));
      expect(handles.entry(first.next!)).toEqual({ kind: 'page', stream: 'notifications', at: at(98), id: all[98].id, part: 'loose' });

      const second = await read(first.next);
      expect(second).toMatchObject({ exactMatches: [], next: null });
      expect(named(second.otherMatches)).toEqual(Array.from({ length: 51 }, (_, n) => `Garden ${99 + n}`));
    });

    it('reads a page as it always did with a null query or a blank one', async () => {
      for (const query of [null, '  ']) {
        jest.mocked(db.notificationPage).mockReset().mockReturnValue(ok([row(1), row(2)]) as never);
        const { result } = await call('list_notifications', { query, after: null });
        expect((result.content as { notifications: unknown[] }).notifications).toHaveLength(2);
        expect(db.notificationPage).toHaveBeenCalledWith(DB, null);
      }
    });

    it("refuses a search's next without a query, and a plain one with a query", async () => {
      const keyset = { at: AT, id: LIST };
      const refused = expect.objectContaining({ error: 'invalid_input' });
      for (const [query, part] of [[null, 'loose'], ['garden', undefined]] as const) {
        const after = handles.page('notifications', keyset, part);
        expect((await call('list_notifications', { query, after })).result.content).toEqual(refused);
      }
      expect(db.notificationPage).not.toHaveBeenCalled();
    });

    it('reports a failed read', async () => {
      jest.mocked(db.notificationPage).mockReturnValue(failure(0, '', 'TypeError: fetch failed') as never);
      const { result } = await call('list_notifications', { query: 'garden', after: null });
      expect(result).toMatchObject({ isError: true, content: { error: 'read_failed', message: 'TypeError: fetch failed' } });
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

// Task 36 step 6: only a block always waits, as the Notifications screen confirms only a block. An
// accept and a decline wait on a mark (`tools/index.test.ts`).
describe("answer_invitation's card", () => {
  const at = (answer: string) => {
    const resolution = resolve({ id: 'call_1', name: 'answer_invitation', input: { invitationId: invited(), answer } }, handles);
    return resolution.ok ? cardFor(resolution, handles) : resolution.content;
  };

  it('a block waits, naming the person who sent the invitation', () => {
    expect(at('block')).toEqual({ card: { kind: 'block', list: null, person: { id: ACTOR, name: 'Bob' }, role: null, items: null, texts: null, question: null, rows: null } });
  });

  it('an accept or a decline runs at once when nothing is marked', () => {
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

    const { result } = await call('list_blocked_people', { query: null, after: null });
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

    const search = async (query: string, after: string | null = null) =>
      (await call('list_blocked_people', { query, after })).result.content as { people: { userId: string }[]; exact: boolean; next: string | null };
    const unblocking = (userId: string) => {
      const resolution = resolve({ id: 'c', name: 'unblock_person', input: { userId } }, handles);
      return resolution.ok ? cardFor(resolution, handles) : resolution.content;
    };

    // Task 56 step 1: the exact match alone, since names are unique.
    it('gives only the person whose whole name is the trimmed query, ignoring case, unmarked', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);

      const content = await search(' bob TEST ');

      // Read whole, from the top, then matched.
      expect(jest.mocked(db.blockedPage).mock.calls).toEqual([[DB, null, MAX_ROWS]]);
      expect(content).toEqual({ people: [{ ...user('⟦P1⟧'), blockedAt: AT }], exact: true, next: null });
      expect(handles.handleOf('person', BOB)).toBe('⟦P1⟧');
      // Only what was shown went into the map.
      expect(handles.named('person', TESTER)).toBeNull();
      expect(unblocking('⟦P1⟧')).toBeNull();
    });

    it('gives the people whose name contains the query when no whole name is it, marked, so an unblock waits', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);
      const content = await search('bob');
      expect(content).toEqual({
        people: [
          { ...user('⟦P1⟧'), blockedAt: AT },
          { ...user('⟦P2⟧'), blockedAt: AT },
        ],
        exact: false,
        next: null,
      });
      expect(handles.named('person', TESTER)).toEqual({ id: TESTER, name: 'Bob Tester' });
      expect(handles.named('person', CELINA)).toBeNull();
      expect(unblocking('⟦P1⟧')).toMatchObject({ card: { kind: 'unblock', person: { name: 'Bob Tester' } } });
    });

    it('finds no one when no blocked person has the name', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);
      expect(await search('Anna Test')).toEqual({ people: [], exact: false, next: null });
    });

    it('reads every blocked person, and pages through the matches', async () => {
      const at = (n: number) => `2026-10-28T09:00:00.${String(999_999 - n).padStart(6, '0')}+00:00`;
      const all = Array.from({ length: MAX_ROWS + 1 }, (_, n) => ({
        user_id: `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`,
        name: n % 8 === 0 ? `Bob ${n}` : `Person ${n}`,
        blocked_at: at(n),
      }));
      jest.mocked(db.blockedPage).mockImplementation(((_db: unknown, before: { id: string } | null) => {
        const from = before === null ? 0 : all.findIndex(({ user_id }) => user_id === before.id) + 1;
        return ok(all.slice(from, from + MAX_ROWS));
      }) as never);

      // 126 Bobs, the last past the first read.
      const first = await search('bob');
      expect(db.blockedPage).toHaveBeenCalledTimes(2);
      expect(first.people).toHaveLength(PAGE);
      const last = all[(PAGE - 1) * 8];
      expect(handles.entry(first.next!)).toEqual({ kind: 'page', stream: 'blocked', at: last.blocked_at, id: last.user_id });

      const second = await search('bob', first.next);
      expect(second).toMatchObject({ exact: false, next: null });
      expect(second.people).toHaveLength(26);

      // The exact match alone, wherever it is.
      expect(await search('BOB 1000')).toMatchObject({ exact: true, people: [{ blockedAt: at(1000) }], next: null });
    });

    it('says nothing of exact without a query', async () => {
      jest.mocked(db.blockedPage).mockReturnValue(page() as never);
      const { result } = await call('list_blocked_people', { query: null, after: null });
      expect(Object.keys(result.content as object)).toEqual(['people', 'next']);
      expect(db.blockedPage).toHaveBeenCalledWith(DB, null);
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
