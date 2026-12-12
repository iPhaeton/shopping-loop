import type { ModelAdapter, ToolCall, ToolSpec } from '../adapters/types.ts';
import type { ChatRequest, Emit } from '../protocol/types.ts';
import type { Waiting } from '../tools/cards/types.ts';
import type { ReplySwap } from '../tools/handles/ReplySwap.ts';
import type { HandleStore } from '../tools/handles/types.ts';
import type { ToolContext } from '../tools/tool/types.ts';
import type { Ran, Resolution, Resolved, Unwrapped } from '../tools/types.ts';

/** `ai_usage`, through its two service-only functions. Amounts are millionths of a US dollar. */
export type UsageStore = {
  today(userId: string): Promise<number>;
  /** Adds one call and returns today's total after it. */
  record(
    userId: string,
    call: { turn: boolean; input: number; output: number; cacheRead: number; cacheWrite: number; costMicros: number }
  ): Promise<number>;
};

/**
 * What a call gets from the turn: the conversation's map, the quarantined model behind the turn's
 * own accounting (step 7b), and the conversation's loaded tools, which `find_tools` adds to (task 53).
 */
export type TurnTools = Pick<ToolContext, 'handles' | 'quarantinedModel' | 'loaded'>;

/** `unwrap` in `tools/index.ts` (task 53): a call as the tool it names, given the tools loaded before its message. */
export type Unwrap = (call: ToolCall, loaded: readonly string[]) => Unwrapped;
/**
 * `resolve`, `cardFor` and `runTool` in `tools/index.ts`, each given the turn's map. `unloaded`: the
 * call names a deferred tool its message did not find loaded (task 57), which a refusal then says.
 */
export type Resolve = (call: ToolCall, handles: HandleStore, unloaded?: boolean) => Resolution;
export type CardFor = (resolved: Resolved, handles: HandleStore) => Waiting | null;
export type RunTool = (resolved: Resolved, turn: TurnTools) => Promise<Ran>;

/** What `runTurn` is given: the database, the adapters, the usage store and the clock, as arguments. */
export type TurnArgs = {
  adapter: ModelAdapter;
  /** The quarantined model's adapter: the same provider, `CHAT_QUARANTINED_MODEL` or the main model. */
  quarantined: ModelAdapter;
  system: string;
  tools: ToolSpec[];
  /** A `call_tool` call made into the call it names, or refused (`unwrap`, task 53): before `resolve`. */
  unwrap: Unwrap;
  /** A call's input made real against the map, or why it cannot run (`resolve`). */
  resolve: Resolve;
  /** A resolved call's card, the read it needs first, or `null` when it runs at once (`cardFor`). */
  cardFor: CardFor;
  runTool: RunTool;
  usage: UsageStore;
  userId: string;
  prompt: string;
  limitMicros: number;
  maxCalls: number;
  todayMicros: number;
  request: ChatRequest;
  emit: Emit;
  signal: AbortSignal;
  now: () => number;
  log: (line: string) => void;
};

/**
 * One model call's text on its way to the phone: the swap that turns its handles into names, and
 * whether a blank line must come before its first piece.
 */
export type TextStream = { swap: ReplySwap; separate: boolean };
