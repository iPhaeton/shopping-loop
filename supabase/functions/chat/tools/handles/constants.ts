import type { Kind, Letter } from './types.ts';

/**
 * The written form (design point 8): `⟦` (U+27E6), a kind letter, a number from 1 with no leading
 * zero, `⟧` (U+27E7). People don't type these brackets, so a user's own words are never read as a
 * handle. This is the one pattern that finds them, in replies and in text arguments alike. Global:
 * use it with `replace` or `matchAll`, never `test`.
 */
export const HANDLE = /⟦([LIPVENATFM])([1-9][0-9]{0,8})⟧/gu;

/** A whole string that is one handle: a key of the map. */
export const HANDLE_KEY = /^⟦([LIPVENATFM])([1-9][0-9]{0,8})⟧$/u;

/** What may still become a handle at the end of a streamed piece of text: `⟦`, `⟦L`, `⟦L1`. */
export const PARTIAL_HANDLE = /⟦(?:[LIPVENATFM][0-9]{0,9})?$/u;

/** The id schema of each letter: what a tool's id property takes in place of `format: uuid`. */
export const HANDLE_PATTERN: Record<Letter, string> = {
  L: '^⟦L[1-9][0-9]*⟧$',
  I: '^⟦I[1-9][0-9]*⟧$',
  P: '^⟦P[1-9][0-9]*⟧$',
  V: '^⟦V[1-9][0-9]*⟧$',
  E: '^⟦E[1-9][0-9]*⟧$',
  N: '^⟦N[1-9][0-9]*⟧$',
  A: '^⟦A[1-9][0-9]*⟧$',
  T: '^⟦T[1-9][0-9]*⟧$',
  F: '^⟦F[1-9][0-9]*⟧$',
  M: '^⟦M[1-9][0-9]*⟧$',
};

/** The letter a `HANDLE_PATTERN` is for. */
export const PATTERN_LETTER = /^\^⟦([LIPVENATFM])/u;

export const LETTER: Record<Kind, Letter> = {
  list: 'L',
  item: 'I',
  person: 'P',
  invitation: 'V',
  email: 'E',
  page: 'N',
  answer: 'A',
  text: 'T',
  former: 'F',
  note: 'M',
};

export const KIND: Record<Letter, Kind> = {
  L: 'list',
  I: 'item',
  P: 'person',
  V: 'invitation',
  E: 'email',
  N: 'page',
  A: 'answer',
  T: 'text',
  F: 'former',
  M: 'note',
};

/** How a message names each kind. */
export const KIND_WORD: Record<Letter, string> = {
  L: 'list',
  I: 'item',
  P: 'person',
  V: 'invitation',
  E: 'email address',
  N: 'next',
  A: 'answer',
  T: 'row text',
  F: 'former name',
  M: 'note',
};

/**
 * The read that gives a handle of each letter again, for `look_up_first`. A tool whose own read is
 * another names it (`Tool.lookUp`); a page's is the tool being called, from its first page. An answer
 * or a row text that dropped is gone: only asking the quarantined model again gives a new one. So is a
 * former name: only its rename gave it. A note's is `read_notes` (task 49 step 4).
 */
export const READ_WITH: Record<Letter, string | null> = {
  L: 'list_lists',
  I: 'list_items',
  P: 'list_members',
  V: 'list_notifications',
  E: 'get_account',
  N: null,
  A: 'ask_quarantined_model',
  T: 'ask_quarantined_model',
  F: null,
  M: 'read_notes',
};

/**
 * The letters a confirmed card clears (task 36 step 7b, design point 4): the rows a call's arguments
 * name. An answer and a row text keep their marks, since the text is still the quarantined model's;
 * a former name keeps its own, since it is text, not a row the call names, and so does a note (task
 * 49 step 4).
 */
export const CLEARED_ON_CONFIRM: readonly string[] = ['L', 'I', 'P', 'V', 'E'];

/**
 * The caps (design point 6): 2,000 entries or 300 KB of JSON, whichever comes first, the oldest
 * dropping. Measured as UTF-8 bytes, as the request's 1 MB cap is.
 */
export const MAX_ENTRIES = 2000;
export const MAX_HANDLE_BYTES = 300_000;

/**
 * What the map's JSON holds besides its entries — `{"entries":{},"next":{…}}`, `next` with ten
 * letters' numbers at most nine digits each (163 bytes; 160 until task 49 step 4 added `M`) — rounded
 * up, so the whole map stays under the cap.
 */
export const MAP_WRAPPER_BYTES = 170;

/** A name the map takes: names are capped at 100, the open list's at 1,000 by the protocol. */
export const MAX_NAME_CHARS = 1000;

/**
 * The quarantined model's answers the conversation keeps (design point 6): the newest 10, the first
 * 1,000 characters of each question and the first 2,000 of each answer, in code points. A row text
 * is at most 100 code points, as a title is (design point 3).
 */
export const MAX_ANSWERS = 10;
export const MAX_QUESTION_CHARS = 1000;
export const MAX_ANSWER_CHARS = 2000;
export const MAX_ROW_TEXT = 100;

/**
 * The paging streams a page entry may name. `notes` (task 49 step 4) is `find_items_by_note`'s, kept
 * apart from `live` so a `list_items` page can't page the note search, though both page on
 * `(created_at, id)`.
 */
export const STREAMS: readonly string[] = ['live', 'bin', 'notifications', 'blocked', 'notes'];

/** The halves of a search a page entry may name (`Part` in `db/types.ts`). */
export const PARTS: readonly string[] = ['exact', 'loose'];

/**
 * A timestamp as the database gives it. A page entry's `at` and `id` end up inside a PostgREST
 * `or()` string, so only this and a UUID pass: a forged one could otherwise close the quoted value
 * and add filters of its own.
 */
export const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
