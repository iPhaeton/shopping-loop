import type { ToolCall } from '../types.ts';

export type Entry =
  | { role: 'user' | 'context'; text: string }
  | { role: 'results'; results: unknown[] }
  | { role: 'assistant'; text: string; calls: ToolCall[]; then?: string };

export type Reply = { text: string; calls: ToolCall[]; waitMs: number; then?: string };
