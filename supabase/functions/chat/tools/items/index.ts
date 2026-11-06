import type { Seen } from '../cards/types.ts';
import { decodeCursor } from '../cursor/index.ts';
import { addItem, itemPage, likePattern, listOne, renameItem, setItemDeleted, setItemDone } from '../db/index.ts';
import type { DbResult, ItemRow, MembershipRow } from '../db/types.ts';
import { badCursor } from '../lists/index.ts';
import { writeStatus } from '../outcome/index.ts';
import type { WriteStatus } from '../outcome/types.ts';
import { nullable } from '../schema/index.ts';
import { item, list, nextOf, readFailed, trimmed } from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { ITEM_ID, MAX_IDS, MAX_TITLES } from './constants.ts';

/**
 * The item tools, in the order the registry declares them.
 *
 * **Batch tools run their calls one by one, in order**, each the single-row call the app makes. A
 * refusal on one does not stop the rest; a revoked session does, by throwing `SessionRevoked` out of
 * `writeStatus`, which ends the whole turn.
 */

export const listItems: Tool<{ listId: string; bin: boolean; query: string | null; after: string | null }> = {
  spec: {
    name: 'list_items',
    strict: false,
    description:
      "Reads one list's items, 100 per page, in the order the app shows them: live items by when " +
      'they were added, oldest first; the bin (bin: true) by when each item was deleted, newest ' +
      'first. Returns { list: { id, name, role, deletedAt }, items: [{ id, title, done, createdAt, ' +
      'deletedAt }], next }; list is only on the first page. next is null on the last page; ' +
      'otherwise pass it as after to read the next page.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: { type: 'string', format: 'uuid', description: 'A list id from a tool result or the context.' },
        bin: { type: 'boolean', description: "true reads the list's bin, false its live items." },
        query: nullable(
          'Only items whose title contains this text. Ignores case but not accents: try another ' +
            'spelling if nothing matches. null reads every item.'
        ),
        after: nullable('The next value of the previous page, or null for the first page.'),
      },
      required: ['listId', 'bin', 'query', 'after'],
      additionalProperties: false,
    },
  },
  async run({ listId, bin, query, after }, { db }) {
    const stream = bin ? 'bin' : 'live';
    const keyset = after === null ? null : decodeCursor(after, stream);
    if (after !== null && !keyset) return badCursor();

    const content: Record<string, unknown> = {};
    let seen: Seen | undefined;
    if (keyset === null) {
      const one = await listOne(db, listId);
      if (one.error) return readFailed(one);
      if (!one.data) {
        return {
          content: { error: 'not_found', message: 'No list with this id is visible to the user.' },
          isError: true,
          wrote: false,
        };
      }
      const shown = list(one.data as MembershipRow);
      content.list = shown;
      seen = { lists: { [shown.id]: shown.name } };
    }

    const search = query === null ? null : trimmed(query);
    const page = await itemPage(db, listId, stream, keyset, search === null ? null : likePattern(search));
    if (page.error) return readFailed(page);

    const rows = page.data as ItemRow[];
    content.items = rows.map(item);
    content.next = nextOf(rows, stream, (row) =>
      stream === 'live' ? { at: row.created_at, id: row.id } : { at: row.deleted_at as string, id: row.id }
    );
    return { content, wrote: false, seen };
  },
};

export const addItems: Tool<{ listId: string; titles: string[] }> = {
  spec: {
    name: 'add_items',
    strict: true,
    description:
      `Adds 1 to ${MAX_TITLES} items to a list, in the order given. Returns one result per title: ` +
      '[{ title, status, itemId, code, message }].',
    inputSchema: {
      type: 'object',
      properties: {
        listId: { type: 'string', format: 'uuid', description: 'A list id from a tool result or the context.' },
        titles: {
          type: 'array',
          items: { type: 'string' },
          description: `1 to ${MAX_TITLES} titles, each as the user gave it. Not empty.`,
        },
      },
      required: ['listId', 'titles'],
      additionalProperties: false,
    },
  },
  check: ({ titles }) => {
    if (titles.length < 1 || titles.length > MAX_TITLES) return `titles must hold 1 to ${MAX_TITLES} titles`;
    return titles.some((title) => trimmed(title) === null) ? 'no title may be empty' : null;
  },
  async run({ listId, titles }, { db, newId }) {
    const results = [];
    for (const title of titles) {
      const itemId = newId();
      const text = trimmed(title) as string;
      results.push({ title: text, itemId, ...writeStatus(await addItem(db, itemId, listId, text)) });
    }
    return batch(results);
  },
};

export const renameItemTool: Tool<{ itemId: string; title: string }> = {
  spec: {
    name: 'rename_item',
    strict: true,
    description: 'Renames an item. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { ...ITEM_ID, description: 'An item id from a tool result.' },
        title: { type: 'string', description: 'The new title, as the user gave it. Not empty.' },
      },
      required: ['itemId', 'title'],
      additionalProperties: false,
    },
  },
  check: ({ title }) => (trimmed(title) === null ? 'title must not be empty' : null),
  async run({ itemId, title }, { db }) {
    const outcome = writeStatus(await renameItem(db, itemId, trimmed(title) as string));
    return { content: outcome, wrote: outcome.status === 'applied' };
  },
};

export const setItemsDone: Tool<{ itemIds: string[]; done: boolean }> = {
  spec: {
    name: 'set_items_done',
    strict: true,
    description:
      `Ticks 1 to ${MAX_IDS} items off as bought (done: true) or back to buy (done: false). Returns ` +
      'one result per id: [{ itemId, status, code, message }].',
    inputSchema: {
      type: 'object',
      properties: {
        itemIds: { type: 'array', items: ITEM_ID, description: `1 to ${MAX_IDS} item ids from tool results.` },
        done: { type: 'boolean', description: 'true ticks the items off, false puts them back.' },
      },
      required: ['itemIds', 'done'],
      additionalProperties: false,
    },
  },
  check: ({ itemIds }) => idCount(itemIds),
  run: ({ itemIds, done }, { db }) => eachItem(itemIds, (itemId) => setItemDone(db, itemId, done)),
};

export const setItemsDeleted: Tool<{ itemIds: string[]; deleted: boolean }> = {
  spec: {
    name: 'set_items_deleted',
    strict: true,
    description:
      `Puts 1 to ${MAX_IDS} items in their list's bin (deleted: true) or restores them (deleted: ` +
      'false). An item stays in the bin for 30 days. Returns one result per id: [{ itemId, status, ' +
      'code, message }].',
    inputSchema: {
      type: 'object',
      properties: {
        itemIds: { type: 'array', items: ITEM_ID, description: `1 to ${MAX_IDS} item ids from tool results.` },
        deleted: { type: 'boolean', description: 'true puts the items in the bin, false restores them.' },
      },
      required: ['itemIds', 'deleted'],
      additionalProperties: false,
    },
  },
  check: ({ itemIds }) => idCount(itemIds),
  run: ({ itemIds, deleted }, { db }) => eachItem(itemIds, (itemId) => setItemDeleted(db, itemId, deleted)),
};

function idCount(itemIds: string[]): string | null {
  return itemIds.length < 1 || itemIds.length > MAX_IDS ? `itemIds must hold 1 to ${MAX_IDS} ids` : null;
}

async function eachItem(itemIds: string[], write: (itemId: string) => PromiseLike<DbResult>) {
  const results = [];
  for (const itemId of itemIds) results.push({ itemId, ...writeStatus(await write(itemId)) });
  return batch(results);
}

function batch(results: WriteStatus[]): ToolOutput {
  return { content: results, wrote: results.some(({ status }) => status === 'applied') };
}
