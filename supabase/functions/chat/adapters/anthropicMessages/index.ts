import type { Usage } from '../../usage/types.ts';
import type { JsonSchema } from '../../tools/schema/types.ts';
import type { Add, Stop, ToolCall, ToolSpec } from '../types.ts';
import { ASK_MAX_TOKENS, MAX_TOKENS, SUMMARIZED_THINKING } from './constants.ts';
import type { Block } from './types.ts';

/**
 * The pure half of the Anthropic adapter: the request it sends and what it makes of the answer. The
 * SDK half, `anthropic.ts`, only streams and maps errors. Split so Jest can check the request's
 * bytes without the network, and without loading `npm:` (from the bundled Claude API reference,
 * 2026-10-06, checked against `@anthropic-ai/sdk` 0.133.0's types).
 *
 * **The transcript is the API's own `messages`, append-only.** Nothing earlier is ever edited or
 * removed: the prompt cache matches on a prefix, and Sonnet 5.5's preserved thinking rejects a
 * replayed thinking block whose history changed.
 */

/**
 * One request. Adaptive thinking is the default with no `thinking` field, and `effort` (`low` by
 * default) skips it on most simple requests. `showThinking` (the verbose log, local only: task 53
 * step 5) adds `SUMMARIZED_THINKING`, so the log can print what the model thought; without it the
 * request's bytes are as they were. `tool_choice` stays `auto`, since forcing a tool is a
 * 400 on Sonnet 5.5. A tool is `strict` when its spec says so — the database writes, since the API
 * takes at most 20 strict tools (`ToolSpec`) — and none streams its input eagerly: inputs are small,
 * and eager streaming would give up `strict`'s guarantee.
 *
 * Two cache points. The one on the system block caches the tools and the system prompt, which every
 * chat shares, so a new chat reads them; the top-level `cache_control` caches the whole prefix up to
 * the latest message, which only the same chat's next call shares. With the top-level one alone, 68
 * of the 74 chats in task 36 step 4's first paid run (Haiku 5.5) wrote all ~7,200 prompt tokens to
 * the cache on their first call, seconds after the last chat had written the same tools and prompt.
 */
export function buildParams(args: {
  model: string;
  effort: string;
  system: string;
  tools: ToolSpec[];
  messages: unknown[];
  showThinking?: boolean;
}) {
  return {
    model: args.model,
    max_tokens: MAX_TOKENS,
    system: [{ type: 'text', text: args.system, cache_control: { type: 'ephemeral' } }],
    cache_control: { type: 'ephemeral' },
    ...(args.showThinking ? { thinking: SUMMARIZED_THINKING } : {}),
    output_config: { effort: args.effort },
    tools: args.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema,
      strict: tool.strict,
    })),
    messages: args.messages,
  };
}

/**
 * One request to the quarantined model (task 36 step 7b, design point 3): its own system prompt, one
 * user message, **no tools**, and structured output — `output_config.format`, a JSON schema, beside
 * the effort — so the answer is JSON in that shape. No cache point: the prompt is short, and each
 * question is new. Checked against `@anthropic-ai/sdk` 0.133.0's `OutputConfig` (`format`:
 * `{ type: 'json_schema', schema }`); Haiku 5.5 takes structured output with adaptive thinking.
 */
export function buildAskParams(args: { model: string; effort: string; system: string; text: string; schema: JsonSchema }) {
  return {
    model: args.model,
    max_tokens: ASK_MAX_TOKENS,
    system: args.system,
    output_config: { effort: args.effort, format: { type: 'json_schema', schema: args.schema } },
    messages: [{ role: 'user', content: args.text }],
  };
}

/**
 * The text of an answer's thinking blocks, in order, empty ones left out: Haiku 5.5 fills them only
 * when the request asked for `SUMMARIZED_THINKING` (task 53 step 5).
 */
export function thinkingOf(content: Block[]): string[] {
  return content.flatMap((block) =>
    block.type === 'thinking' && typeof block.thinking === 'string' && block.thinking !== '' ? [block.thinking] : []
  );
}

/** The answer's text: its text blocks joined, thinking left out. */
export function answerText(content: Block[]): string {
  return content
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('');
}

/**
 * `add` as messages. The context goes in a mid-conversation `system` message right after the user's,
 * which Sonnet 5.5 accepts without a beta header: such a message must follow a user message and be
 * followed by the assistant's turn or be last, which this order always gives. Results of parallel
 * calls go back in **one** user message. A user message after a turn cut short lands after a
 * results message, and the API joins consecutive user messages.
 */
export function appendAdd(transcript: unknown[], add: Add[]): unknown[] {
  const messages = [...transcript];
  for (const part of add) {
    if (part.kind === 'user') messages.push({ role: 'user', content: part.text });
    else if (part.kind === 'context') messages.push({ role: 'system', content: part.text });
    else {
      messages.push({
        role: 'user',
        content: part.results.map((result) => ({
          type: 'tool_result',
          tool_use_id: result.callId,
          content: JSON.stringify(result.content),
          is_error: result.isError,
        })),
      });
    }
  }
  return messages;
}

/** Read before `content`: a refusal's content is empty or a partial to discard. */
export function stopOf(stopReason: string | null): { stop: Stop; known: boolean } {
  switch (stopReason) {
    case 'refusal':
      return { stop: 'refused', known: true };
    case 'tool_use':
      return { stop: 'tools', known: true };
    case 'end_turn':
      return { stop: 'done', known: true };
    case 'max_tokens':
      return { stop: 'max_tokens', known: true };
    default:
      return { stop: 'done', known: false };
  }
}

/**
 * The transcript after an answer, and the calls to run.
 *
 * - **A refusal** appends nothing: the partial output is discarded, as the API docs say to.
 * - **Anything else** appends `content` unchanged, thinking blocks included.
 * - **A `max_tokens` stop that holds `tool_use` blocks** also gets a results message saying none
 *   ran, so the transcript stays valid: every `tool_use` needs its `tool_result`.
 */
export function afterAnswer(messages: unknown[], content: Block[], stop: Stop) {
  if (stop === 'refused') return { transcript: messages, calls: [] as ToolCall[] };

  const transcript = [...messages, { role: 'assistant', content }];
  const uses = content.filter((block) => block.type === 'tool_use');
  if (stop === 'tools') {
    return {
      transcript,
      calls: uses.map((block) => ({ id: block.id as string, name: block.name as string, input: block.input })),
    };
  }
  if (uses.length > 0) {
    return {
      transcript: appendAdd(transcript, [
        {
          kind: 'results',
          results: uses.map((block) => ({
            callId: block.id as string,
            content: { error: 'not_run', message: 'The reply was cut off before this call ran.' },
            isError: true,
          })),
        },
      ]),
      calls: [] as ToolCall[],
    };
  }
  return { transcript, calls: [] as ToolCall[] };
}

export function usageOf(usage: {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}): Usage {
  return {
    input: usage.input_tokens,
    output: usage.output_tokens,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    cacheWrite: usage.cache_creation_input_tokens ?? 0,
  };
}

/**
 * The shape the API needs, checked before a request is spent on a transcript the app sent back: a
 * list of messages, each with a known role and string or block content, starting with the user.
 * Anything subtler is the API's to refuse (`invalid_request`).
 */
export function validateTranscript(transcript: unknown): boolean {
  if (!Array.isArray(transcript)) return false;
  return transcript.every((message, index) => {
    if (typeof message !== 'object' || message === null) return false;
    const { role, content } = message as Record<string, unknown>;
    if (index === 0 && role !== 'user') return false;
    if (role !== 'user' && role !== 'assistant' && role !== 'system') return false;
    return (
      typeof content === 'string' ||
      (Array.isArray(content) && content.every((block) => typeof block === 'object' && block !== null))
    );
  });
}
