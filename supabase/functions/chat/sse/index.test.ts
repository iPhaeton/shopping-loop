import type { Emit } from '../protocol/types.ts';
import { eventStream, frame } from './index.ts';

const decoder = new TextDecoder();

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  let text = '';
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += decoder.decode(value);
  }
}

describe('frame', () => {
  it('is one event line, one data line of JSON, and a blank line', () => {
    expect(decoder.decode(frame({ type: 'text', data: { delta: 'Hi\nthere' } }))).toBe(
      'event: text\ndata: {"delta":"Hi\\nthere"}\n\n'
    );
  });
});

describe('eventStream', () => {
  afterEach(() => jest.useRealTimers());

  it('writes what the turn emits, then closes', async () => {
    const stream = eventStream(async (emit) => {
      emit({ type: 'status', data: { tool: 'list_lists' } });
      emit({ type: 'error', data: { code: 'turn_limit', message: 'm' } });
    });
    expect(await readAll(stream)).toBe(
      'event: status\ndata: {"tool":"list_lists"}\n\nevent: error\ndata: {"code":"turn_limit","message":"m"}\n\n'
    );
  });

  it('pings every 15 s while the turn is working', async () => {
    jest.useFakeTimers();
    let finish = () => {};
    const stream = eventStream(() => new Promise<void>((resolve) => (finish = resolve)));
    const reader = stream.getReader();

    jest.advanceTimersByTime(14_999);
    jest.advanceTimersByTime(1);
    expect(decoder.decode((await reader.read()).value)).toBe(': ping\n\n');
    jest.advanceTimersByTime(15_000);
    expect(decoder.decode((await reader.read()).value)).toBe(': ping\n\n');

    finish();
    expect((await reader.read()).done).toBe(true);
  });

  it('aborts the turn when the client goes away', async () => {
    let signal: AbortSignal | undefined;
    let emit: Emit = () => {};
    const stream = eventStream(
      (write, turnSignal) =>
        new Promise<void>((resolve) => {
          signal = turnSignal;
          emit = write;
          turnSignal.addEventListener('abort', () => resolve());
        })
    );

    await stream.cancel();
    expect(signal?.aborted).toBe(true);
    // A frame after the client left is dropped, not thrown.
    expect(() => emit({ type: 'text', data: { delta: 'late' } })).not.toThrow();
  });
});
