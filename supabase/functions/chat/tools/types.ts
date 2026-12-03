import type { ToolCall } from '../adapters/types.ts';
import type { ToolResult } from '../protocol/types.ts';

/** A device action for the app to apply, as the `action` event carries it: its arguments resolved. */
export type DeviceAction = { id: string; name: string; args: unknown };

/** One call's result, whether it wrote, and its device action. */
export type Ran = { result: ToolResult; wrote: boolean; action?: DeviceAction };

/**
 * A call after `resolve`: its input with every handle turned into a real id or a name, ready for its
 * card and its run; or why it cannot run, as the result the model reads. `invalid` marks a call the
 * model got wrong — no such tool, or an input refused — which its `status` event says. `markedText`
 * (step 7b) says whether a text argument held a marked handle, which can make its card wait.
 */
export type Resolution =
  | { ok: true; call: ToolCall; input: unknown; markedText: boolean }
  | { ok: false; call: ToolCall; content: unknown; isError: boolean; invalid: boolean };

export type Resolved = Extract<Resolution, { ok: true }>;

/**
 * A call as the tool it names (`unwrap`, task 53): a `call_tool` call made into a call of the tool it
 * names, under the same id, any other call as it came; or why it cannot be, as a refused `Resolution`.
 */
export type Unwrapped = { ok: true; call: ToolCall } | Extract<Resolution, { ok: false }>;

/** Why `resolve` refused a call: the content the model reads, and whether the call was the model's mistake. */
export type Refusal = { content: unknown; isError: boolean; invalid: boolean };
