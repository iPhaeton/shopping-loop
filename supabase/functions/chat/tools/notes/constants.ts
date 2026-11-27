/**
 * The items one `read_notes` call takes (task 49 step 4). Each note it reads goes into the handle map
 * as text, counted against the map's 300 KB (`MAX_HANDLE_BYTES`), and the turn trims the map after
 * every tool call, oldest first. So a call's own notes must fit the cap together, or its first ones
 * would drop before the model saw their handles. The worst note is 1,000 characters that JSON escapes
 * to 6 bytes each (`\u0001`): its entry is about 6.1 KB, and the item's own entry, put again by the
 * read, up to about 0.7 KB more. 40 items are about 274 KB at worst; a realistic note costs about
 * 150 bytes. `MAX_IDS` (200), the other item batches' cap, would not fit.
 */
export const MAX_NOTE_READS = 40;

/** The notes one `set_item_note` call writes: `rename_item`'s batch (`MAX_TITLES`). */
export const MAX_NOTE_WRITES = 50;

/**
 * The note search's query, in code points as typed: `find_items_by_note`'s own floor and ceiling
 * (`supabase/migrations/20261127000000_item_notes.sql`), kept equal by hand. The tool refuses a query
 * outside them before sending it, as the database would. The floor is the trigram floor, kept so a
 * later index needs no other change (D11).
 */
export const MIN_NOTE_QUERY = 3;
export const MAX_NOTE_QUERY = 100;

/**
 * What the note search matches, for its description (task 49 step 4). `QUERY_MATCHES_LETTERS` says the
 * same for `list_items` and `list_lists`, but sends the model to "a null query", which this search has
 * none of: rows of a kind are found by reading their notes and asking the quarantined model.
 */
export const NOTE_QUERY_MATCHES_LETTERS =
  'It matches letters, not meaning. To find notes about a kind of thing, read the notes with ' +
  'read_notes and ask ask_quarantined_model which ones match.';
