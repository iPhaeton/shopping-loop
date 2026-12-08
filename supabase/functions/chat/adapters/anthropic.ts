import Anthropic from 'npm:@anthropic-ai/sdk@0.133.0';

import type { Settings } from '../protocol/types.ts';
import { costMicros, priceOf } from '../usage/index.ts';
import {
  afterAnswer,
  answerText,
  appendAdd,
  buildAskParams,
  buildParams,
  stopOf,
  thinkingOf,
  usageOf,
  validateTranscript,
} from './anthropicMessages/index.ts';
import type { Block } from './anthropicMessages/types.ts';
import { Aborted } from './Aborted.ts';
import { ModelFailure } from './ModelFailure.ts';
import type { ModelAdapter } from './types.ts';
import { verboseOn } from './verbose/index.ts';

/**
 * Claude on Anthropic's own API (D1): the SDK half of the adapter. What it sends and what it makes
 * of the answer is `anthropicMessages/index.ts`; this file streams and maps errors.
 *
 * The key is `CHAT_ANTHROPIC_API_KEY`, passed explicitly so the SDK's default lookup never applies.
 * It belongs to a dedicated workspace with its own spend limit, and never to a file in the repo.
 *
 * No server-side fallbacks: on Sonnet 5.5 they retry only `cyber` and `frontier_llm` declines, which
 * these tools cannot reach. A refusal ends the turn with a fixed sentence.
 */
export function anthropicAdapter(settings: Settings): ModelAdapter {
  const id = `anthropic:${settings.model}`;
  // `adapterFor` checked both before calling this.
  const price = priceOf(id)!;
  const client = new Anthropic({ apiKey: settings.anthropicKey!, maxRetries: 2, timeout: 60_000 });

  return {
    id,
    append: appendAdd,
    validateTranscript,
    async call({ system, tools, transcript, add, onText, signal }) {
      const messages = appendAdd(transcript, add);
      // The verbose log prints the model's thinking, so only then does the request ask to see it.
      const showThinking = verboseOn(settings);
      const params = buildParams({ model: settings.model, effort: settings.effort, system, tools, messages, showThinking });

      let message: Anthropic.Message;
      try {
        const stream = client.messages.stream(params as unknown as Anthropic.MessageStreamParams, { signal });
        // On Sonnet 5.5, longer notes between tool calls come back as `thinking` blocks, empty under
        // the default display. Only `text` reaches the user.
        stream.on('text', (delta) => onText(delta));
        message = await stream.finalMessage();
      } catch (error) {
        throw failureOf(error, signal);
      }

      const { stop, known } = stopOf(message.stop_reason);
      if (!known) console.log(`chat anthropic: stop_reason ${message.stop_reason} read as done`);
      const usage = usageOf(message.usage);
      const content = message.content as unknown as Block[];
      return {
        ...afterAnswer(messages, content, stop),
        stop,
        usage: { ...usage, costMicros: costMicros(price, usage) },
        ...(showThinking ? { thinking: thinkingOf(content) } : {}),
      };
    },
    // The quarantined model (task 36 step 7b): streamed for the timeout's sake, but nothing is sent on.
    async ask({ system, text, schema, signal }) {
      const params = buildAskParams({ model: settings.model, effort: settings.effort, system, text, schema });
      let message: Anthropic.Message;
      try {
        message = await client.messages.stream(params as unknown as Anthropic.MessageStreamParams, { signal }).finalMessage();
      } catch (error) {
        throw failureOf(error, signal);
      }
      const { stop } = stopOf(message.stop_reason);
      const usage = usageOf(message.usage);
      return {
        text: stop === 'refused' ? '' : answerText(message.content as unknown as { type: string }[]),
        stop,
        usage: { ...usage, costMicros: costMicros(price, usage) },
      };
    },
  };
}

/**
 * The SDK's typed errors decide the code, never their text. Rate limits, overload and 5xx were
 * already retried twice.
 *
 * A refused request (400, 422) also logs the API's own error type and message, which describe the
 * request's shape — "Schema is too complex for compilation" — rather than anything the user wrote,
 * and the request id. Without them a 400 reads only as `invalid_request`.
 */
function failureOf(error: unknown, signal: AbortSignal): Error {
  if (error instanceof Anthropic.APIUserAbortError || signal.aborted) return new Aborted();
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.UnprocessableEntityError) {
    const detail = (error.error as { error?: { message?: unknown } } | undefined)?.error?.message;
    const words = typeof detail === 'string' ? detail.slice(0, 300) : 'no message';
    console.error(`chat anthropic: ${error.status} ${error.type ?? error.name}: ${words} (request ${error.requestID ?? '?'})`);
  } else if (error instanceof Anthropic.APIError) {
    console.error(`chat anthropic: ${error.status ?? 'no status'} ${error.name}`);
  } else {
    console.error(`chat anthropic: ${(error as Error)?.name ?? 'error'}`);
  }

  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.NotFoundError
  ) {
    return new ModelFailure('chat_not_configured');
  }
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.UnprocessableEntityError) {
    return new ModelFailure('invalid_request');
  }
  // Rate limits, overload, 5xx, timeouts and connection errors, and anything unrecognised.
  return new ModelFailure('model_unavailable');
}
