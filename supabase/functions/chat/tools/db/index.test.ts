import {
  addItem as appAddItem,
  fetchItems,
  fetchList,
  fetchListCounts,
  fetchLists,
  insertList as appInsertList,
  renameItem as appRenameItem,
  renameList as appRenameList,
  setItemDeleted as appSetItemDeleted,
  setItemDone as appSetItemDone,
  setItemNote as appSetItemNote,
  setListDeleted as appSetListDeleted,
} from '../../../../../src/lib/listsApi';
import {
  fetchInvitations,
  fetchMembers,
  inviteToList as appInviteToList,
  leaveList as appLeaveList,
  removeMember as appRemoveMember,
  searchUsers,
  setMemberRole as appSetMemberRole,
  withdrawInvitation as appWithdrawInvitation,
} from '../../../../../src/lib/membersApi';
import {
  acceptInvitation as appAcceptInvitation,
  blockInviter as appBlockInviter,
  declineInvitation as appDeclineInvitation,
  fetchBlockedUsers,
  fetchNotifications,
  unblockUser as appUnblockUser,
} from '../../../../../src/lib/notificationsApi';
import { fetchProfile } from '../../../../../src/lib/profileApi';
import { supabase } from '../../../../../src/lib/supabase';
import { PAGE } from './constants.ts';
import * as db from './index.ts';
import type { Db, Search } from './types.ts';

/**
 * Each tool makes the call its twin in `src/lib/listsApi/index.ts`, `membersApi.ts`, `notificationsApi.ts`
 * or `profileApi.ts` makes (the spec's "same rooting and keyset"). Rather than restate those calls
 * here, both sides are recorded through the same stub — `listsApi.test.ts`'s `respondWith`, extended
 * to `insert` and `ilike` — and compared, so a change to either one that the other misses fails here.
 */
jest.mock('../../../../../src/lib/supabase', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

type Call = [method: string, args: unknown[]];

/** A postgrest builder that records every call and answers each await with an empty page. */
function recorder() {
  const calls: Call[] = [];
  const result = { data: [], error: null, status: 200 };
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
  };
  for (const method of ['select', 'eq', 'in', 'is', 'not', 'or', 'gte', 'lte', 'ilike', 'order', 'limit', 'maybeSingle', 'insert']) {
    builder[method] = (...args: unknown[]) => {
      calls.push([method, args]);
      return builder;
    };
  }
  const from = (table: string) => {
    calls.push(['from', [table]]);
    return builder;
  };
  const rpc = async (...args: unknown[]) => {
    calls.push(['rpc', args]);
    return result;
  };
  return { calls, from, rpc, db: { from, rpc } as unknown as Db };
}

/** What `run` makes `listsApi` call through the mocked client. */
async function appCalls(run: () => Promise<unknown>): Promise<Call[]> {
  const { calls, from, rpc } = recorder();
  jest.mocked(supabase.from).mockImplementation(from as unknown as typeof supabase.from);
  jest.mocked(supabase.rpc).mockImplementation(rpc as unknown as typeof supabase.rpc);
  // Only the calls matter: `fetchList` cannot map the stub's empty page into a list, and throws after.
  await run().catch(() => {});
  return calls;
}

/** What `run` makes the chat's query function call. */
async function chatCalls(run: (database: Db) => PromiseLike<unknown>): Promise<Call[]> {
  const { calls, db: database } = recorder();
  await run(database);
  return calls;
}

const LIST = '0b6f6d3e-6a43-4a8c-9a59-1f1f6f1f6f1f';
const ITEM = '7c1d2e3f-4a5b-4c6d-8e7f-901234567890';
const AT = '2026-09-01T11:00:00.123456+00:00';

describe('the reads make the calls of their listsApi twins', () => {
  it.each([
    ['live lists, page 1', () => fetchLists('live', null, PAGE), (d: Db) => db.listPage(d, 'live', null, null)],
    [
      'live lists, a later page',
      () => fetchLists('live', { createdAt: AT, id: LIST }, PAGE),
      (d: Db) => db.listPage(d, 'live', { at: AT, id: LIST }, null),
    ],
    ['the lists bin, page 1', () => fetchLists('bin', null, PAGE), (d: Db) => db.listPage(d, 'bin', null, null)],
    [
      'the lists bin, a later page',
      () => fetchLists('bin', { deletedAt: AT, id: LIST }, PAGE),
      (d: Db) => db.listPage(d, 'bin', { at: AT, id: LIST }, null),
    ],
    ['live items, page 1', () => fetchItems(LIST, 'live', null, PAGE), (d: Db) => db.itemPage(d, LIST, 'live', null, null)],
    [
      'live items, a later page',
      () => fetchItems(LIST, 'live', { createdAt: AT, id: ITEM }, PAGE),
      (d: Db) => db.itemPage(d, LIST, 'live', { at: AT, id: ITEM }, null),
    ],
    [
      'the items bin, a later page',
      () => fetchItems(LIST, 'bin', { deletedAt: AT, id: ITEM }, PAGE),
      (d: Db) => db.itemPage(d, LIST, 'bin', { at: AT, id: ITEM }, null),
    ],
    ['one list', () => fetchList(LIST), (d: Db) => db.listOne(d, LIST)],
    ['the list counts', () => fetchListCounts(), (d: Db) => db.listCounts(d)],
  ])('%s', async (_, app, chat) => {
    const expected = await appCalls(app);
    expect(expected.length).toBeGreaterThan(0);
    expect(await chatCalls(chat)).toEqual(expected);
  });

  it.each([
    ['live lists', (d: Db, s: Search) => db.listPage(d, 'live', { at: AT, id: LIST }, s), () => fetchLists('live', { createdAt: AT, id: LIST }, PAGE), 'lists.name'],
    ['the lists bin', (d: Db, s: Search) => db.listPage(d, 'bin', null, s), () => fetchLists('bin', null, PAGE), 'lists.name'],
    ['live items', (d: Db, s: Search) => db.itemPage(d, LIST, 'live', null, s), () => fetchItems(LIST, 'live', null, PAGE), 'title'],
    ['the items bin', (d: Db, s: Search) => db.itemPage(d, LIST, 'bin', { at: AT, id: ITEM }, s), () => fetchItems(LIST, 'bin', { deletedAt: AT, id: ITEM }, PAGE), 'title'],
  ])('a search of %s adds only its own filters, after the stream filter', async (_, chat, app, column) => {
    const twin = await appCalls(app);
    const at = twin.findIndex(([method, [named]]) => ['is', 'not'].includes(method) && String(named).endsWith('deleted_at'));
    const adding = (...filters: Call[]) => [...twin.slice(0, at + 1), ...filters, ...twin.slice(at + 1)];

    // Exact: the whole name, ignoring case. Loose: anywhere in the name, the exact ones left out.
    expect(await chatCalls((d) => chat(d, { text: '50%', part: 'exact' }))).toEqual(adding(['ilike', [column, '50\\%']]));
    expect(await chatCalls((d) => chat(d, { text: '50%', part: 'loose' }))).toEqual(
      adding(['ilike', [column, '%50\\%%']], ['not', [column, 'ilike', '50\\%']])
    );
  });

  // Task 56 step 1: a search's loose rows fill the room its exact ones left, and a search of the
  // notifications or the blocked people reads 1,000 at a time.
  it.each([
    ['lists', (d: Db) => db.listPage(d, 'live', null, null, 7), ['limit', [7]]],
    ['binned lists', (d: Db) => db.listPage(d, 'bin', null, null, 7), ['limit', [7]]],
    ['items', (d: Db) => db.itemPage(d, LIST, 'live', null, null, 7), ['limit', [7]]],
    ['binned items', (d: Db) => db.itemPage(d, LIST, 'bin', null, null, 7), ['limit', [7]]],
    ['notifications', (d: Db) => db.notificationPage(d, null, 7), ['rpc', ['my_notifications', { p_limit: 7 }]]],
    ['blocked people', (d: Db) => db.blockedPage(d, null, 7), ['rpc', ['my_blocked_users', { p_limit: 7 }]]],
  ])('reads as many %s as it is asked for', async (_, chat, last) => {
    const calls = await chatCalls(chat as (d: Db) => PromiseLike<unknown>);
    expect(calls[calls.length - 1]).toEqual(last);
  });
});

describe('the writes make the calls of their listsApi twins', () => {
  it.each([
    ['create a list', () => appInsertList(LIST, 'Groceries'), (d: Db) => db.insertList(d, LIST, 'Groceries')],
    ['add an item', () => appAddItem(ITEM, LIST, 'Milk'), (d: Db) => db.addItem(d, ITEM, LIST, 'Milk')],
    ['rename a list', () => appRenameList(LIST, 'Food'), (d: Db) => db.renameList(d, LIST, 'Food')],
    ['rename an item', () => appRenameItem(ITEM, 'Oat milk'), (d: Db) => db.renameItem(d, ITEM, 'Oat milk')],
    ['bin a list', () => appSetListDeleted(LIST, true), (d: Db) => db.setListDeleted(d, LIST, true)],
    ['restore an item', () => appSetItemDeleted(ITEM, false), (d: Db) => db.setItemDeleted(d, ITEM, false)],
    ['tick an item off', () => appSetItemDone(ITEM, true), (d: Db) => db.setItemDone(d, ITEM, true)],
    ['set a note', () => appSetItemNote(ITEM, 'From the deli'), (d: Db) => db.setItemNote(d, ITEM, 'From the deli')],
    ['clear a note', () => appSetItemNote(ITEM, null), (d: Db) => db.setItemNote(d, ITEM, null)],
  ])('%s', async (_, app, chat) => {
    const expected = await appCalls(app);
    expect(expected.length).toBeGreaterThan(0);
    expect(await chatCalls(chat)).toEqual(expected);
  });
});

const PERSON = 'aaaaaaaa-0000-4000-8000-000000000002';
const INVITATION = 'cccccccc-0000-4000-8000-000000000001';

describe('the people, notification and account calls make the calls of their twins', () => {
  it.each([
    ['the roster', () => fetchMembers(LIST), (d: Db) => db.membersOf(d, LIST)],
    ['the open invitations', () => fetchInvitations(LIST), (d: Db) => db.invitationsOf(d, LIST)],
    ['a name search', () => searchUsers('bob'), (d: Db) => db.searchPeople(d, 'bob', null)],
    ['a name search for a list', () => searchUsers('bob', LIST), (d: Db) => db.searchPeople(d, 'bob', LIST)],
    ['an invitation', () => appInviteToList(LIST, PERSON, 'reader'), (d: Db) => db.inviteToList(d, LIST, PERSON, 'reader')],
    ['a role change', () => appSetMemberRole(LIST, PERSON, 'owner'), (d: Db) => db.setMemberRole(d, LIST, PERSON, 'owner')],
    ['a removal', () => appRemoveMember(LIST, PERSON), (d: Db) => db.removeMember(d, LIST, PERSON)],
    ['leaving', () => appLeaveList(LIST), (d: Db) => db.leaveList(d, LIST)],
    ['a withdrawal', () => appWithdrawInvitation(INVITATION), (d: Db) => db.withdrawInvitation(d, INVITATION)],
    ['notifications, page 1', () => fetchNotifications({ limit: PAGE }), (d: Db) => db.notificationPage(d, null)],
    [
      'notifications, a later page',
      () => fetchNotifications({ before: { createdAt: AT, id: ITEM }, limit: PAGE }),
      (d: Db) => db.notificationPage(d, { at: AT, id: ITEM }),
    ],
    ['an accept', () => appAcceptInvitation(INVITATION), (d: Db) => db.acceptInvitation(d, INVITATION)],
    ['a decline', () => appDeclineInvitation(INVITATION), (d: Db) => db.declineInvitation(d, INVITATION)],
    ['a block', () => appBlockInviter(INVITATION), (d: Db) => db.blockInviter(d, INVITATION)],
    ['blocked people, page 1', () => fetchBlockedUsers({ limit: PAGE }), (d: Db) => db.blockedPage(d, null)],
    [
      'blocked people, a later page',
      () => fetchBlockedUsers({ before: { blockedAt: AT, userId: PERSON }, limit: PAGE }),
      (d: Db) => db.blockedPage(d, { at: AT, id: PERSON }),
    ],
    ['an unblock', () => appUnblockUser(PERSON), (d: Db) => db.unblockUser(d, PERSON)],
    ['the own name', () => fetchProfile(PERSON), (d: Db) => db.profileOf(d, PERSON)],
  ])('%s', async (_, app, chat) => {
    const expected = await appCalls(app);
    expect(expected.length).toBeGreaterThan(0);
    expect(await chatCalls(chat)).toEqual(expected);
  });
});

// Task 36 step 7b: the quarantined model's re-reads, by real id, as the caller. No app call reads rows
// by id, so there is no twin: the rooting itself is what is checked.
describe('the quarantined model’s re-reads have no twin, and keep the rooting', () => {
  it('reads lists by id rooted at list_members, with the columns every list read takes', async () => {
    expect(await chatCalls((d) => db.listsByIds(d, [LIST]))).toEqual([
      ['from', ['list_members']],
      ['select', ['role, created_at, lists!inner ( id, name, deleted_at )']],
      ['in', ['list_id', [LIST]]],
    ]);
  });

  it('reads items by id rooted at items', async () => {
    expect(await chatCalls((d) => db.itemsByIds(d, [ITEM]))).toEqual([
      ['from', ['items']],
      ['select', ['id, title, done_at, deleted_at, created_at, note']],
      ['in', ['id', [ITEM]]],
    ]);
  });
});

// Task 49 step 4: the note search is step 1's function and nothing else. The app searches notes on the
// phone (D8), so there is no twin.
describe('the note search has no twin, and is the database function alone', () => {
  it('sends the query as typed, the list, no cursor and a page, in one rpc', async () => {
    expect(await chatCalls((d) => db.findItemsByNote(d, '50%_off\\', LIST, null))).toEqual([
      [
        'rpc',
        [
          'find_items_by_note',
          { p_query: '50%_off\\', p_list_id: LIST, p_after_created_at: null, p_after_id: null, p_limit: PAGE },
        ],
      ],
    ]);
  });

  it('searches every list with a null list, and pages with the cursor as its two halves', async () => {
    expect(await chatCalls((d) => db.findItemsByNote(d, 'deli', null, { at: AT, id: ITEM }))).toEqual([
      ['rpc', ['find_items_by_note', { p_query: 'deli', p_list_id: null, p_after_created_at: AT, p_after_id: ITEM, p_limit: PAGE }]],
    ]);
  });
});

describe('likePattern', () => {
  it('matches the text anywhere', () => {
    expect(db.likePattern('milk', false)).toBe('%milk%');
  });

  // Task 53 step 10: `ilike` with no wildcard is an equality that ignores case.
  it('with exact, matches the whole name: no wildcard around it', () => {
    expect(db.likePattern('milk', true)).toBe('milk');
  });

  it('escapes the LIKE wildcards and the escape character, so they match themselves', () => {
    expect(db.likePattern('50%_off', false)).toBe('%50\\%\\_off%');
    expect(db.likePattern('a\\b', false)).toBe('%a\\\\b%');
    expect(db.likePattern('50%_off', true)).toBe('50\\%\\_off');
  });

  it('leaves a comma and a parenthesis alone: a plain filter value is not a logic tree', () => {
    expect(db.likePattern('a,b)', false)).toBe('%a,b)%');
  });
});
