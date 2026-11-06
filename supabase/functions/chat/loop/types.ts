import type { ToolCall } from '../adapters/types.ts';
import type { Ran } from '../tools/types.ts';

/** `ai_usage`, through its two service-only functions. Amounts are millionths of a US dollar. */
export type UsageStore = {
  today(userId: string): Promise<number>;
  /** Adds one call and returns today's total after it. */
  record(
    userId: string,
    call: { turn: boolean; input: number; output: number; cacheRead: number; cacheWrite: number; costMicros: number }
  ): Promise<number>;
};

export type RunTool = (call: ToolCall) => Promise<Ran>;
