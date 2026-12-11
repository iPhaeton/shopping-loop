import type { Named } from '../cards/types.ts';
import type { CursorStream, Keyset, Part } from '../db/types.ts';

/** What a handle names. Each kind has its own letter (`LETTER`). */
export type Kind = 'list' | 'item' | 'person' | 'invitation' | 'email' | 'page' | 'answer' | 'text' | 'former' | 'note';
export type Letter = 'L' | 'I' | 'P' | 'V' | 'E' | 'N' | 'A' | 'T' | 'F' | 'M';

/** The kinds whose entry carries a name: the ones a reply or a text argument swaps for that name. */
export type NamedKind = 'list' | 'item' | 'person' | 'email';

/**
 * The kinds a database row has: everything but a page, the quarantined model's own output, a former
 * name and a note, which is a column of an item's row.
 */
export type RowKind = Exclude<Kind, 'page' | 'answer' | 'text' | 'former' | 'note'>;

/**
 * One handle's entry in the map, the other half of what a tool read (task 36 step 7a, design point 6).
 *
 * - `name` is the name as the database gave it, a person's `name ?? email` as `list_members` reads
 *   it. Names can be stale: the database still decides.
 * - An email's `id` is the user's own, and its `name` the address.
 * - An invitation holds the handles of its list and its person, never their ids or names.
 * - A page is a tool's `next`: the stream and the keyset stay here, and the model gets only the
 *   handle, so no real id reaches it and `next` names no row. The `next` of a search of lists, items or
 *   notifications also keeps the half of the search its last row is in (`part`, task 56 step 1).
 * - An answer (step 7b) is the quarantined model's answer: its text lives in the conversation's
 *   `answers`. A row text is a short text the quarantined model gave for one row, with that row's
 *   handle. Both have no id: they are no database row.
 * - `marked` (step 7b, design point 4): the quarantined model was shown the row, or the entry came
 *   out of a call whose input held a marked handle. A call that changes the user's data waits for a
 *   card when its input holds a marked handle (task 56 step 2).
 * - An item's `list` (step 7c) is its list's real id, so a card can name the list. Items never change
 *   lists (a move is a copy, then a delete). An entry from before step 7c has none.
 * - A former name (step 7d, the owner, 2026-11-13) is the name a list or an item had before a rename,
 *   with that row's handle. A renamed row's handle shows its new name, so without one the model had
 *   nothing to write for the old name and wrote the row's handle ("flashlight was renamed to
 *   flashlight"). It has no id: it is no database row.
 * - A note (task 49 step 4) is an item's note, with the item's real id: one entry per item, so the
 *   note read again keeps its handle and takes the fresh text, as a row takes its fresh name. A note
 *   may be what any member of the list typed, so the main model only ever passes its handle on.
 */
export type Entry = (
  | { kind: 'list' | 'person'; id: string; name: string }
  | { kind: 'item'; id: string; name: string; list?: string }
  | { kind: 'email'; id: string; name: string }
  | { kind: 'invitation'; id: string; list: string; person: string }
  | { kind: 'page'; stream: CursorStream; at: string; id: string; part?: Part }
  | { kind: 'answer' }
  | { kind: 'text'; row: string; text: string }
  | { kind: 'former'; row: string; name: string }
  | { kind: 'note'; item: string; text: string }
) & { marked?: true };

/**
 * The map as it travels in the conversation. `entries` keeps its keys in age order, oldest first:
 * a handle is never an integer-like string, so JSON keeps the order. `next` is the next number per
 * letter, so a number is never used twice in one conversation.
 */
export type Handles = { entries: Record<string, Entry>; next: Partial<Record<Letter, number>> };

/**
 * One answer of the quarantined model as the conversation keeps it (task 36 step 7b, design point 6):
 * its `A` handle, the question as the main model wrote it (handles and all), the answer's text, the
 * handles of the rows it gave, and its row texts, from each row's handle to its `T` handle. The `T`
 * entries hold the texts. `part` (task 43 step 4) is the question's words for the part it answered,
 * handles and all; an answer kept before step 4 has none.
 */
export type Answer = {
  handle: string;
  question: string;
  part?: string;
  text: string;
  rows: string[];
  texts: Record<string, string>;
};

/** An answer to keep: what `remember` takes, before any handle of its own. */
export type NewAnswer = {
  question: string;
  part?: string;
  text: string;
  rows: string[];
  texts: { row: string; text: string }[];
};

/** A page entry's keyset, as a paging tool takes its `after`. */
export type Page = { stream: CursorStream; at: string; id: string; part?: Part };

/** What a text argument became, or why it cannot be used. */
export type Swapped =
  | { text: string }
  | { code: 'invalid_input' | 'look_up_first'; handle: string; letter: Letter };

/**
 * What a tool and a card may do with the turn's map: `HandleMap`, described here so the tool types
 * need not import a module's index.
 */
export interface HandleStore {
  /** The handle of a row with a name: its own when the map has the row, else a new one. */
  handle(kind: Exclude<NamedKind, 'item'>, id: string, name: string): string;
  /**
   * An item's handle, as `handle` gives one, with the id of its list (step 7c). Without `list` (a
   * rename, a re-read by id) the item keeps the list its entry has.
   */
  item(id: string, name: string, list?: string): string;
  invitation(id: string, list: string, person: string): string;
  /** A `next`: `part` is the half of a search its last row is in, for a search that has two. */
  page(stream: CursorStream, keyset: Keyset, part?: Part): string;
  /**
   * A new handle for the name a list or an item had before a rename (step 7d): `row` is the renamed
   * row's handle. One per rename; it carries a mark as any minted handle does.
   */
  former(row: string, name: string): string;
  /**
   * The handle of an item's note (task 49 step 4), by the item's real id. A note handle never changes
   * its text (task 52): the handle the map holds for that item and text, else a new one, marked when
   * any of the item's note handles is. `null` gives `null` and drops nothing: the item has no note
   * now. It carries a mark as any minted handle does.
   */
  note(item: string, text: string | null): string | null;
  /**
   * The newest note handle the map holds for an item, by its real id, or `null` (task 52): the note
   * as the conversation last read or wrote it. A lookup: it marks nothing.
   */
  newestNote(item: string): string | null;
  entry(handle: string): Entry | undefined;
  handleOf(kind: RowKind, id: string): string | null;
  named(kind: NamedKind, id: string): Named | null;
  /**
   * An item and its list, named from the map, for a card (step 7c): `null` when the map doesn't hold
   * the item or its entry has no list, and `list` null when the list's own entry has gone.
   */
  itemOf(id: string): (Named & { list: Named | null }) | null;
  invitationOf(id: string): { list: Named; person: Named } | null;
  /**
   * What a handle stands for in a reply or a text argument: a name, an answer's text, a row text or a
   * note's text;
   * `null` for an invitation, a page, or a handle the map doesn't hold.
   */
  textOf(handle: string): string | null;
  /** `isMarked`, for a row by its kind and id. */
  marked(kind: RowKind, id: string): boolean;
  /**
   * Whether a handle's entry is marked: itself, or, for an item, through its list (task 56 step 2). Such
   * an item has no mark of its own, so clearing the list's clears it too.
   */
  isMarked(handle: string): boolean;
  /** Marks the entry a handle names; nothing for a handle the map doesn't hold. */
  mark(handle: string): void;
  /** A kept answer by its `A` handle, or `null`. */
  answerOf(handle: string): Answer | null;
  /**
   * Keeps a new answer: mints its `A` and a `T` per row text, all marked, and drops the oldest answer
   * past the cap with its handles.
   */
  remember(answer: NewAnswer): { answer: string; texts: { row: string; text: string }[] };
}
