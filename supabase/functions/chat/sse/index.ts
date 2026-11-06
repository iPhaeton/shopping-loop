import type { ChatEvent, Emit } from '../protocol/index.ts';

/**
 * The response body of an accepted request: server-sent events, one frame per `ChatEvent`, and a
 * comment every `pingMs` so that no proxy between here and the phone closes an idle connection while
 * a tool or the model is working.
 *
 * **A client that goes away stops the turn.** The runtime cancels the stream when the connection
 * closes, and a frame that can no longer be written is the same signal: either aborts the signal
 * `run` was given, which the loop checks before its next model call. Writes already made stay made.
 */
const encoder = new TextEncoder();

export const PING = encoder.encode(': ping\n\n');

export function frame(event: ChatEvent): Uint8Array {
  return encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
}

export function eventStream(
  run: (emit: Emit, signal: AbortSignal) => Promise<void>,
  { pingMs = 15_000 }: { pingMs?: number } = {}
): ReadableStream<Uint8Array> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const stop = () => {
    closed = true;
    clearInterval(timer);
    abort.abort();
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (bytes: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(bytes);
        } catch {
          stop();
        }
      };

      timer = setInterval(() => write(PING), pingMs);

      // Not awaited: `start` must return for the stream to begin flowing.
      run((event) => write(frame(event)), abort.signal)
        .catch((error) => console.error(`chat stream: ${(error as Error)?.name ?? 'error'}`))
        .finally(() => {
          clearInterval(timer);
          if (closed) return;
          closed = true;
          try {
            controller.close();
          } catch {
            // Already cancelled.
          }
        });
    },
    cancel() {
      stop();
    },
  });
}
