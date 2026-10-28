/**
 * Every read and write the tools make, each the same call its twin in `src/lib/listsApi.ts`,
 * `membersApi.ts`, `notificationsApi.ts` or `profileApi.ts` makes — same table or function, select
 * string, filters, keyset and order — through the caller's own client, so that row-level security,
 * roles, the limits and `session_still_valid()` apply unchanged. The model can do nothing the person
 * cannot do by tapping. `db.test.ts` records both and compares them.
 *
 * Two differences, both deliberate. Pages are `PAGE` rows, not the app's 400 items. And a read may
 * carry a search, an `ilike` in the query itself: never a match over a fetched page, since
 * PostgREST's `max_rows` cuts a response at 1,000 rows without saying so, and a list can pass that.
 *
 * `Db` is structural, so this module imports nothing from supabase-js and Jest can record it.
 */
export type DbFailure = { message: string; code?: string | null };
export type DbResult = { data: unknown; error: DbFailure | null; status: number };

export interface Query extends PromiseLike<DbResult> {
  select(columns: string): Query;
  eq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
  not(column: string, operator: string, value: unknown): Query;
  or(filters: string, options?: { referencedTable?: string }): Query;
  gte(column: string, value: string): Query;
  lte(column: string, value: string): Query;
  ilike(column: string, pattern: string): Query;
  order(column: string, options?: { ascending?: boolean }): Query;
  limit(count: number): Query;
  maybeSingle(): Query;
}

export type Db = {
  from(table: string): { select(columns: string): Query; insert(values: object): PromiseLike<DbResult> };
  rpc(fn: string, args?: object): PromiseLike<DbResult>;
};

export type Stream = 'live' | 'bin';

/** Every keyset a page tool hands out: the two list and item streams, notifications, blocked people. */
export type CursorStream = Stream | 'notifications' | 'blocked';

/** Where the next page starts: the sort key of the last row read, and its id as the tie-break. */
export type Keyset = { at: string; id: string };

/** Rows per page, of lists and of items alike: plenty to answer from, small enough to read whole. */
export const PAGE = 100;

/** `listsApi`'s `MEMBERSHIP_COLUMNS` and `ITEM_COLUMNS`, verbatim. */
export const MEMBERSHIP_COLUMNS = 'role, created_at, lists!inner ( id, name, deleted_at )';
export const ITEM_COLUMNS = 'id, title, done_at, deleted_at, created_at';

export type ListRow = { id: string; name: string; deleted_at: string | null };
export type MembershipRow = { role: string; created_at: string; lists: ListRow };
export type ItemRow = {
  id: string;
  title: string;
  done_at: string | null;
  deleted_at: string | null;
  created_at: string;
};

/**
 * A search as an `ilike` pattern: what the user typed, anywhere in the name. The backslash is
 * Postgres's default `LIKE` escape, so `%`, `_` and `\` match themselves. `ilike` folds case, not
 * accents — the app's own search folds both (`fold` in `src/state/arrange.ts`) — so the model may
 * have to retry with another spelling.
 */
export function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, '\\$&')}%`;
}

/** `listsApi`'s `liveListPage` and `binListPage`: rooted at `list_members`, never at `lists`. */
export function listPage(db: Db, stream: Stream, after: Keyset | null, pattern: string | null) {
  if (stream === 'live') {
    let query = db.from('list_members').select(MEMBERSHIP_COLUMNS).is('lists.deleted_at', null);
    if (pattern !== null) query = query.ilike('lists.name', pattern);
    if (after) {
      // Quoted, because a timestamp carries `:` and `+`, both reserved inside a logic tree.
      query = query
        .gte('created_at', after.at)
        .or(`created_at.gt."${after.at}",and(created_at.eq."${after.at}",list_id.gt."${after.id}")`);
    }
    return query.order('created_at').order('list_id').limit(PAGE);
  }

  let query = db.from('list_members').select(MEMBERSHIP_COLUMNS).not('lists.deleted_at', 'is', null);
  if (pattern !== null) query = query.ilike('lists.name', pattern);
  if (after) {
    query = query
      .lte('lists.deleted_at', after.at)
      .or(`deleted_at.lt."${after.at}",and(deleted_at.eq."${after.at}",id.lt."${after.id}")`, {
        referencedTable: 'lists',
      });
  }
  return query.order('lists(deleted_at)', { ascending: false }).order('list_id', { ascending: false }).limit(PAGE);
}

/** `listsApi`'s `liveItemPage` and `binItemPage`: the one read rooted at `items`. */
export function itemPage(db: Db, listId: string, stream: Stream, after: Keyset | null, pattern: string | null) {
  if (stream === 'live') {
    let query = db.from('items').select(ITEM_COLUMNS).eq('list_id', listId).is('deleted_at', null);
    if (pattern !== null) query = query.ilike('title', pattern);
    if (after) {
      query = query
        .gte('created_at', after.at)
        .or(`created_at.gt."${after.at}",and(created_at.eq."${after.at}",id.gt."${after.id}")`);
    }
    return query.order('created_at').order('id').limit(PAGE);
  }

  let query = db.from('items').select(ITEM_COLUMNS).eq('list_id', listId).not('deleted_at', 'is', null);
  if (pattern !== null) query = query.ilike('title', pattern);
  if (after) {
    query = query
      .lte('deleted_at', after.at)
      .or(`deleted_at.lt."${after.at}",and(deleted_at.eq."${after.at}",id.lt."${after.id}")`);
  }
  return query.order('deleted_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE);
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
 * `searchUsers`: at most 5 other named accounts whose name contains `query`. With a list the caller
 * owns, its members and pending invitees are left out; the database ignores a list it does not own.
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
export function notificationPage(db: Db, before: Keyset | null) {
  return db.rpc(
    'my_notifications',
    before ? { p_before_at: before.at, p_before_id: before.id, p_limit: PAGE } : { p_limit: PAGE }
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
export function blockedPage(db: Db, before: Keyset | null) {
  return db.rpc(
    'my_blocked_users',
    before ? { p_before_at: before.at, p_before_id: before.id, p_limit: PAGE } : { p_limit: PAGE }
  );
}

export function unblockUser(db: Db, userId: string) {
  return db.rpc('unblock_user', { p_user_id: userId });
}

/** `fetchProfile`: the caller's own name, through the "read own row" policy on `users`. */
export function profileOf(db: Db, userId: string) {
  return db.from('users').select('name').eq('id', userId).maybeSingle();
}

/** `setName`, which trims; the database catches a taken name and says so. */
export function setName(db: Db, name: string) {
  return db.rpc('set_name', { p_name: name.trim() });
}
