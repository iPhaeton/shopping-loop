/**
 * How one model on one host takes a request, where hosts differ:
 *
 * - `context`: the per-turn context as a second text part of the user's message (`part`), or, for a
 *   host that refuses content arrays, joined into one text, context first (`joined`). Never a
 *   system message later in the conversation: hosts differ on those.
 * - `strict`: whether each function carries its tool's own `strict`, or none, for a host that
 *   rejects the field. The loop validates every input either way.
 * - `reasoningEfforts`: the `reasoning_effort` values the model takes, lowest first, or `null` when
 *   it takes none.
 * - `streamUsage`: whether to ask for usage in the stream (`stream_options`), which some hosts
 *   refuse as an unknown field.
 */
export type Form = {
  context: 'part' | 'joined';
  strict: boolean;
  reasoningEfforts: readonly string[] | null;
  streamUsage: boolean;
};

export type Block = { type: string; [key: string]: unknown };
export type CallDelta = { index?: number; id?: string | null; function?: { name?: string | null; arguments?: string | null } | null };
export type ChunkUsage = {
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  prompt_tokens_details?: { cached_tokens?: number | null } | null;
};

/** A streamed chunk, as far as this adapter reads one. */
export type Chunk = {
  choices?: Array<{
    index?: number;
    delta?: { content?: string | Block[] | null; tool_calls?: CallDelta[] | null; [field: string]: unknown } | null;
    finish_reason?: string | null;
  }> | null;
  usage?: ChunkUsage | null;
};

export type Assembled = {
  /** The assistant message, whole, as the transcript keeps it. */
  message: Record<string, unknown>;
  calls: { id: string; name: string; arguments: string }[];
  finish: string | null;
  usage: ChunkUsage | null;
};
