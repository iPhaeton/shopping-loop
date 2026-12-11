import type { ToolSpec } from '../../adapters/types.ts';
import type { Waiting } from '../cards/types.ts';
import type { Db } from '../db/types.ts';
import type { HandleStore, Letter } from '../handles/types.ts';
import type { JsonSchema } from '../schema/types.ts';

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
   * Task 53: the tool's line in `find_tools`' catalogue, set on every deferred tool and on none of the
   * core (`CORE` in `tools/deferred/constants.ts`). One line, at most 100 characters, saying what the
   * tool does: no rules, no handle syntax, property names in backticks.
   */
  summary?: string;
  /**
   * Set on `ask_quarantined_model` alone (step 7b): `resolve` checks the input against the schema and
   * `check`, but swaps no handle, since the tool turns its handles into the quarantined model's row
   * numbers itself, never into names the main model's call could carry.
   */
  keepsHandles?: true;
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
   * Set on the calls that can wait for the user's tap (`cards/index.ts`): the card for this input,
   * named from the map; `null` when this input runs at once. `marked` says whether any handle in the
   * model's input is (task 56 step 2): every call that changes the user's data waits then.
   */
  card?: (input: Input, handles: HandleStore, marked: boolean) => Waiting | null;
  /**
   * Set on the two reads of a list's items, `list_items` and `find_items_by_note` (task 56 step 2): a
   * mark on the list their `listId` names does not spread to what they return (`runTool`).
   */
  listKeepsMark?: true;
  /** `raw` is the model's own input, handles and all: `add_items` echoes its titles. */
  run: (input: Input, context: ToolContext, raw: unknown) => Promise<ToolOutput>;
};

/**
 * One call to the quarantined model, as `ask_quarantined_model` makes it through the turn (step 7b,
 * design point 9): its own system prompt, the rendered rows and question, and the answer's JSON
 * schema. No tools, and no transcript beyond this one message.
 */
export type QuarantinedQuestion = { system: string; text: string; schema: JsonSchema };

/**
 * What the turn answers: the model's text, or why no call was made or none could be used. The turn
 * checks the quota and the call cap before the call, and records its cost after it.
 */
export type QuarantinedReply =
  | { text: string; stop: 'done' | 'tools' | 'refused' | 'max_tokens' }
  | { error: 'over_quota' | 'turn_limit' | 'quarantined_model_failed' };

/**
 * What every call of one turn shares: the caller's client and who they are, the turn's own counters,
 * the conversation's handles map, and the quarantined model behind the turn's accounting. `index.ts`
 * makes one per request, so a counter lasts exactly one turn; the loop hands in the map it owns and
 * the quarantined model it counts.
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
  /** The quarantined model (step 7b): only `ask_quarantined_model` calls it. */
  quarantinedModel: (question: QuarantinedQuestion) => Promise<QuarantinedReply>;
  /**
   * Task 53: the deferred tools `find_tools` has loaded in this conversation, in load order. The turn
   * owns the list and saves it in the conversation; `find_tools` adds to it.
   */
  loaded: string[];
};

/** `device` marks a device action: nothing ran here, and the loop sends the call to the app to apply. */
export type ToolOutput = { content: unknown; isError?: boolean; wrote: boolean; device?: true };
