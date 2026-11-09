import type { Kind, Letter } from './types.ts';

/**
 * The written form (design point 8): `⟦` (U+27E6), a kind letter, a number from 1 with no leading
 * zero, `⟧` (U+27E7). People don't type these brackets, so a user's own words are never read as a
 * handle. This is the one pattern that finds them, in replies and in text arguments alike. Global:
 * use it with `replace` or `matchAll`, never `test`.
 */
export const HANDLE = /⟦([LIPVEN])([1-9][0-9]{0,8})⟧/gu;

/** A whole string that is one handle: a key of the map. */
export const HANDLE_KEY = /^⟦([LIPVEN])([1-9][0-9]{0,8})⟧$/u;

/** What may still become a handle at the end of a streamed piece of text: `⟦`, `⟦L`, `⟦L1`. */
export const PARTIAL_HANDLE = /⟦(?:[LIPVEN][0-9]{0,9})?$/u;

/** The id schema of each letter: what a tool's id property takes in place of `format: uuid`. */
export const HANDLE_PATTERN: Record<Letter, string> = {
  L: '^⟦L[1-9][0-9]*⟧$',
  I: '^⟦I[1-9][0-9]*⟧$',
  P: '^⟦P[1-9][0-9]*⟧$',
  V: '^⟦V[1-9][0-9]*⟧$',
  E: '^⟦E[1-9][0-9]*⟧$',
  N: '^⟦N[1-9][0-9]*⟧$',
};

/** The letter a `HANDLE_PATTERN` is for. */
export const PATTERN_LETTER = /^\^⟦([LIPVEN])/u;

export const LETTER: Record<Kind, Letter> = {
  list: 'L',
  item: 'I',
  person: 'P',
  invitation: 'V',
  email: 'E',
  page: 'N',
};

export const KIND: Record<Letter, Kind> = {
  L: 'list',
  I: 'item',
  P: 'person',
  V: 'invitation',
  E: 'email',
  N: 'page',
};

/** How a message names each kind. */
export const KIND_WORD: Record<Letter, string> = {
  L: 'list',
  I: 'item',
  P: 'person',
  V: 'invitation',
  E: 'email address',
  N: 'next',
};

/**
 * The read that gives a handle of each letter again, for `look_up_first`. A tool whose own read is
 * another names it (`Tool.lookUp`); a page's is the tool being called, from its first page.
 */
export const READ_WITH: Record<Letter, string | null> = {
  L: 'list_lists',
  I: 'list_items',
  P: 'list_members',
  V: 'list_notifications',
  E: 'get_account',
  N: null,
};

/**
 * The caps (design point 6): 2,000 entries or 300 KB of JSON, whichever comes first, the oldest
 * dropping. Measured as UTF-8 bytes, as the request's 1 MB cap is.
 */
export const MAX_ENTRIES = 2000;
export const MAX_HANDLE_BYTES = 300_000;

/**
 * What the map's JSON holds besides its entries — `{"entries":{},"next":{…}}`, `next` with six
 * letters' numbers at most nine digits each — rounded up, so the whole map stays under the cap.
 */
export const MAP_WRAPPER_BYTES = 128;

/** A name the map takes: names are capped at 100, the open list's at 1,000 by the protocol. */
export const MAX_NAME_CHARS = 1000;

export const STREAMS: readonly string[] = ['live', 'bin', 'notifications', 'blocked'];

/**
 * A timestamp as the database gives it. A page entry's `at` and `id` end up inside a PostgREST
 * `or()` string, so only this and a UUID pass: a forged one could otherwise close the quoted value
 * and add filters of its own.
 */
export const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
