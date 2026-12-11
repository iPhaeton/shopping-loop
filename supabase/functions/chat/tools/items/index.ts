import { waitFor } from '../cards/index.ts';
import type { CardKind, ListedItem, Waiting } from '../cards/types.ts';
import { addItem, itemPage, listOne, renameItem, setItemDeleted, setItemDone } from '../db/index.ts';
import type { DbResult, ItemRow, Keyset, MembershipRow, Stream } from '../db/types.ts';
import type { HandleStore, Page } from '../handles/types.ts';
import { AFTER } from '../lists/constants.ts';
import { badCursor } from '../lists/index.ts';
import { writeStatus } from '../outcome/index.ts';
import type { WriteStatus } from '../outcome/types.ts';
import { QUERY_MATCHES_LETTERS } from '../schema/constants.ts';
import { nullable } from '../schema/index.ts';
import { byMatch, searchNext, searchPage, strayPage } from '../search/index.ts';
import { item, list, nameProblem, nextOf, readFailed, trimmed, wholeMatch } from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { ITEM_ID, LIST_ID, MAX_IDS, MAX_TITLES } from './constants.ts';

/**
 * The item tools, in the order the registry declares them.
 *
 * **Batch tools run their calls one by one, in order**, each the single-row call the app makes. A
 * refusal on one does not stop the rest; a revoked session does, by throwing `SessionRevoked` out of
 * `writeStatus`, which ends the whole turn.
 *
 * **Copying** (task 36 step 7a, design point 8): `add_items` with item handles as its titles copies
 * those items, since `resolve` swaps each handle for its title before the tool runs. There is no copy
 * tool; a move is that copy, then a delete.
 *
 * **Marks** (task 56 step 2): every write here waits for a card when any handle in its input is marked,
 * an item's, the list's or one in a title. The card shows every item of the call, marked or not, and
 * each title as it will be written.
 *
 * **Step 7c:** `rename_item` renames many items in one call (the owner's batch), so "fix the typos"
 * waits on one card listing every rename. An item's handle keeps its list's id, and a card that names
 * items names each one's list from the map (request 6).
 */

/**
 * Task 49 step 4: an item with a note carries `hasNote: true`, and one without carries no key at all,
 * so a page of 100 items with no notes costs no tokens (D6: notes come only on demand, through
 * `read_notes`). `query` still matches titles alone (D8): finding items by a word in their notes is
 * `find_items_by_note`'s job.
 *
 * Task 56 step 1: a search marks the items whose title only contains the query, never the list it
 * searched (`tools/search/index.ts`).
 *
 * The list's and each item's handle come back three times, as `handle`, `name` and `id` (issue 14 in
 * docs/chat-known-issues.md, the owner, 2026-11-17). Labelled only an id, Haiku acted as if it had no
 * titles: asked what is left on a list, it read the list three or four times, then asked the
 * quarantined model for the titles or told the user they "didn't come through" (5 of 40 runs of
 * `items-left-en` and `followup-tick-en`, label `baseline-after-issue-7`, prompt
 * `4d60020ae54bd883`). Issue 7 showed that a result's label leads the model where prompt wording
 * doesn't. The owner's first try, `handle` alone in place of `id` (prompt `6061db284e327ef6`, label
 * `issue-14-after-attempt-1`), was run on `items-left-en` only: 1 of 20 runs still asked the
 * quarantined model, and failed. The second, these three labels (prompt `934adde8fa4718a3`, label
 * `issue-14-after-attempt-2`), fixed it: 0 of 40 runs of the two cases asked or gave up, and 1 of 40
 * read the list twice, against 23 of the baseline's 40 that re-read it. Task 42 step 1 (2026-11-18)
 * gave ten more tools' results three labels each, with the owner's names (`handleFields` in
 * `tool/index.ts`). Step 2 (the owner, the same day) took `handle` out of every result, this one
 * included: the list and each item now give the handle as `name` and `id`, in that order. Neither
 * step is measured yet; the three labels above are the measured shape.
 */
export const listItems: Tool<{
  listId: string;
  bin: boolean;
  query: string | null;
  after: Page | null;
}> = {
  spec: {
    name: 'list_items',
    strict: false,
    // The second sentence (task 53 step 9, the owner, 2026-12-08): after loading `list_members`, Haiku called this
    // tool with the inputs it meant for it. It names the route, since step 5's thinking got out when a thought did.
    description:
      "Reads one list's items, 100 per page, in the order the app shows them: live items by when " +
      'they were added, oldest first; the bin (`bin`: true) by when each item was deleted, newest ' +
      'first. It never reads people: list_members reads who is on a list, called with call_tool once ' +
      'find_tools has loaded it. Returns { list: { name, id, role, deletedAt }, items: [{ name, id, done, ' +
      'createdAt, deletedAt, hasNote }], next }; `name` and `id` each hold the same handle: ' +
      "write `name` in a reply to show the list's name or the item's title, and `list` is only on the " +
      "first page. Always use `name` to refer to the list or item in your reply, instead of the user's words, because user's words may have typos. " +
      "`id` should never be used in the reply - it is useless for the user, `id` is only for passing to other tools. " +
      '`hasNote` is true when the item has a note, and absent when it has none: read_notes reads the note. ' +
      'With a `query`, `exactMatches` and `otherMatches` come in place of `items`: the items whose whole ' +
      'title is the query, ignoring case, and the items whose title only contains it. One exact match is ' +
      'the item meant, whatever else matches, unless the user asks for several. ' +
      '`next` is null on the last page; otherwise pass it as `after`, with the same `query`, ' +
      'to read the next page.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        bin: { type: 'boolean', description: "true reads the list's bin, false its live items." },
        // No person in its handle examples (task 53 step 4): once `list_members` was deferred, Haiku searched
        // items for the person it meant to find on the list. Step 9 (the owner) says so outright: "It never finds
        // people.", here and in `list_lists`' query.
        query: nullable(
          'Only items whose title is or contains this text. Search for the whole title when the user gave it, ' +
            'not for a part of it. It never finds people. It may hold handles, each searched ' +
            "for as its text, such as ⟦I3⟧ for an item's title, from another list too, or ⟦A3⟧ for an answer's " +
            'text. Ignores case but not ' +
            `accents: try another spelling if nothing matches. ${QUERY_MATCHES_LETTERS} null reads every item.`
        ),
        after: AFTER,
      },
      required: ['listId', 'bin', 'query', 'after'],
      additionalProperties: false,
    },
  },
  listKeepsMark: true,
  async run({ listId, bin, query, after }, { db, handles }) {
    const stream = bin ? 'bin' : 'live';
    const search = query === null ? null : trimmed(query);
    if (strayPage(after, stream, search !== null)) return badCursor();

    const content: Record<string, unknown> = {};
    if (after === null) {
      const one = await listOne(db, listId);
      if (one.error) return readFailed(one);
      if (!one.data) {
        return {
          content: { error: 'not_found', message: 'No list with this handle is visible to the user.' },
          isError: true,
          wrote: false,
        };
      }
      const { id: handle, role, deletedAt } = list(one.data as MembershipRow, handles);
      content.list = { name: handle, id: handle, role, deletedAt };
    }

    if (search === null) {
      const page = await itemPage(db, listId, stream, after && { at: after.at, id: after.id }, null);
      if (page.error) return readFailed(page);
      const rows = page.data as ItemRow[];
      content.items = rows.map((row) => listed(row, listId, handles));
      content.next = nextOf(rows, stream, (row) => keyOf(row, stream), handles);
      return { content, wrote: false };
    }

    const page = await searchPage<ItemRow>(
      (part, from, limit) => itemPage(db, listId, stream, from, { text: search, part }, limit),
      after
    );
    if ('failed' in page) return readFailed(page.failed);
    const matches = byMatch(
      page.rows,
      (row) => wholeMatch(row.title, search),
      (row) => listed(row, listId, handles),
      ({ id }) => handles.mark(id)
    );
    Object.assign(content, matches);
    content.next = searchNext(page, stream, (row) => keyOf(row, stream), handles);
    return { content, wrote: false };
  },
};

/** An item as `list_items` shows it: with `hasNote` when it has a note, and no such key when it has none. */
function listed(row: ItemRow, listId: string, handles: HandleStore) {
  return {
    ...item(row, listId, handles),
    ...(row.note === null || row.note === undefined ? {} : { hasNote: true }),
  };
}

/** Where a page of a stream ends: the column `itemPage` orders it by, and the item's id. */
function keyOf({ id, created_at, deleted_at }: ItemRow, stream: Stream): Keyset {
  return { at: stream === 'live' ? created_at : (deleted_at as string), id };
}

export const addItems: Tool<{ listId: string; titles: string[] }> = {
  spec: {
    name: 'add_items',
    strict: true,
    description:
      `Adds 1 to ${MAX_TITLES} items to a list, in the order given. A title may hold item handles: ` +
      "each becomes that item's title, so titles that are item handles copy those items. Returns one " +
      'result per title: [{ title, status, itemId, createdTitle, code, message }]; `title` ' +
      'is as you wrote it. When `status` is applied, `itemId` and `createdTitle` each ' +
      "hold the new item's handle: write `createdTitle` in a reply to show the item's title. " +
      "Always use `createdTitle` to refer to the item in your reply, instead of the user's words, " +
      "because user's words may have typos. " +
      '`itemId` should never be used in the reply - it is useless for the user, `itemId` is only ' +
      'for passing to other tools. Otherwise both are null.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        titles: {
          type: 'array',
          items: { type: 'string' },
          description: `1 to ${MAX_TITLES} titles, each as the user gave it. Not empty; at most 100 characters.`,
        },
      },
      required: ['listId', 'titles'],
      additionalProperties: false,
    },
  },
  // Copying an item the quarantined model saw, or saving its text, waits, and so does adding to a marked
  // list: the card shows each title as it will be written, whoever can read the list.
  card: ({ listId, titles }, handles, marked) => {
    if (!marked) return null;
    const list = handles.named('list', listId);
    return list ? waitFor('add_items', { list, texts: titles.map((title) => trimmed(title) as string) }) : { lookUp: 'list_lists' };
  },
  check: ({ titles }) => {
    if (titles.length < 1 || titles.length > MAX_TITLES) return `titles must hold 1 to ${MAX_TITLES} titles`;
    for (const [index, title] of titles.entries()) {
      const problem = nameProblem(`titles[${index}]`, title);
      if (problem) return problem;
    }
    return null;
  },
  async run({ listId, titles }, { db, newId, handles }, raw) {
    // Each result echoes the title as the model wrote it, handles and all, never the swapped text
    // (design point 8): the names stay in the map.
    const said = (raw as { titles: string[] }).titles;
    const results = [];
    for (const [index, title] of titles.entries()) {
      const itemId = newId();
      const text = trimmed(title) as string;
      const outcome = writeStatus(await addItem(db, itemId, listId, text));
      const handle = outcome.status === 'applied' ? handles.item(itemId, text, listId) : null;
      results.push({
        title: said[index],
        status: outcome.status,
        itemId: handle,
        createdTitle: handle,
        code: outcome.code,
        message: outcome.message,
      });
    }
    return batch(results);
  },
};

export const renameItemTool: Tool<{ renames: { itemId: string; name: string }[] }> = {
  summary: 'Renames items.',
  spec: {
    name: 'rename_item',
    strict: true,
    description:
      `Renames 1 to ${MAX_TITLES} items, in the order given: rename several items in one call. Returns ` +
      'one result per item: [{ newName, formerName, status, code, message }]. `newName` is the item\'s handle. ' +
      'Once a rename is applied, it shows the new name. `formerName` is the item\'s handle, it shows the name before the change; ' +
      'otherwise it shows the name unchanged and `formerName` is null.',
    inputSchema: {
      type: 'object',
      properties: {
        renames: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              itemId: { ...ITEM_ID, description: 'An item handle from a tool result.' },
              name: { type: 'string', description: 'The new name, as the user gave it. Not empty; at most 100 characters.' },
            },
            required: ['itemId', 'name'],
            additionalProperties: false,
          },
          description: `1 to ${MAX_TITLES} renames: each item's handle and its new name.`,
        },
      },
      required: ['renames'],
      additionalProperties: false,
    },
  },
  check: ({ renames }) => {
    if (renames.length < 1 || renames.length > MAX_TITLES) return `renames must hold 1 to ${MAX_TITLES} renames`;
    for (const [index, { name }] of renames.entries()) {
      const problem = nameProblem(`renames[${index}].name`, name);
      if (problem) return problem;
    }
    return null;
  },
  // One card pairs each item, with its list, with its new title.
  card: ({ renames }, handles, marked) => {
    if (!marked) return null;
    const listed = listedItems(renames.map(({ itemId }) => itemId), handles);
    if ('lookUp' in listed) return listed;
    return waitFor('rename_item', { items: listed.items, texts: renames.map(({ name }) => trimmed(name) as string) });
  },
  // The item's handle comes back as `newName`, not `itemId` (issue 7 in docs/chat-known-issues.md, fixed
  // 2026-11-17). Labelled an id, Haiku took it for the item as it was and wrote "⟦I1⟧ is now called
  // free-range eggs", shown with the new name twice: 12 of 16 runs of `items-rename-en`, and still 5 of
  // 30 under a prompt line against it, since taken out. Labelled `newName`, 4 of 60; with the
  // description's sentence on `formerName` standing alone, 0 of 60 (`issue-7-after-attempt-9`). That
  // sentence is worded as measured, though `formerName` is a former name's handle, not the item's:
  // rewording it is a prompt change, to be measured again. The fields and the input use the system
  // prompt's word, "name": labelled `newTitle` and `formerTitle`, 17 of 20 failed. The list rename,
  // whose result labels no row's handle as an id, never did it (0 of 36 runs of `lists-rename-en`).
  // `formerName` matches `rename_list`'s.
  async run({ renames }, { db, handles }, raw) {
    const said = (raw as { renames: { itemId: string }[] }).renames;
    const results = [];
    for (const [index, { itemId, name }] of renames.entries()) {
      const text = trimmed(name) as string;
      const before = handles.named('item', itemId)?.name ?? null;
      const outcome = writeStatus(await renameItem(db, itemId, text));
      // The item keeps its handle and its list, and takes the title it now has, for the next reply.
      // The title it had gets a handle of its own (step 7d), so a reply can say what changed.
      let formerName: string | null = null;
      if (outcome.status === 'applied') {
        handles.item(itemId, text);
        if (before !== null) formerName = handles.former(said[index].itemId, before);
      }
      results.push({ newName: said[index].itemId, formerName, ...outcome });
    }
    return batch(results);
  },
};

export const setItemsDone: Tool<{ itemIds: string[]; done: boolean }> = {
  summary: 'Ticks items off as bought, or puts them back to buy.',
  spec: {
    name: 'set_items_done',
    strict: true,
    description:
      `Ticks 1 to ${MAX_IDS} items off as bought (\`done\`: true) or back to buy (\`done\`: false): change ` +
      'several items in one call, items of different lists too. ' +
      'Returns one result per handle: [{ itemId, itemName, status, code, message }]; ' +
      "`itemId` and `itemName` each hold the item's handle: write `itemName` in a reply to show " +
      "the item's title. Always use `itemName` to refer to the item in your reply, instead of the " +
      "user's words, because user's words may have typos. `itemId` should never be used in the " +
      'reply - it is useless for the user, ' +
      '`itemId` is only for passing to other tools.',
    inputSchema: {
      type: 'object',
      properties: {
        itemIds: { type: 'array', items: ITEM_ID, description: `1 to ${MAX_IDS} item handles from tool results.` },
        done: { type: 'boolean', description: 'true ticks the items off, false puts them back.' },
      },
      required: ['itemIds', 'done'],
      additionalProperties: false,
    },
  },
  check: ({ itemIds }) => idCount(itemIds),
  card: ({ itemIds, done }, handles, marked) =>
    marked ? itemsCard(done ? 'tick_items' : 'untick_items', itemIds, handles) : null,
  run: ({ itemIds, done }, { db }, raw) => eachItem(itemIds, raw, (itemId) => setItemDone(db, itemId, done)),
};

export const setItemsDeleted: Tool<{ itemIds: string[]; deleted: boolean }> = {
  summary: "Puts items in their list's bin, or restores them.",
  spec: {
    name: 'set_items_deleted',
    strict: true,
    description:
      `Puts 1 to ${MAX_IDS} items in their list's bin (\`deleted\`: true) or restores them ` +
      '(`deleted`: false): change several items in one call, items of different lists too. ' +
      'An item stays in the bin for 30 days. Returns one result per handle: [{ ' +
      "itemId, itemName, status, code, message }]; `itemId` and `itemName` " +
      "each hold the item's handle: write `itemName` in a reply to show the item's title. Always use " +
      "`itemName` to refer to the item in your reply, instead of the user's words, because user's " +
      'words may have typos. `itemId` ' +
      'should never be used in the reply - it is useless for the user, `itemId` is only for passing ' +
      'to other tools.',
    inputSchema: {
      type: 'object',
      properties: {
        itemIds: { type: 'array', items: ITEM_ID, description: `1 to ${MAX_IDS} item handles from tool results.` },
        deleted: { type: 'boolean', description: 'true puts the items in the bin, false restores them.' },
      },
      required: ['itemIds', 'deleted'],
      additionalProperties: false,
    },
  },
  check: ({ itemIds }) => idCount(itemIds),
  card: ({ itemIds, deleted }, handles, marked) =>
    marked ? itemsCard(deleted ? 'delete_items' : 'restore_items', itemIds, handles) : null,
  run: ({ itemIds, deleted }, { db }, raw) => eachItem(itemIds, raw, (itemId) => setItemDeleted(db, itemId, deleted)),
};

/**
 * Each item by its title in the map, with its list by its name (step 7c), or the read that gives a
 * missing one again: `list_items` for an item the map doesn't hold, or whose entry is from before its
 * list was kept; `list_lists` for a list whose entry has gone. `set_item_note`'s card names its items
 * the same way (task 49 step 4).
 */
export function listedItems(itemIds: string[], handles: HandleStore): { items: ListedItem[] } | { lookUp: string } {
  const items: ListedItem[] = [];
  for (const itemId of itemIds) {
    const item = handles.itemOf(itemId);
    if (!item) return { lookUp: 'list_items' };
    if (!item.list) return { lookUp: 'list_lists' };
    items.push({ id: item.id, name: item.name, list: item.list });
  }
  return { items };
}

/** A card listing every item of a call, or the read that would let it name one. */
function itemsCard(kind: CardKind, itemIds: string[], handles: HandleStore): Waiting {
  const listed = listedItems(itemIds, handles);
  return 'lookUp' in listed ? listed : waitFor(kind, { items: listed.items });
}

function idCount(itemIds: string[]): string | null {
  return itemIds.length < 1 || itemIds.length > MAX_IDS ? `itemIds must hold 1 to ${MAX_IDS} handles` : null;
}

/**
 * Each id's write, its result naming the item by the handle the model passed, as `itemId` and
 * `itemName` (`handleFields` in `tool/index.ts`).
 */
async function eachItem(itemIds: string[], raw: unknown, write: (itemId: string) => PromiseLike<DbResult>) {
  const said = (raw as { itemIds: string[] }).itemIds;
  const results = [];
  for (const [index, itemId] of itemIds.entries()) {
    const handle = said[index];
    results.push({ itemId: handle, itemName: handle, ...writeStatus(await write(itemId)) });
  }
  return batch(results);
}

function batch(results: { status: WriteStatus['status'] }[]): ToolOutput {
  return { content: results, wrote: results.some(({ status }) => status === 'applied') };
}
