export type DbFailure = { message: string; code?: string | null };
export type DbResult = { data: unknown; error: DbFailure | null; status: number };

export interface Query extends PromiseLike<DbResult> {
  select(columns: string): Query;
  eq(column: string, value: unknown): Query;
  in(column: string, values: readonly unknown[]): Query;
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

/**
 * Every keyset a page tool hands out: the two list and item streams, notifications, blocked people,
 * and the note search (task 49 step 4).
 */
export type CursorStream = Stream | 'notifications' | 'blocked' | 'notes';

/** Where the next page starts: the sort key of the last row read, and its id as the tie-break. */
export type Keyset = { at: string; id: string };

/**
 * The two halves of a search by name (task 56 step 1): the rows whose whole name is the text, then
 * the rows whose name only contains it.
 */
export type Part = 'exact' | 'loose';

/** A search as a read takes it: the text, trimmed, and the half of the search to read. */
export type Search = { text: string; part: Part };

export type ListRow = { id: string; name: string; deleted_at: string | null };
export type MembershipRow = { role: string; created_at: string; lists: ListRow };
/**
 * An item as `ITEM_COLUMNS` reads it. `note` came with task 49 step 3; no tool result carries its
 * text (D6): `read_notes` gives it a handle.
 */
export type ItemRow = {
  id: string;
  title: string;
  done_at: string | null;
  deleted_at: string | null;
  created_at: string;
  note: string | null;
};

/** A row of `find_items_by_note`: `ITEM_COLUMNS` without `note`, with the item's list. */
export type FoundItemRow = Omit<ItemRow, 'note'> & { list_id: string };
