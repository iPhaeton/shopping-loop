import type { ToolSpec } from '../adapters/types.ts';
import { encodeCursor } from './cursor.ts';
import type { Db, DbResult, ItemRow, MembershipRow, Stream } from './db.ts';
import { PAGE } from './db.ts';

/**
 * One tool: what the model is told about it, a check of what `strict` cannot express, and the run.
 *
 * A tool returns plain JSON for the model, and `wrote` when any write it made was `applied`, which
 * tells the app to re-read once the turn ends.
 */
export type Tool<Input = never> = {
  spec: ToolSpec;
  /** A limit the schema cannot carry: a sentence for the model, or `null` when the input is fine. */
  check?: (input: Input) => string | null;
  run: (input: Input, context: ToolContext) => Promise<ToolOutput>;
};

export type ToolContext = { db: Db; newId: () => string };
export type ToolOutput = { content: unknown; isError?: boolean; wrote: boolean };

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
export function nextOf<Row>(rows: Row[], stream: Stream, keyOf: (row: Row) => { at: string; id: string }) {
  return rows.length < PAGE ? null : encodeCursor(stream, keyOf(rows[rows.length - 1]));
}

/** A name or a title as the app sends it: trimmed, and never empty. */
export function trimmed(value: string): string | null {
  const text = value.trim();
  return text === '' ? null : text;
}
