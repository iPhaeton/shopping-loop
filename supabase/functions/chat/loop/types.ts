import type { ToolCall } from '../adapters/types.ts';
import type { Waiting } from '../tools/cards/types.ts';
import type { HandleStore } from '../tools/handles/types.ts';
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

/** `resolve`, `cardFor` and `runTool` in `tools/index.ts`, each given the turn's map. */
export type Resolve = (call: ToolCall, handles: HandleStore) => Resolution;
export type CardFor = (resolved: Resolved, handles: HandleStore) => Waiting | null;
export type RunTool = (resolved: Resolved, handles: HandleStore) => Promise<Ran>;
