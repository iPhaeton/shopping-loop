import type { ToolSpec } from '../../adapters/types.ts';
import type { Seen, Waiting } from '../cards/index.ts';
import { encodeCursor } from '../cursor/index.ts';
import type { CursorStream, Db, DbResult, ItemRow, MembershipRow } from '../db/index.ts';
import { PAGE } from '../db/index.ts';
import { writeStatus } from '../outcome/index.ts';

/**
 * One tool: what the model is told about it, a check of what `strict` cannot express, the card it
 * waits behind, and the run.
 *
 * A tool returns plain JSON for the model, and `wrote` when any write it made was `applied`, which
 * tells the app to re-read once the turn ends.
 */
export type Tool<Input = never> = {
  spec: ToolSpec;
  /** A limit the schema cannot carry: a sentence for the model, or `null` when the input is fine. */
  check?: (input: Input) => string | null;
  /**
   * Set on the six calls that wait for the user's tap (`cards/index.ts`): the card for this input, built
   * from `seen`, or the read that would fill it; `null` when this input runs at once.
   */
  card?: (input: Input, seen: Seen) => Waiting | null;
  run: (input: Input, context: ToolContext) => Promise<ToolOutput>;
};

/**
 * What every call of one turn shares: the caller's client and who they are, and the turn's own
 * counters. `index.ts` makes one per request, so a counter lasts exactly one turn.
 */
export type ToolContext = {
  db: Db;
  newId: () => string;
  userId: string;
  /** The caller's sign-in address, as `callerOf` read it: what Account shows. */
  email: string | null;
  turn: { searches: number };
};

/**
 * `device` marks a device action: nothing ran here, and the loop sends the call to the app to apply.
 * `seen` is what a read found, by the database's names, for the cards (`cards/index.ts`).
 */
export type ToolOutput = { content: unknown; isError?: boolean; wrote: boolean; device?: true; seen?: Seen };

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
