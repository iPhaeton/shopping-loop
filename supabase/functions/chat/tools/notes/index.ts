import { waitFor } from '../cards/index.ts';
import { findItemsByNote, itemsByIds, listsByIds, setItemNote } from '../db/index.ts';
import type { FoundItemRow, ItemRow, MembershipRow } from '../db/types.ts';
import type { Page } from '../handles/types.ts';
import { ITEM_ID, LIST_ID } from '../items/constants.ts';
import { listedItems } from '../items/index.ts';
import { AFTER } from '../lists/constants.ts';
import { writeStatus } from '../outcome/index.ts';
import { orNull } from '../schema/index.ts';
import { MAX_NOTE } from '../tool/constants.ts';
import { nextOf, readFailed, trimmed } from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { MAX_NOTE_QUERY, MAX_NOTE_READS, MAX_NOTE_WRITES, MIN_NOTE_QUERY, NOTE_QUERY_MATCHES_LETTERS } from './constants.ts';

/**
 * The note tools (task 49 step 4). **A note is typed text, and may be what any member of a list
 * typed**, so it reaches the main model as a handle, `⟦M…⟧`, never as text
 * (ai/kb/entries/chat-model-sees-handles-never-text-or-ids.md). The model writes the handle in a reply
 * to show the note, passes it in a text to a write tool to copy it, and passes it in `rows` to
 * `ask_quarantined_model` to ask what notes say. No other tool's result grows by a note's text (D6):
 * `list_items` says only `hasNote`.
 *
 * - `read_notes` gives each item's note a handle, from a re-read by id as the caller.
 * - `find_items_by_note` finds items by a word in their notes through step 1's database function, and
 *   gives item handles alone (D11). It is a read: a match is a fact from the database, not a model's
 *   judgment, so planted text can only make its own item match. No card and no mark of its own.
 * - `set_item_note` writes notes, as `rename_item` writes titles (D7): a batch, run one by one, each the
 *   app's own single-row call. A note holding a marked handle waits for a card, and so does clearing a
 *   marked item's note, as binning one does.
 *
 * **A note's handle never changes its text** (task 52, `HandleMap.note`): a changed note gets a new
 * handle and the old one keeps the old text, so a reply can say what a note was and is, and a note
 * read back after a write is never taken for the old one.
 */

export const readNotes: Tool<{ itemIds: string[] }> = {
  summary: 'Reads the notes of items.',
  spec: {
    name: 'read_notes',
    strict: false,
    description:
      `Reads the notes of 1 to ${MAX_NOTE_READS} items. Returns { items: [{ name, id, note }], missing }: ` +
      "`name` and `id` each hold the item's handle: write `name` in a reply to show the item's title. " +
      "Always use `name` to refer to the item in your reply, instead of the user's words, because user's " +
      'words may have typos. `id` should never be used in the reply - it is useless for the user, `id` is ' +
      "only for passing to other tools. `note` holds a handle for the item's note, or null when it has " +
      "none: write `note` in a reply to show the note's text, pass it in a write tool's text to copy " +
      'the note, or pass it in `rows` to ask_quarantined_model to ask what notes say. A note\'s handle ' +
      'always shows the same text: a note that changed comes back under a new handle, and its old handle ' +
      'still shows the text it had. `missing` holds the items the user can no longer see.',
    inputSchema: {
      type: 'object',
      properties: {
        itemIds: {
          type: 'array',
          items: ITEM_ID,
          description: `1 to ${MAX_NOTE_READS} item handles from tool results.`,
        },
      },
      required: ['itemIds'],
      additionalProperties: false,
    },
  },
  check: ({ itemIds }) =>
    itemIds.length < 1 || itemIds.length > MAX_NOTE_READS ? `itemIds must hold 1 to ${MAX_NOTE_READS} handles` : null,
  // Each item read again by its real id, as the caller, rooted at `items` (`itemsByIds`): one it can no
  // longer see is missing. A binned item gives its note, as the app shows it. The item keeps its
  // handle and its list and takes its fresh title; its note gets the handle the map holds for that
  // text, or a new one when the note changed (task 52), and the old handle keeps the old text.
  async run({ itemIds }, { db, handles }, raw) {
    const said = (raw as { itemIds: string[] }).itemIds;
    const asked = [...new Map(itemIds.map((id, index) => [id, said[index]])).entries()];
    const read = await itemsByIds(db, asked.map(([id]) => id));
    if (read.error) return readFailed(read);
    const rows = new Map(((read.data ?? []) as ItemRow[]).map((row) => [row.id, row]));

    const items = [];
    const missing: string[] = [];
    for (const [id, handle] of asked) {
      const row = rows.get(id);
      if (!row) {
        missing.push(handle);
        continue;
      }
      const name = handles.item(row.id, row.title);
      items.push({ name, id: name, note: handles.note(row.id, row.note ?? null) });
    }
    return { content: { items, missing }, wrote: false };
  },
};

export const findItemsByNoteTool: Tool<{ listId: string | null; query: string; after: Page | null }> = {
  summary: 'Finds items whose note contains a text, in one list or in every list.',
  spec: {
    name: 'find_items_by_note',
    strict: false,
    description:
      'Finds live items whose note contains `query`, in one list or in every list of the user, 100 per ' +
      'page, oldest first. Returns { items: [{ name, id, list: { name, id }, done, createdAt }], next }; ' +
      "`name` and `id` each hold the same handle: write `name` in a reply to show the item's title or " +
      "the list's name. Always use `name` to refer to the list or item in your reply, instead of the " +
      "user's words, because user's words may have typos. `id` should never be used in the reply - it is " +
      'useless for the user, `id` is only for passing to other tools. `list` is the list the item is on. ' +
      'It gives no notes: read them with read_notes. `next` is null on the last page; otherwise pass it ' +
      'as `after` to read the next page.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: orNull(
          { type: 'string', pattern: LIST_ID.pattern },
          'A list handle to search one list, or null to search every list of the user.'
        ),
        query: {
          type: 'string',
          description:
            `The text to find in notes, ${MIN_NOTE_QUERY} to ${MAX_NOTE_QUERY} characters. It may hold handles, each ` +
            "searched for as its text, such as ⟦I3⟧ for an item's title or ⟦A3⟧ for an answer's text. " +
            `Ignores case but not accents: try another spelling if nothing matches. ${NOTE_QUERY_MATCHES_LETTERS}`,
        },
        after: AFTER,
      },
      required: ['listId', 'query', 'after'],
      additionalProperties: false,
    },
  },
  // The database's own limits, on the query as it will be sent: after the swap, untrimmed.
  check: ({ query }) => {
    const length = Array.from(query).length;
    return length < MIN_NOTE_QUERY || length > MAX_NOTE_QUERY
      ? `query must hold ${MIN_NOTE_QUERY} to ${MAX_NOTE_QUERY} characters, counting each handle in it as the text it stands for`
      : null;
  },
  async run({ listId, query, after }, { db, handles }) {
    if (after !== null && after.stream !== 'notes') return wrongPage();

    const found = await findItemsByNote(db, query, listId, after && { at: after.at, id: after.id });
    if (found.error) return readFailed(found);
    const rows = (found.data ?? []) as FoundItemRow[];

    // Each item's list, named from one read rooted at `list_members`, as every list read is. An item
    // whose list didn't come back (left between the two reads) is left out; `next` still comes from
    // every row read, so paging goes on.
    const lists = new Map<string, string>();
    const listIds = [...new Set(rows.map((row) => row.list_id))];
    if (listIds.length > 0) {
      const read = await listsByIds(db, listIds);
      if (read.error) return readFailed(read);
      for (const row of (read.data ?? []) as MembershipRow[]) {
        lists.set(row.lists.id, handles.handle('list', row.lists.id, row.lists.name));
      }
    }

    const items = [];
    for (const row of rows) {
      const list = lists.get(row.list_id);
      if (list === undefined) continue;
      const handle = handles.item(row.id, row.title, row.list_id);
      items.push({
        name: handle,
        id: handle,
        list: { name: list, id: list },
        done: row.done_at !== null && row.done_at !== undefined,
        createdAt: row.created_at,
      });
    }
    const next = nextOf(rows, 'notes', (row) => ({ at: row.created_at, id: row.id }), handles);
    return { content: { items, next }, wrote: false };
  },
};

export const setItemNoteTool: Tool<{ notes: { itemId: string; note: string | null }[] }> = {
  summary: 'Sets or removes the notes of items.',
  spec: {
    name: 'set_item_note',
    strict: true,
    description:
      `Sets or removes the notes of 1 to ${MAX_NOTE_WRITES} items, in the order given: change several ` +
      'notes in one call. A note may hold handles: a note handle becomes that note, so a note handle ' +
      'copies the note. Returns one result per item: [{ itemId, itemName, note, formerNote, status, code, message }]; ' +
      "`itemId` and `itemName` each hold the item's handle: write `itemName` in a reply to show the " +
      "item's title. Always use `itemName` to refer to the item in your reply, instead of the user's " +
      "words, because user's words may have typos. `itemId` should never be used in the reply - it is " +
      'useless for the user, `itemId` is only for passing to other tools. When `status` is applied, ' +
      '`note` holds a handle for the note as it is now, to write in a reply to show it, or null when ' +
      'the note was removed. `formerNote` holds the handle of the note as it was before, or null when ' +
      "the note didn't change or the conversation never read it. An item has one note, so the note " +
      '`formerNote` shows is no longer kept: write `formerNote` in a reply only when the user asks what ' +
      'the note said before, and present it as the old note.',
    inputSchema: {
      type: 'object',
      properties: {
        notes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              itemId: { ...ITEM_ID, description: 'An item handle from a tool result.' },
              note: orNull(
                { type: 'string' },
                `The new note, as the user gave it, at most ${MAX_NOTE} characters; null removes the note.`
              ),
            },
            required: ['itemId', 'note'],
            additionalProperties: false,
          },
          description: `1 to ${MAX_NOTE_WRITES} notes: each item's handle and its new note.`,
        },
      },
      required: ['notes'],
      additionalProperties: false,
    },
  },
  check: ({ notes }) => {
    if (notes.length < 1 || notes.length > MAX_NOTE_WRITES) return `notes must hold 1 to ${MAX_NOTE_WRITES} notes`;
    for (const [index, { note }] of notes.entries()) {
      const text = noteOf(note);
      if (text !== null && Array.from(text).length > MAX_NOTE) {
        return `notes[${index}].note must be at most ${MAX_NOTE} characters, counting each handle in it as the text it stands for`;
      }
    }
    return null;
  },
  // A note holding a marked handle waits, and so does clearing a marked item's note, as binning a
  // marked item does: one card lists each item, with its list, and its note as it will be written,
  // `''` for one removed (a blank note is never written, so the empty text can mean nothing else).
  card: ({ notes }, handles, marks) => {
    const clearsMarked = notes.some(({ itemId, note }) => noteOf(note) === null && handles.marked('item', itemId));
    if (!marks.text && !clearsMarked) return null;
    const listed = listedItems(notes.map(({ itemId }) => itemId), handles);
    if ('lookUp' in listed) return listed;
    return waitFor('set_note', { items: listed.items, texts: notes.map(({ note }) => noteOf(note) ?? '') });
  },
  // Trimmed, a blank note sent as null, as the app sends it. An applied write gives the note as it is
  // now its own handle, and the note as the conversation last had it comes back as `formerNote`, its
  // old handle unchanged (task 52), as a rename gives `formerName`. Both pass through `note`, so a
  // marking view marks them as it marks any handle in an output; the former goes first, so the new
  // note is the item's newest.
  async run({ notes }, { db, handles }, raw) {
    const said = (raw as { notes: { itemId: string }[] }).notes;
    const results = [];
    for (const [index, { itemId, note }] of notes.entries()) {
      const text = noteOf(note);
      const held = handles.newestNote(itemId);
      const before = held === null ? null : handles.textOf(held);
      const outcome = writeStatus(await setItemNote(db, itemId, text));
      let formerNote: string | null = null;
      let handle: string | null = null;
      if (outcome.status === 'applied') {
        if (before !== null && before !== text) formerNote = handles.note(itemId, before);
        handle = handles.note(itemId, text);
      }
      results.push({ itemId: said[index].itemId, itemName: said[index].itemId, note: handle, formerNote, ...outcome });
    }
    return { content: results, wrote: results.some(({ status }) => status === 'applied') };
  },
};

/** A note as it will be written: trimmed, and `null` when blank or removed. */
function noteOf(note: string | null): string | null {
  return note === null ? null : trimmed(note);
}

function wrongPage(): ToolOutput {
  return {
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned' },
    isError: true,
    wrote: false,
  };
}
