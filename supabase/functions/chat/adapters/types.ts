import type { FailureCode, Settings } from '../protocol.ts';
import type { JsonSchema } from '../tools/schema.ts';
import { priceOf } from '../usage.ts';

/**
 * The one thing the loop talks to: a model behind some provider's API. The provider and the model
 * are server settings (`CHAT_PROVIDER`, `CHAT_MODEL`), so changing the model is a secret and a
 * restart, and a new provider is one adapter file, its prices in `usage.ts`, and a case below.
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
export type ToolResult = { callId: string; content: unknown; isError: boolean };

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
  }): Promise<{ transcript: unknown[]; calls: ToolCall[]; stop: Stop; usage: CallUsage }>;
  /**
   * Appends `add` without calling the model: the results of a turn cut short by the quota or the
   * call cap, which must still answer the calls they belong to.
   */
  append(transcript: unknown[], add: Add[]): unknown[];
  validateTranscript(transcript: unknown): boolean;
}

/** A model call that failed for a reason the app can be told, as a `FAILURES` code. */
export class ModelFailure extends Error {
  constructor(readonly code: Extract<FailureCode, 'model_unavailable' | 'chat_not_configured' | 'invalid_request'>) {
    super(code);
  }
}

/** The request's signal fired: the client is gone, and nothing more is spent. */
export class Aborted extends Error {
  constructor() {
    super('aborted');
  }
}

/** The address the local stack's edge runtime gives its functions (CLI 2.116.0). */
export const LOCAL_SUPABASE_URL = 'http://kong:8000';

export type AdapterFactory = (settings: Settings) => ModelAdapter;

/**
 * The adapter the settings name, or `null` when they name none that can run here: an unknown
 * provider, a model with no price, a missing key, or the fake anywhere but the local stack. The
 * factories come from `index.ts`, so this module never imports a provider's SDK.
 */
export function adapterFor(
  settings: Settings,
  factories: Record<string, AdapterFactory>
): ModelAdapter | null {
  switch (settings.provider) {
    case 'anthropic':
      if (!settings.anthropicKey || !priceOf(`anthropic:${settings.model}`)) return null;
      break;
    case 'fake':
      if (settings.supabaseUrl !== LOCAL_SUPABASE_URL) return null;
      break;
    default:
      return null;
  }
  const factory = Object.hasOwn(factories, settings.provider) ? factories[settings.provider] : null;
  return factory ? factory(settings) : null;
}
