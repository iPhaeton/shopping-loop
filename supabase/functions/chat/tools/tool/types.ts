import type { ToolSpec } from '../../adapters/types.ts';
import type { Waiting } from '../cards/types.ts';
import type { Db } from '../db/types.ts';
import type { HandleStore, Letter } from '../handles/types.ts';

/**
 * One tool: what the model is told about it, a check of what `strict` cannot express, the card it
 * waits behind, and the run.
 *
 * A tool takes real ids and real text, as the app's own calls do: `resolve` (`tools/index.ts`) has
 * turned the model's handles into them (task 36 step 7a). It returns plain JSON for the model, which
 * carries handles and no text anyone typed, and `wrote` when any write it made was `applied`, which
 * tells the app to re-read once the turn ends.
 */
export type Tool<Input = never> = {
  spec: ToolSpec;
  /**
   * A limit the schema cannot carry, on the input after the swap: a sentence for the model, or `null`
   * when the input is fine.
   */
  check?: (input: Input) => string | null;
  /**
   * The read that gives a handle of a letter again, where it is not that letter's usual one
   * (`READ_WITH` in `tools/handles/constants.ts`): `look_up_first` names it.
   */
  lookUp?: Partial<Record<Letter, string>>;
  /**
   * Set on the six calls that wait for the user's tap (`cards/index.ts`): the card for this input,
   * named from the map; `null` when this input runs at once.
   */
  card?: (input: Input, handles: HandleStore) => Waiting | null;
  /** `raw` is the model's own input, handles and all: `add_items` echoes its titles. */
  run: (input: Input, context: ToolContext, raw: unknown) => Promise<ToolOutput>;
};

/**
 * What every call of one turn shares: the caller's client and who they are, the turn's own counters,
 * and the conversation's handles map. `index.ts` makes one per request, so a counter lasts exactly
 * one turn; the loop hands in the map it owns.
 */
export type ToolContext = {
  db: Db;
  newId: () => string;
  userId: string;
  /** The caller's sign-in address, as `callerOf` read it: what Account shows. */
  email: string | null;
  turn: { searches: number };
  /** Mints or reuses a handle for every row a tool returns (design point 2). */
  handles: HandleStore;
};

/** `device` marks a device action: nothing ran here, and the loop sends the call to the app to apply. */
export type ToolOutput = { content: unknown; isError?: boolean; wrote: boolean; device?: true };
