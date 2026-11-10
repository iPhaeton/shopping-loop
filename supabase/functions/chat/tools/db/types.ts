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

/** Every keyset a page tool hands out: the two list and item streams, notifications, blocked people. */
export type CursorStream = Stream | 'notifications' | 'blocked';

/** Where the next page starts: the sort key of the last row read, and its id as the tie-break. */
export type Keyset = { at: string; id: string };

export type ListRow = { id: string; name: string; deleted_at: string | null };
export type MembershipRow = { role: string; created_at: string; lists: ListRow };
export type ItemRow = {
  id: string;
  title: string;
  done_at: string | null;
  deleted_at: string | null;
  created_at: string;
};
