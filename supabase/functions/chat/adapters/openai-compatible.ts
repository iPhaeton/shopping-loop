import OpenAI from 'npm:openai@7.45.1';

import type { Settings } from '../protocol/types.ts';
import { costMicros, priceOf } from '../usage/index.ts';
import { Aborted } from './Aborted.ts';
import { ModelFailure } from './ModelFailure.ts';
import {
  afterAnswer,
  answerText,
  appendAdd,
  assembler,
  buildAskParams,
  buildParams,
  formOf,
  hostOf,
  stopOf,
  usageOf,
  validateTranscript,
} from './openaiMessages/index.ts';
import type { Chunk } from './openaiMessages/types.ts';
import type { Add, ModelAdapter } from './types.ts';

/**
 * Open-weight models on hosts that speak OpenAI's chat-completions API (task 36 step 4): the SDK half
 * of the adapter. What it sends and what it makes of the answer is `openaiMessages/index.ts`; this file
 * streams and maps errors. Used for the model comparison only, on the local stack: production stays on
 * Anthropic (D1).
 *
 * The keys are `CHAT_MISTRAL_API_KEY` and `CHAT_SCALEWAY_API_KEY`, passed explicitly so the SDK's
 * default lookup (`OPENAI_API_KEY`) never applies. They belong to the owner's paid accounts, never a
 * free tier, and never to a file in the repo.
 */
export function openaiCompatibleAdapter(settings: Settings): ModelAdapter {
  const id = `${settings.provider}:${settings.model}`;
  // `adapterFor` checked the price, the key and the address before calling this.
  const price = priceOf(id)!;
  const host = hostOf(settings)!;
  const form = formOf(id);
  const client = new OpenAI({ apiKey: host.apiKey, baseURL: host.baseUrl, maxRetries: 2, timeout: 60_000 });
  const append = (transcript: unknown[], add: Add[]) => appendAdd(form, transcript, add);

  return {
    id,
    append,
    validateTranscript,
    async call({ system, tools, transcript, add, onText, signal }) {
      const messages = append(transcript, add);
      const params = buildParams({ model: settings.model, form, effort: settings.effort, system, tools, messages });

      const answer = assembler(onText);
      try {
        const stream = await client.chat.completions.create(
          params as unknown as OpenAI.ChatCompletionCreateParamsStreaming,
          { signal }
        );
        for await (const chunk of stream) answer.push(chunk as unknown as Chunk);
      } catch (error) {
        throw failureOf(error, signal, id);
      }

      const assembled = answer.result();
      const { stop, known } = stopOf(assembled.finish, assembled.calls.length > 0);
      if (!known) console.log(`chat ${id}: finish_reason ${assembled.finish} read as ${stop}`);
      // Without usage the call would count as free: say so, since the quota would not hold.
      if (!assembled.usage) console.error(`chat ${id}: no usage in the stream`);
      const usage = usageOf(assembled.usage);
      return {
        ...afterAnswer(messages, assembled, stop),
        stop,
        usage: { ...usage, costMicros: costMicros(price, usage) },
      };
    },
    // The quarantined model (task 36 step 7b), with no `response_format` on these put-aside hosts.
    async ask({ system, text, signal }) {
      const params = buildAskParams({ model: settings.model, form, effort: settings.effort, system, text });
      const answer = assembler(() => {});
      try {
        const stream = await client.chat.completions.create(
          params as unknown as OpenAI.ChatCompletionCreateParamsStreaming,
          { signal }
        );
        for await (const chunk of stream) answer.push(chunk as unknown as Chunk);
      } catch (error) {
        throw failureOf(error, signal, id);
      }
      const assembled = answer.result();
      const { stop } = stopOf(assembled.finish, false);
      const usage = usageOf(assembled.usage);
      return { text: answerText(assembled), stop, usage: { ...usage, costMicros: costMicros(price, usage) } };
    },
  };
}

/**
 * The SDK's typed errors decide the code, never their text. Rate limits, 5xx and connection errors
 * were already retried twice.
 *
 * A refused request (400, 422) also logs the model and the host's own words, which describe the
 * request's shape: it means this adapter is wrong for that host, and is fixed in `FORMS` or the
 * request, never left.
 */
function failureOf(error: unknown, signal: AbortSignal, model: string): Error {
  if (error instanceof OpenAI.APIUserAbortError || signal.aborted) return new Aborted();
  if (error instanceof OpenAI.BadRequestError || error instanceof OpenAI.UnprocessableEntityError) {
    console.error(`chat ${model}: ${error.status} ${error.type ?? error.name}: ${error.message.slice(0, 300)}`);
  } else if (error instanceof OpenAI.APIError) {
    console.error(`chat ${model}: ${error.status ?? 'no status'} ${error.name}`);
  } else {
    console.error(`chat ${model}: ${(error as Error)?.name ?? 'error'}`);
  }

  if (
    error instanceof OpenAI.AuthenticationError ||
    error instanceof OpenAI.PermissionDeniedError ||
    error instanceof OpenAI.NotFoundError
  ) {
    return new ModelFailure('chat_not_configured');
  }
  if (error instanceof OpenAI.BadRequestError || error instanceof OpenAI.UnprocessableEntityError) {
    return new ModelFailure('invalid_request');
  }
  // Rate limits, 5xx, timeouts and connection errors, and anything unrecognised.
  return new ModelFailure('model_unavailable');
}
