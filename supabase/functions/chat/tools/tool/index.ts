import { encodeCursor } from '../cursor/index.ts';
import { PAGE } from '../db/constants.ts';
import type { CursorStream, DbResult, ItemRow, MembershipRow } from '../db/types.ts';
import { writeStatus } from '../outcome/index.ts';
import type { ToolOutput } from './types.ts';

/** A single write's `{ status, code, message }`, and `wrote` when it was applied. */
export async function written(result: PromiseLike<DbResult>): Promise<ToolOutput> {
  const outcome = writeStatus(await result);
  return { content: outcome, wrote: outcome.status === 'applied' };
}

/** A read the database refused or could not answer: the model sees the code and the words. */
export function readFailed({ error, status }: DbResult): ToolOutput {
  return {
    content: { error: 'read_failed', code: error?.code || null, message: error?.message ?? `status ${status}` },
    isError: true,
    wrote: false,
  };
}

export function list(row: MembershipRow) {
  return { id: row.lists.id, name: row.lists.name, role: row.role, deletedAt: row.lists.deleted_at ?? null };
}

export function item(row: ItemRow) {
  return {
    id: row.id,
    title: row.title,
    done: row.done_at !== null && row.done_at !== undefined,
    createdAt: row.created_at,
    deletedAt: row.deleted_at ?? null,
  };
}

/** `fetchLists`' rule: a full page has a next one, a short page is the last. */
export function nextOf<Row>(rows: Row[], stream: CursorStream, keyOf: (row: Row) => { at: string; id: string }) {
  return rows.length < PAGE ? null : encodeCursor(stream, keyOf(rows[rows.length - 1]));
}

/** A name or a title as the app sends it: trimmed, and never empty. */
export function trimmed(value: string): string | null {
  const text = value.trim();
  return text === '' ? null : text;
}
