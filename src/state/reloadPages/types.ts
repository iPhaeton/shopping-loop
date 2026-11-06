import type { CursorOf, Item, List, ListCursors, Stream, StreamPage } from '../types';

/**
 * One page of one stream, as `fetchItems` answers it; `items: null` means the read failed. Each
 * stream pages by its own cursor — the live rows by `(createdAt, id)`, the bin by `(deletedAt, id)`.
 */
export type FetchPage = <S extends Stream>(
  listId: string,
  stream: S,
  after: CursorOf<S> | null
) => Promise<{ items: Item[] | null; next: CursorOf<S> | null }>;

/** One page of one stream of lists, as `fetchLists` answers it; `lists: null` means it failed. */
export type FetchListPage = <S extends Stream>(
  stream: S,
  after: CursorOf<S> | null
) => Promise<{ lists: List[] | null; next: CursorOf<S> | null; error: string | null }>;

export type ListPages =
  | { lists: List[]; cursors: ListCursors; error: null }
  | { lists: null; cursors: null; error: string };

export type Page = { lists: List[]; stream: StreamPage };
