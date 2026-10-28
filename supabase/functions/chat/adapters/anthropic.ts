import Anthropic from 'npm:@anthropic-ai/sdk@0.133.0';

import type { Settings } from '../protocol.ts';
import { costMicros, priceOf } from '../usage.ts';
import { afterAnswer, appendAdd, buildParams, stopOf, usageOf, validateTranscript } from './anthropicMessages.ts';
import { Aborted, ModelFailure, type ModelAdapter } from './types.ts';

/**
 * Claude on Anthropic's own API (D1): the SDK half of the adapter. What it sends and what it makes
 * of the answer is `anthropicMessages.ts`; this file streams and maps errors.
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
      const params = buildParams({ model: settings.model, effort: settings.effort, system, tools, messages });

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
      return {
        ...afterAnswer(messages, message.content as unknown as { type: string }[], stop),
        stop,
        usage: { ...usage, costMicros: costMicros(price, usage) },
      };
    },
  };
}

/** The SDK's typed errors, never their text. Rate limits, overload and 5xx were already retried twice. */
function failureOf(error: unknown, signal: AbortSignal): Error {
  if (error instanceof Anthropic.APIUserAbortError || signal.aborted) return new Aborted();
  if (error instanceof Anthropic.APIError) console.error(`chat anthropic: ${error.status ?? 'no status'} ${error.name}`);
  else console.error(`chat anthropic: ${(error as Error)?.name ?? 'error'}`);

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
