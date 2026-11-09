import type { Named } from '../cards/types.ts';
import type { CursorStream, Keyset } from '../db/types.ts';

/** What a handle names. Each kind has its own letter (`LETTER`). */
export type Kind = 'list' | 'item' | 'person' | 'invitation' | 'email' | 'page';
export type Letter = 'L' | 'I' | 'P' | 'V' | 'E' | 'N';

/** The kinds whose entry carries a name: the ones a reply or a text argument swaps for that name. */
export type NamedKind = 'list' | 'item' | 'person' | 'email';

/**
 * One handle's entry in the map, the other half of what a tool read (task 36 step 7a, design point 6).
 *
 * - `name` is the name as the database gave it, a person's `name ?? email` as `list_members` reads
 *   it. Names can be stale: the database still decides.
 * - An email's `id` is the user's own, and its `name` the address.
 * - An invitation holds the handles of its list and its person, never their ids or names.
 * - A page is a tool's `next`: the stream and the keyset stay here, and the model gets only the
 *   handle, so no real id reaches it and `next` names no row.
 */
export type Entry =
  | { kind: 'list' | 'item' | 'person'; id: string; name: string }
  | { kind: 'email'; id: string; name: string }
  | { kind: 'invitation'; id: string; list: string; person: string }
  | { kind: 'page'; stream: CursorStream; at: string; id: string };

/**
 * The map as it travels in the conversation. `entries` keeps its keys in age order, oldest first:
 * a handle is never an integer-like string, so JSON keeps the order. `next` is the next number per
 * letter, so a number is never used twice in one conversation.
 */
export type Handles = { entries: Record<string, Entry>; next: Partial<Record<Letter, number>> };

/** A page entry's keyset, as a paging tool takes its `after`. */
export type Page = { stream: CursorStream; at: string; id: string };

/** What a text argument became, or why it cannot be used. */
export type Swapped =
  | { text: string }
  | { code: 'invalid_input' | 'look_up_first'; handle: string; letter: Letter };

/**
 * What a tool and a card may do with the turn's map: `HandleMap` (`index.ts`), described here so the
 * tool types need not import a module's index.
 */
export interface HandleStore {
  /** The handle of a row with a name: its own when the map has the row, else a new one. */
  handle(kind: NamedKind, id: string, name: string): string;
  invitation(id: string, list: string, person: string): string;
  page(stream: CursorStream, keyset: Keyset): string;
  entry(handle: string): Entry | undefined;
  handleOf(kind: Exclude<Kind, 'page'>, id: string): string | null;
  named(kind: NamedKind, id: string): Named | null;
  invitationOf(id: string): { list: Named; person: Named } | null;
}
