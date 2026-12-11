import { waitFor } from '../cards/index.ts';
import { insertList, listCounts, listPage, renameList, setListDeleted } from '../db/index.ts';
import type { Keyset, MembershipRow, Stream } from '../db/types.ts';
import type { Page } from '../handles/types.ts';
import { writeStatus } from '../outcome/index.ts';
import { QUERY_MATCHES_LETTERS, QUERY_WHOLE_NAME } from '../schema/constants.ts';
import { nullable } from '../schema/index.ts';
import { byMatch, searchNext, searchPage, strayPage } from '../search/index.ts';
import { list, listFields, nameProblem, nextOf, readFailed, trimmed, wholeMatch } from '../tool/index.ts';
import type { Tool, ToolOutput } from '../tool/types.ts';
import { AFTER, LIST_ID } from './constants.ts';

/**
 * The list tools, in the order the registry declares them. Each returns handles where it returned
 * ids and names (task 36 step 7a): the names go into the map.
 *
 * **Marks** (step 7b, design points 4 and 8): a name holding a marked handle makes `create_list` and
 * `rename_list` wait for a card showing the name as it will be written, and binning a marked list
 * waits for a card naming it. Restoring never waits.
 */

export const listLists: Tool<{ bin: boolean; query: string | null; after: Page | null }> = {
  spec: {
    name: 'list_lists',
    strict: false,
    description:
      "Reads the user's lists, 100 per page, in the order the app shows them: live lists by when the " +
      'user joined, oldest first; the bin (`bin`: true) by when each list was deleted, newest first. ' +
      'Returns { lists: [{ id, name, role, deletedAt }], next }; `id` and ' +
      "`name` each hold the list's handle: write `name` in a reply to show the list's name. " +
      '`id` should never be used in the reply - it is useless for the user, ' +
      '`id` is only for passing to ' +
      'other tools. With a `query`, `exactMatches` and `otherMatches` come in place of `lists`: the lists ' +
      'whose whole name is the query, ignoring case, and the lists whose name only contains it. One exact ' +
      'match is the list meant, whatever else matches, unless the user asks for several. ' +
      '`next` is null on the last page; otherwise pass it as `after`, with the same `query`, ' +
      'to read the next page. The first page of live lists also returns `counts`: { owned, total }, ' +
      'the live lists the user owns and is on, which the list limits count.',
    inputSchema: {
      type: 'object',
      properties: {
        bin: { type: 'boolean', description: 'true reads the bin, false the live lists.' },
        // "It never finds people." (task 53 step 9, the owner, 2026-12-08): after loading `list_members`, Haiku
        // at times searched lists for the person it meant to find with it.
        query: nullable(
          `Only lists whose name is or contains this text. ${QUERY_WHOLE_NAME} It never finds people. ` +
            'It may hold handles, each searched for ' +
            "as its text, such as ⟦A3⟧ for an answer's text. Ignores case but not " +
            `accents: try another spelling if nothing matches. ${QUERY_MATCHES_LETTERS} null reads every list.`
        ),
        after: AFTER,
      },
      required: ['bin', 'query', 'after'],
      additionalProperties: false,
    },
  },
  async run({ bin, query, after }, { db, handles }) {
    const stream = bin ? 'bin' : 'live';
    const search = query === null ? null : trimmed(query);
    if (strayPage(after, stream, search !== null)) return badCursor();

    const content: Record<string, unknown> = {};
    if (search === null) {
      const page = await listPage(db, stream, after && { at: after.at, id: after.id }, null);
      if (page.error) return readFailed(page);
      const rows = page.data as MembershipRow[];
      content.lists = rows.map((row) => list(row, handles));
      content.next = nextOf(rows, stream, (row) => keyOf(row, stream), handles);
    } else {
      const page = await searchPage<MembershipRow>(
        (part, from, limit) => listPage(db, stream, from, { text: search, part }, limit),
        after
      );
      if ('failed' in page) return readFailed(page.failed);
      const matches = byMatch(
        page.rows,
        (row) => wholeMatch(row.lists.name, search),
        (row) => list(row, handles),
        ({ id }) => handles.mark(id)
      );
      Object.assign(content, matches);
      content.next = searchNext(page, stream, (row) => keyOf(row, stream), handles);
    }

    if (stream === 'live' && after === null) {
      const counts = await listCounts(db);
      if (counts.error) return readFailed(counts);
      const [row] = (counts.data ?? []) as { owned?: number; total?: number }[];
      content.counts = { owned: row?.owned ?? 0, total: row?.total ?? 0 };
    }
    return { content, wrote: false };
  },
};

/** Where a page of a stream ends: the column `listPage` orders it by, and the list's id. */
function keyOf({ created_at, lists }: MembershipRow, stream: Stream): Keyset {
  return { at: stream === 'live' ? created_at : (lists.deleted_at as string), id: lists.id };
}

export const createList: Tool<{ name: string }> = {
  summary: 'Creates a new list the user owns.',
  spec: {
    name: 'create_list',
    strict: true,
    description:
      'Creates a list the user owns. Returns { status, code, message, listId, listName }. ' +
      "When `status` is applied, `listId` and `listName` each hold the new list's handle: " +
      "write `listName` in a reply to show the list's name. Always use `listName` to refer to the " +
      "list in your reply, instead of the user's words, because user's words may have typos. " +
      '`listId` should never be used in the ' +
      'reply - it is useless for the user, `listId` is only for passing to other tools. Otherwise ' +
      'both are null.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'The name, as the user gave it. Not empty; at most 100 characters.' },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  check: ({ name }) => nameProblem('name', name),
  card: ({ name }, _, marks) => (marks.text ? waitFor('create_list', { texts: [trimmed(name) as string] }) : null),
  async run({ name }, { db, newId, handles }) {
    const listId = newId();
    const text = trimmed(name) as string;
    const outcome = writeStatus(await insertList(db, listId, text));
    // The new list's entry takes the name as written: no read has given it yet.
    const applied = outcome.status === 'applied';
    return { content: { ...outcome, ...listFields(applied ? handles.handle('list', listId, text) : null) }, wrote: applied };
  },
};

export const renameListTool: Tool<{ listId: string; name: string }> = {
  summary: 'Renames a list.',
  spec: {
    name: 'rename_list',
    strict: true,
    description:
      'Renames a list. Only its owner may. Returns { status, code, message, formerName }. Once applied, ' +
      'the list\'s handle shows the new name and `formerName`, a handle, the name before it; otherwise `formerName` is null.',
    inputSchema: {
      type: 'object',
      properties: {
        listId: LIST_ID,
        name: { type: 'string', description: 'The new name, as the user gave it. Not empty; at most 100 characters.' },
      },
      required: ['listId', 'name'],
      additionalProperties: false,
    },
  },
  check: ({ name }) => nameProblem('name', name),
  card: ({ listId, name }, handles, marks) => {
    if (!marks.text) return null;
    const list = handles.named('list', listId);
    return list ? waitFor('rename_list', { list, texts: [trimmed(name) as string] }) : { lookUp: 'list_lists' };
  },
  async run({ listId, name }, { db, handles }, raw) {
    const text = trimmed(name) as string;
    const before = handles.named('list', listId)?.name ?? null;
    const outcome = writeStatus(await renameList(db, listId, text));
    // The list keeps its handle and takes the name it now has, for the next card or reply. The name it
    // had gets a handle of its own (step 7d), so a reply can say what changed.
    let formerName: string | null = null;
    if (outcome.status === 'applied') {
      handles.handle('list', listId, text);
      if (before !== null) formerName = handles.former((raw as { listId: string }).listId, before);
    }
    return { content: { ...outcome, formerName }, wrote: outcome.status === 'applied' };
  },
};

export const setListDeletedTool: Tool<{ listId: string; deleted: boolean }> = {
  summary: 'Puts a list in the bin, or restores it from the bin.',
  spec: {
    name: 'set_list_deleted',
    strict: true,
    description:
      'Puts a list in the bin (`deleted`: true) or restores it from the bin (`deleted`: false). Only its ' +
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
  card: ({ listId, deleted }, handles) => {
    if (!deleted || !handles.marked('list', listId)) return null;
    const list = handles.named('list', listId);
    return list ? waitFor('delete_list', { list }) : { lookUp: 'list_lists' };
  },
  async run({ listId, deleted }, { db }) {
    const outcome = writeStatus(await setListDeleted(db, listId, deleted));
    return { content: outcome, wrote: outcome.status === 'applied' };
  },
};

export function badCursor(): ToolOutput {
  return {
    content: { error: 'invalid_input', message: 'after must be a next value this tool returned for the same bin and query' },
    isError: true,
    wrote: false,
  };
}
