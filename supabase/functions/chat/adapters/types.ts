import type { Settings, ToolResult } from '../protocol/types.ts';
import type { JsonSchema } from '../tools/schema/types.ts';

/**
 * The one thing the loop talks to: a model behind some provider's API. The provider and the model
 * are server settings (`CHAT_PROVIDER`, `CHAT_MODEL`), so changing the model is a secret and a
 * restart, and a new provider is one adapter file, its prices in `usage/constants.ts`, and a case below.
 */

/**
 * A tool as every provider is told about it: neutral, before any provider's own wrapping.
 *
 * `strict` asks the provider to hold the model's input to the schema. **Only the database writes
 * are strict:** Anthropic allows at most 20 strict tools in one request (and 16 `anyOf` parameters,
 * 24 optional ones, across them), answering more with a 400. The other tools lose nothing that
 * matters, since `runTool` checks every input against its schema whatever the provider promised.
 */
export type ToolSpec = { name: string; strict: boolean; description: string; inputSchema: JsonSchema };

export type ToolCall = { id: string; name: string; input: unknown };

/** What a call appends to the transcript before the model runs. */
export type Add =
  | { kind: 'user'; text: string }
  | { kind: 'context'; text: string }
  | { kind: 'results'; results: ToolResult[] };

export type Stop = 'done' | 'tools' | 'refused' | 'max_tokens';

export type CallUsage = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  costMicros: number;
};

/**
 * What one model call gives back (`call`): the grown transcript, its tool calls, why it stopped, and its
 * cost. `thinking` is the model's thinking as text, where the adapter has it: the Anthropic adapter's
 * summaries while the verbose log is on (task 53 step 5), for that log alone.
 */
export type CallAnswer = { transcript: unknown[]; calls: ToolCall[]; stop: Stop; usage: CallUsage; thinking?: string[] };

export interface ModelAdapter {
  /** `${provider}:${model}`: what a conversation is bound to. */
  id: string;
  /**
   * Appends `add` to `transcript`, calls the model once, streams its text, and returns the grown
   * transcript. A refusal's partial output is discarded, so its transcript ends at `add`.
   */
  call(args: {
    system: string;
    tools: ToolSpec[];
    transcript: unknown[];
    add: Add[];
    onText: (delta: string) => void;
    signal: AbortSignal;
  }): Promise<CallAnswer>;
  /**
   * One call to the quarantined model (task 36 step 7b, design point 3): its own system prompt and one
   * user message, **no tools**, and the answer held to `schema` where the provider can. Its transcript
   * is its own and is thrown away. Nothing streams: the main model never reads the text, and the user
   * sees it only through an answer handle.
   */
  ask(args: {
    system: string;
    text: string;
    schema: JsonSchema;
    signal: AbortSignal;
  }): Promise<{ text: string; stop: Stop; usage: CallUsage }>;
  /**
   * Appends `add` without calling the model: the results of a turn cut short by the quota or the
   * call cap, which must still answer the calls they belong to.
   */
  append(transcript: unknown[], add: Add[]): unknown[];
  validateTranscript(transcript: unknown): boolean;
}

export type AdapterFactory = (settings: Settings) => ModelAdapter;

/** What a request asked for in its `x-chat-model` and `x-chat-effort` headers, or null for none. */
export type Override = { model: string | null; effort: string | null };

