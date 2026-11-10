import type { ToolCall } from '../adapters/types.ts';
import type { Waiting } from '../tools/cards/types.ts';
import type { HandleStore } from '../tools/handles/types.ts';
import type { ToolContext } from '../tools/tool/types.ts';
import type { Ran, Resolution, Resolved } from '../tools/types.ts';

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
 * What a call gets from the turn: the conversation's map, and the quarantined model behind the turn's
 * own accounting (step 7b).
 */
export type TurnTools = Pick<ToolContext, 'handles' | 'quarantinedModel'>;

/** `resolve`, `cardFor` and `runTool` in `tools/index.ts`, each given the turn's map. */
export type Resolve = (call: ToolCall, handles: HandleStore) => Resolution;
export type CardFor = (resolved: Resolved, handles: HandleStore) => Waiting | null;
export type RunTool = (resolved: Resolved, turn: TurnTools) => Promise<Ran>;
