import type { Effort, Settings } from '../../protocol/index.ts';
import type { Usage } from '../../usage/index.ts';
import type { Add, Stop, ToolCall, ToolSpec } from '../types.ts';

/**
 * The pure half of the OpenAI-compatible adapter: the chat-completions API that nearly every
 * open-weight host speaks, for the model comparison of task 36 step 4 (request 4, D2). The SDK half,
 * `openai-compatible.ts`, only streams and maps errors. Split, like the Anthropic adapter, so Jest
 * can check the request's bytes without the network and without loading `npm:`.
 *
 * It implements the same `ModelAdapter`: the loop, the tools, the quota and the protocol are the
 * Anthropic adapter's, unchanged. Production stays on Anthropic (D1); the hosts below run locally,
 * for the eval only.
 *
 * **The transcript is the API's own `messages`, append-only**, without the system prompt, which is
 * put first on every request: the assistant message with its `tool_calls` whole, any reasoning field
 * the host returned kept as returned, then one `tool` message per call, in call order.
 */

export const MAX_TOKENS = 8000;

/** Where an open-weight provider's API is, and its key, or `null` when the settings lack either. */
export function hostOf(settings: Settings): { baseUrl: string; apiKey: string } | null {
  switch (settings.provider) {
    case 'mistral':
      return settings.mistralKey ? { baseUrl: 'https://api.mistral.ai/v1', apiKey: settings.mistralKey } : null;
    case 'scaleway':
      return settings.scalewayKey && settings.scalewayBaseUrl
        ? { baseUrl: settings.scalewayBaseUrl, apiKey: settings.scalewayKey }
        : null;
    default:
      return null;
  }
}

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

/**
 * Each model's form, from its host's documentation on 2026-10-28, until a run proves otherwise.
 *
 * - Mistral's request schema allows no field it does not list, and lists no `stream_options`; Mistral
 *   Small takes `reasoning_effort` `none` or `high` (docs.mistral.ai, "Reasoning").
 * - Scaleway's reasoning models take the efforts its model catalog lists; `gpt-oss-120b` can't turn
 *   reasoning off, and `qwen3-235b-a22b-instruct-2507` and `mistral-small-3.2-24b-instruct-2506`
 *   don't reason at all. The two Mistral models on Scaleway (2026-10-29) stand in for Mistral's own
 *   API, which needs a monthly plan; its row stays for when the owner takes one.
 */
export const FORMS: Record<string, Form> = {
  'mistral:mistral-small-2603': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'high'],
    streamUsage: false,
  },
  'scaleway:qwen3.5-397b-a17b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:qwen3-235b-a22b-instruct-2507': {
    context: 'part',
    strict: true,
    reasoningEfforts: null,
    streamUsage: true,
  },
  'scaleway:gemma-4-26b-a4b-it': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:gpt-oss-120b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['low', 'medium', 'high'],
    streamUsage: true,
  },
  'scaleway:mistral-small-3.2-24b-instruct-2506': {
    context: 'part',
    strict: true,
    reasoningEfforts: null,
    streamUsage: true,
  },
  'scaleway:mistral-medium-3.5-128b': {
    context: 'part',
    strict: true,
    reasoningEfforts: ['none', 'high'],
    streamUsage: true,
  },
};

const DEFAULT_FORM: Form = { context: 'part', strict: true, reasoningEfforts: null, streamUsage: true };

export function formOf(model: string): Form {
  return Object.hasOwn(FORMS, model) ? FORMS[model] : DEFAULT_FORM;
}

/**
 * The `reasoning_effort` a model is sent, or `null` for none. `low`, the stack's own effort (D1),
 * gets the lowest value the model takes, so every open model runs at its lowest setting. `medium`
 * and `high` (`x-chat-effort`) get that value where the model takes it, and the lowest otherwise.
 */
export function reasoningEffortFor(form: Form, effort: Effort): string | null {
  const efforts = form.reasoningEfforts;
  if (!efforts) return null;
  return effort !== 'low' && efforts.includes(effort) ? effort : efforts[0];
}

/**
 * One streamed request. The tools are the same neutral list, in the same order, each `strict` as
 * its spec says — the 15 database writes — so the request differs from Claude's only where the API
 * does. `tool_choice` is `auto`.
 */
export function buildParams(args: {
  model: string;
  form: Form;
  effort: Effort;
  system: string;
  tools: ToolSpec[];
  messages: unknown[];
}) {
  const { form } = args;
  const reasoning = reasoningEffortFor(form, args.effort);
  return {
    model: args.model,
    max_tokens: MAX_TOKENS,
    stream: true as const,
    ...(form.streamUsage ? { stream_options: { include_usage: true } } : {}),
    ...(reasoning ? { reasoning_effort: reasoning } : {}),
    tool_choice: 'auto' as const,
    tools: args.tools.map((tool) => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema,
        ...(form.strict ? { strict: tool.strict } : {}),
      },
    })),
    messages: [{ role: 'system', content: args.system }, ...args.messages],
  };
}

/**
 * `add` as messages. The user's message and the context that follows it become **one** user message.
 * Results become one `tool` message per call, in call order. A user message after a turn cut short
 * follows those `tool` messages, which the API takes.
 */
export function appendAdd(form: Form, transcript: unknown[], add: Add[]): unknown[] {
  const messages = [...transcript];
  for (const [index, part] of add.entries()) {
    if (part.kind === 'user') {
      const next = add[index + 1];
      messages.push(userMessage(form, part.text, next?.kind === 'context' ? next.text : null));
    } else if (part.kind === 'context') {
      if (add[index - 1]?.kind !== 'user') messages.push({ role: 'user', content: part.text });
    } else {
      for (const result of part.results) {
        messages.push({ role: 'tool', tool_call_id: result.callId, content: JSON.stringify(result.content) });
      }
    }
  }
  return messages;
}

function userMessage(form: Form, text: string, context: string | null) {
  if (context === null) return { role: 'user', content: text };
  if (form.context === 'joined') return { role: 'user', content: `${context}\n\n${text}` };
  return {
    role: 'user',
    content: [
      { type: 'text', text },
      { type: 'text', text: context },
    ],
  };
}

type Block = { type: string; [key: string]: unknown };
type CallDelta = { index?: number; id?: string | null; function?: { name?: string | null; arguments?: string | null } | null };
type ChunkUsage = {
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

/** The fields a host may stream its model's reasoning in: kept on the assistant message as returned. */
const REASONING_FIELDS = ['reasoning_content', 'reasoning'] as const;

export type Assembled = {
  /** The assistant message, whole, as the transcript keeps it. */
  message: Record<string, unknown>;
  calls: { id: string; name: string; arguments: string }[];
  finish: string | null;
  usage: ChunkUsage | null;
};

/**
 * Puts the streamed chunks back together: text goes to `onText` as it comes, tool-call fragments are
 * joined by their `index`, and reasoning fields are joined as they came. A host that streams content
 * as chunks (Mistral's thinking chunks) gets its content kept as chunks, its text ones shown.
 */
export function assembler(onText: (delta: string) => void) {
  let text = '';
  let blocks: Block[] | null = null;
  const reasoning: Record<string, string> = {};
  const calls: Assembled['calls'] = [];
  let finish: string | null = null;
  let usage: ChunkUsage | null = null;

  const addText = (delta: string) => {
    if (delta === '') return;
    onText(delta);
    if (!blocks) {
      text += delta;
      return;
    }
    const last = blocks[blocks.length - 1];
    if (last?.type === 'text') last.text = `${last.text as string}${delta}`;
    else blocks.push({ type: 'text', text: delta });
  };

  const addCall = (delta: CallDelta) => {
    const last = calls[calls.length - 1];
    let call =
      typeof delta.index === 'number'
        ? calls[delta.index]
        : delta.id && delta.id !== last?.id
          ? undefined
          : last;
    if (!call) {
      call = { id: '', name: '', arguments: '' };
      if (typeof delta.index === 'number') calls[delta.index] = call;
      else calls.push(call);
    }
    // An id or a name comes whole, sometimes repeated in every fragment; arguments come in pieces.
    if (delta.id) call.id = delta.id;
    if (delta.function?.name) call.name = delta.function.name;
    if (delta.function?.arguments) call.arguments += delta.function.arguments;
  };

  return {
    push(chunk: Chunk) {
      if (chunk.usage) usage = chunk.usage;
      for (const choice of chunk.choices ?? []) {
        if (typeof choice.index === 'number' && choice.index !== 0) continue;
        const delta = choice.delta ?? {};
        if (typeof delta.content === 'string') addText(delta.content);
        else if (Array.isArray(delta.content)) {
          blocks ??= text === '' ? [] : [{ type: 'text', text }];
          for (const block of delta.content) {
            if (block.type === 'text' && typeof block.text === 'string') addText(block.text);
            else blocks.push(block);
          }
        }
        for (const field of REASONING_FIELDS) {
          const value = delta[field];
          if (typeof value === 'string') reasoning[field] = (reasoning[field] ?? '') + value;
        }
        for (const call of delta.tool_calls ?? []) addCall(call);
        if (choice.finish_reason) finish = choice.finish_reason;
      }
    },

    result(): Assembled {
      // Dense, in order; a host that sent no id gets one, so its `tool` message can answer it.
      const made = calls.filter(Boolean).map((call, index) => ({ ...call, id: call.id || `call_${index}` }));
      const content = blocks ?? (text === '' && made.length > 0 ? null : text);
      const message: Record<string, unknown> = { role: 'assistant', content };
      if (made.length > 0) {
        message.tool_calls = made.map((call) => ({
          id: call.id,
          type: 'function',
          function: { name: call.name, arguments: call.arguments },
        }));
      }
      Object.assign(message, reasoning);
      return { message, calls: made, finish, usage };
    },
  };
}

/**
 * A call's arguments as its input. Text that does not parse is passed on as that text, which no
 * tool's schema accepts, so the loop answers it `invalid_input` and counts the call invalid. Empty
 * text is a tool with no input.
 */
export function inputOf(argumentsText: string): unknown {
  if (argumentsText.trim() === '') return {};
  try {
    return JSON.parse(argumentsText);
  } catch {
    return argumentsText;
  }
}

/**
 * `known` is false when the reason is read rather than mapped. **A `stop` that carries tool calls is
 * read as `tools`**: some hosts send it so, and the calls must run, since every call in the
 * transcript needs its result. A `tool_calls` with none is read as done.
 */
export function stopOf(finish: string | null, hasCalls: boolean): { stop: Stop; known: boolean } {
  switch (finish) {
    case 'tool_calls':
      return hasCalls ? { stop: 'tools', known: true } : { stop: 'done', known: false };
    case 'stop':
      return hasCalls ? { stop: 'tools', known: false } : { stop: 'done', known: true };
    case 'length':
      return { stop: 'max_tokens', known: true };
    case 'content_filter':
      return { stop: 'refused', known: true };
    default:
      return { stop: hasCalls ? 'tools' : 'done', known: false };
  }
}

/**
 * The transcript after an answer, and the calls to run: the Anthropic adapter's rules.
 *
 * - **A refusal** appends nothing: its partial output is discarded.
 * - **Anything else** appends the assistant message whole.
 * - **A `max_tokens` stop that holds tool calls** also gets a `tool` message per call saying none ran,
 *   so the transcript stays valid.
 */
export function afterAnswer(messages: unknown[], answer: Assembled, stop: Stop) {
  if (stop === 'refused') return { transcript: messages, calls: [] as ToolCall[] };

  const transcript = [...messages, answer.message];
  const calls: ToolCall[] = answer.calls.map((call) => ({ id: call.id, name: call.name, input: inputOf(call.arguments) }));
  if (stop === 'tools') return { transcript, calls };
  if (calls.length > 0) {
    const notRun = { error: 'not_run', message: 'The reply was cut off before this call ran.' };
    return {
      transcript: [
        ...transcript,
        ...calls.map((call) => ({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(notRun) })),
      ],
      calls: [] as ToolCall[],
    };
  }
  return { transcript, calls: [] as ToolCall[] };
}

/**
 * `prompt_tokens` counts the cached ones too: those are cache reads, priced at the host's cached rate
 * (`cacheRead` in `PRICES`), and the rest is input. These hosts write no cache.
 */
export function usageOf(usage: ChunkUsage | null): Usage {
  const prompt = usage?.prompt_tokens ?? 0;
  const cached = Math.min(usage?.prompt_tokens_details?.cached_tokens ?? 0, prompt);
  return { input: prompt - cached, output: usage?.completion_tokens ?? 0, cacheRead: cached, cacheWrite: 0 };
}

/**
 * The shape the API needs, checked before a request is spent on a transcript the app sent back: a
 * list of user, assistant and tool messages, starting with the user. The system prompt is never in it.
 */
export function validateTranscript(transcript: unknown): boolean {
  if (!Array.isArray(transcript)) return false;
  return transcript.every((message, index) => {
    if (typeof message !== 'object' || message === null) return false;
    const { role } = message as Record<string, unknown>;
    if (index === 0 && role !== 'user') return false;
    return role === 'user' || role === 'assistant' || role === 'tool';
  });
}
