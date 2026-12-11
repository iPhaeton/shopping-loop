import { ITEM_COLUMNS, MEMBERSHIP_COLUMNS, PAGE } from './constants.ts';
import type { Db, Keyset, Query, Search, Stream } from './types.ts';

/**
 * Every read and write the tools make, each the same call its twin in `src/lib/listsApi/index.ts`,
 * `membersApi.ts`, `notificationsApi.ts` or `profileApi.ts` makes — same table or function, select
 * string, filters, keyset and order — through the caller's own client, so that row-level security,
 * roles, the limits and `session_still_valid()` apply unchanged. The model can do nothing the person
 * cannot do by tapping. `db/index.test.ts` records both and compares them.
 *
 * Two differences, both deliberate. Pages are `PAGE` rows, not the app's 400 items. And a read of
 * lists or items may carry a search, in the query itself (`searched`): never a match over a fetched
 * page, since PostgREST's `max_rows` cuts a response at 1,000 rows without saying so, and a list can
 * pass that.
 *
 * `Db` is structural, so this module imports nothing from supabase-js and Jest can record it.
 */

/**
 * A search as an `ilike` pattern: what the user typed, anywhere in the name, or with `exact` the whole
 * name (task 53 step 10): no `%`, so `ilike` is an equality that ignores case. Names and titles are
 * stored as the app trims them, so the search, trimmed, needs no trimming of the column. The backslash
 * is Postgres's default `LIKE` escape, so `%`, `_` and `\` match themselves. `ilike` folds case, not
 * accents — the app's own search folds both (`fold` in `src/state/arrange/index.ts`) — so the model may
 * have to retry with another spelling.
 *
 * A `*` can't be escaped: PostgREST turns it into `%`. So a search that holds one may match more rows
 * "exactly" than it should, and the tools check each row themselves (`byMatch` in `tools/search/index.ts`).
 */
export function likePattern(search: string, exact: boolean): string {
  const escaped = search.replace(/[\\%_]/g, '\\$&');
  return exact ? escaped : `%${escaped}%`;
}

/**
 * A read narrowed to one half of a search by name (task 56 step 1): the rows whose whole name is the
 * text, or the rows whose name contains it and isn't it.
 */
function searched(query: Query, column: string, search: Search | null): Query {
  if (search === null) return query;
  const whole = likePattern(search.text, true);
  if (search.part === 'exact') return query.ilike(column, whole);
  return query.ilike(column, likePattern(search.text, false)).not(column, 'ilike', whole);
}

/** `listsApi`'s `liveListPage` and `binListPage`: rooted at `list_members`, never at `lists`. */
export function listPage(db: Db, stream: Stream, after: Keyset | null, search: Search | null, limit = PAGE) {
  if (stream === 'live') {
    let query = db.from('list_members').select(MEMBERSHIP_COLUMNS).is('lists.deleted_at', null);
    query = searched(query, 'lists.name', search);
    if (after) {
      // Quoted, because a timestamp carries `:` and `+`, both reserved inside a logic tree.
      query = query
        .gte('created_at', after.at)
        .or(`created_at.gt."${after.at}",and(created_at.eq."${after.at}",list_id.gt."${after.id}")`);
    }
    return query.order('created_at').order('list_id').limit(limit);
  }

  let query = db.from('list_members').select(MEMBERSHIP_COLUMNS).not('lists.deleted_at', 'is', null);
  query = searched(query, 'lists.name', search);
  if (after) {
    query = query
      .lte('lists.deleted_at', after.at)
      .or(`deleted_at.lt."${after.at}",and(deleted_at.eq."${after.at}",id.lt."${after.id}")`, {
        referencedTable: 'lists',
      });
  }
  return query.order('lists(deleted_at)', { ascending: false }).order('list_id', { ascending: false }).limit(limit);
}

/** `listsApi`'s `liveItemPage` and `binItemPage`: the one read rooted at `items`. */
export function itemPage(
  db: Db,
  listId: string,
  stream: Stream,
  after: Keyset | null,
  search: Search | null,
  limit = PAGE
) {
  if (stream === 'live') {
    let query = db.from('items').select(ITEM_COLUMNS).eq('list_id', listId).is('deleted_at', null);
    query = searched(query, 'title', search);
    if (after) {
      query = query
        .gte('created_at', after.at)
        .or(`created_at.gt."${after.at}",and(created_at.eq."${after.at}",id.gt."${after.id}")`);
    }
    return query.order('created_at').order('id').limit(limit);
  }

  let query = db.from('items').select(ITEM_COLUMNS).eq('list_id', listId).not('deleted_at', 'is', null);
  query = searched(query, 'title', search);
  if (after) {
    query = query
      .lte('deleted_at', after.at)
      .or(`deleted_at.lt."${after.at}",and(deleted_at.eq."${after.at}",id.lt."${after.id}")`);
  }
  return query.order('deleted_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
}

/**
 * The quarantined model's re-read of lists (task 36 step 7b, design point 3): each list by its real
 * id, as the caller, rooted at `list_members` as every list read is. Its read policy shows the caller
 * only their own memberships, so each list the caller can still see comes back once, binned or not,
 * and one they can't is missing. No app call reads lists by id, so there is no twin to compare.
 */
export function listsByIds(db: Db, listIds: readonly string[]) {
  return db.from('list_members').select(MEMBERSHIP_COLUMNS).in('list_id', listIds);
}

/**
 * The quarantined model's re-read of items: each item by its real id, as the caller, rooted at
 * `items` as every item read is. Row-level security leaves out an item on a list the caller has left.
 * No app call reads items by id either.
 */
export function itemsByIds(db: Db, itemIds: readonly string[]) {
  return db.from('items').select(ITEM_COLUMNS).in('id', itemIds);
}

/**
 * The note search (task 49 step 4, D11): live items whose note holds `query`, in one list or in every
 * live list the caller is on (`listId` null), keyset paged on `(created_at, id)`, `PAGE` rows. It is
 * step 1's `find_items_by_note` and nothing else: a definer function that checks membership itself
 * and leaves out binned items, binned lists and the bin, so the tool filters nothing. Never a
 * PostgREST `ilike` on `items.note`: under row-level security it reads the whole table on every search
 * across lists (ai/kb/entries/rls-blocks-like-index-conditions.md). `query` goes as typed, never
 * through `likePattern`: the function escapes it itself. The app searches notes on the phone (D8), so
 * there is no twin to compare.
 */
export function findItemsByNote(db: Db, query: string, listId: string | null, after: Keyset | null) {
  return db.rpc('find_items_by_note', {
    p_query: query,
    p_list_id: listId,
    p_after_created_at: after?.at ?? null,
    p_after_id: after?.id ?? null,
    p_limit: PAGE,
  });
}

/** `fetchList`: one list's metadata, or no row when the caller cannot see it. */
export function listOne(db: Db, listId: string) {
  return db.from('list_members').select(MEMBERSHIP_COLUMNS).eq('list_id', listId).maybeSingle();
}

/** `fetchListCounts`: the two numbers the list limits count. */
export function listCounts(db: Db) {
  return db.rpc('my_list_counts');
}

/** `insertList`. `created_by` defaults to `auth.uid()` in the database. */
export function insertList(db: Db, id: string, name: string) {
  return db.from('lists').insert({ id, name });
}

export function addItem(db: Db, id: string, listId: string, title: string) {
  return db.rpc('add_item', { p_id: id, p_list_id: listId, p_title: title });
}

export function renameList(db: Db, listId: string, name: string) {
  return db.rpc('rename_list', { p_list_id: listId, p_name: name });
}

export function renameItem(db: Db, itemId: string, title: string) {
  return db.rpc('rename_item', { p_item_id: itemId, p_title: title });
}

/** `setItemNote` (task 49): `null` clears the note. */
export function setItemNote(db: Db, itemId: string, note: string | null) {
  return db.rpc('set_item_note', { p_item_id: itemId, p_note: note });
}

export function setListDeleted(db: Db, listId: string, deleted: boolean) {
  return db.rpc('set_list_deleted', { p_list_id: listId, p_deleted: deleted });
}

export function setItemDeleted(db: Db, itemId: string, deleted: boolean) {
  return db.rpc('set_item_deleted', { p_item_id: itemId, p_deleted: deleted });
}

export function setItemDone(db: Db, itemId: string, done: boolean) {
  return db.rpc('set_item_done', { p_item_id: itemId, p_done: done });
}

/** `fetchMembers`: the roster, for any member of the list, and nothing for anyone else. */
export function membersOf(db: Db, listId: string) {
  return db.rpc('list_members_of', { p_list_id: listId });
}

/** `fetchInvitations`: the list's open invitations, for an owner of it, and none for anyone else. */
export function invitationsOf(db: Db, listId: string) {
  return db.rpc('pending_invitations_of', { p_list_id: listId });
}

/**
 * `searchUsers`: at most 5 other named accounts whose name contains `query`, one whose whole name it is
 * first (task 56 step 1). With a list the caller owns, its members and pending invitees are left out;
 * the database ignores a list it does not own.
 */
export function searchPeople(db: Db, query: string, listId: string | null) {
  return db.rpc(
    'search_users_by_name',
    listId === null ? { p_query: query } : { p_query: query, p_list_id: listId }
  );
}

export function inviteToList(db: Db, listId: string, userId: string, role: string) {
  return db.rpc('invite_to_list', { p_list_id: listId, p_user_id: userId, p_role: role });
}

export function withdrawInvitation(db: Db, invitationId: string) {
  return db.rpc('withdraw_invitation', { p_invitation_id: invitationId });
}

export function setMemberRole(db: Db, listId: string, userId: string, role: string) {
  return db.rpc('set_member_role', { p_list_id: listId, p_user_id: userId, p_role: role });
}

export function removeMember(db: Db, listId: string, userId: string) {
  return db.rpc('remove_member', { p_list_id: listId, p_user_id: userId });
}

export function leaveList(db: Db, listId: string) {
  return db.rpc('leave_list', { p_list_id: listId });
}

/** `fetchNotifications`: a page, newest first, keyset on `(created_at, id)`. Marks nothing read. */
export function notificationPage(db: Db, before: Keyset | null, limit = PAGE) {
  return db.rpc(
    'my_notifications',
    before ? { p_before_at: before.at, p_before_id: before.id, p_limit: limit } : { p_limit: limit }
  );
}

/** Answers with the list's id. */
export function acceptInvitation(db: Db, invitationId: string) {
  return db.rpc('accept_invitation', { p_invitation_id: invitationId });
}

export function declineInvitation(db: Db, invitationId: string) {
  return db.rpc('decline_invitation', { p_invitation_id: invitationId });
}

export function blockInviter(db: Db, invitationId: string) {
  return db.rpc('block_inviter', { p_invitation_id: invitationId });
}

/** `fetchBlockedUsers`: a page, newest block first, keyset on `(blocked_at, user_id)`. */
export function blockedPage(db: Db, before: Keyset | null, limit = PAGE) {
  return db.rpc(
    'my_blocked_users',
    before ? { p_before_at: before.at, p_before_id: before.id, p_limit: limit } : { p_limit: limit }
  );
}

export function unblockUser(db: Db, userId: string) {
  return db.rpc('unblock_user', { p_user_id: userId });
}

/** `fetchProfile`: the caller's own name, through the "read own row" policy on `users`. */
export function profileOf(db: Db, userId: string) {
  return db.from('users').select('name').eq('id', userId).maybeSingle();
}
