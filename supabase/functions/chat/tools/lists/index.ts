import { decodeCursor } from '../cursor/index.ts';
import {
  insertList,
  likePattern,
  listCounts,
  listPage,
  renameList,
  setListDeleted,
  type MembershipRow,
} from '../db/index.ts';
import { writeStatus } from '../outcome/index.ts';
import { nullable } from '../schema/index.ts';
import { list, nextOf, readFailed, trimmed, type Tool } from '../tool/index.ts';

/** The list tools, in the order the registry declares them. */

const LIST_ID = { type: 'string', format: 'uuid', description: 'A list id from a tool result.' } as const;

export const listLists: Tool<{ bin: boolean; query: string | null; after: string | null }> = {
  spec: {
    name: 'list_lists',
    strict: false,
    description:
      "Reads the user's lists, 100 per page, in the order the app shows them: live lists by when the " +
      'user joined, oldest first; the bin (bin: true) by when each list was deleted, newest first. ' +
      'Returns { lists: [{ id, name, role, deletedAt }], next }. next is null on the last page; ' +
      'otherwise pass it as after to read the next page. The first page of live lists also returns ' +
      'counts: { owned, total }, the live lists the user owns and is on, which the list limits count.',
    inputSchema: {
      type: 'object',
      properties: {
        bin: { type: 'boolean', description: 'true reads the bin, false the live lists.' },
        query: nullable(
          'Only lists whose name contains this text. Ignores case but not accents: try another ' +
            'spelling if nothing matches. null reads every list.'
        ),
        after: nullable('The next value of the previous page, or null for the first page.'),
      },
      required: ['bin', 'query', 'after'],
      additionalProperties: false,
    },
  },
  async run({ bin, query, after }, { db }) {
    const stream = bin ? 'bin' : 'live';
    const keyset = after === null ? null : decodeCursor(after, stream);
    if (after !== null && !keyset) return badCursor();

    const search = query === null ? null : trimmed(query);
    const page = await listPage(db, stream, keyset, search === null ? null : likePattern(search));
    if (page.error) return readFailed(page);

    const rows = page.data as MembershipRow[];
    const content: Record<string, unknown> = {
      lists: rows.map(list),
      next: nextOf(rows, stream, (row) =>
        stream === 'live'
          ? { at: row.created_at, id: row.lists.id }
          : { at: row.lists.deleted_at as string, id: row.lists.id }
      ),
    };

    if (stream === 'live' && keyset === null) {
      const counts = await listCounts(db);
      if (counts.error) return readFailed(counts);
      const [row] = (counts.data ?? []) as { owned?: number; total?: number }[];
      content.counts = { owned: row?.owned ?? 0, total: row?.total ?? 0 };
    }
    return { content, wrote: false, seen: { lists: Object.fromEntries(rows.map((row) => [row.lists.id, row.lists.name])) } };
  },
};

export const createList: Tool<{ name: string }> = {
  spec: {
    name: 'create_list',
    strict: true,
    description:
      'Creates a list the user owns. Returns { status, code, message, listId }; listId is the new ' +
      "list's id when status is applied.",
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'The name, as the user gave it. Not empty.' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  check: ({ name }) => (trimmed(name) === null ? 'name must not be empty' : null),
  async run({ name }, { db, newId }) {
    const listId = newId();
    const outcome = writeStatus(await insertList(db, listId, trimmed(name) as string));
    return { content: { ...outcome, listId }, wrote: outcome.status === 'applied' };
  },
};

export const renameListTool: Tool<{ listId: string; name: string }> = {
  spec: {
    name: 'rename_list',
    strict: true,
    description: 'Renames a list. Only its owner may. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        name: { type: 'string', description: 'The new name, as the user gave it. Not empty.' },
      },
      required: ['listId', 'name'],
      additionalProperties: false,
    },
  },
  check: ({ name }) => (trimmed(name) === null ? 'name must not be empty' : null),
  async run({ listId, name }, { db }) {
    const outcome = writeStatus(await renameList(db, listId, trimmed(name) as string));
    return { content: outcome, wrote: outcome.status === 'applied' };
  },
};

export const setListDeletedTool: Tool<{ listId: string; deleted: boolean }> = {
  spec: {
    name: 'set_list_deleted',
    strict: true,
    description:
      'Puts a list in the bin (deleted: true) or restores it from the bin (deleted: false). Only its ' +
      'owner may. A list stays in the bin for 30 days. Returns { status, code, message }.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        deleted: { type: 'boolean', description: 'true puts the list in the bin, false restores it.' },
      },
      required: ['listId', 'deleted'],
      additionalProperties: false,
    },
  },
  async run({ listId, deleted }, { db }) {
    const outcome = writeStatus(await setListDeleted(db, listId, deleted));
    return { content: outcome, wrote: outcome.status === 'applied' };
  },
};

export function badCursor() {
  return {
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned for the same bin' },
    isError: true,
    wrote: false,
  };
}
