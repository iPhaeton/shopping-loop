import type { ToolSpec } from '../../adapters/types.ts';
import type { Seen, Waiting } from '../cards/types.ts';
import type { Db } from '../db/types.ts';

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
