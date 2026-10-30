/**
 * Server-sent events, parsed from the bytes as they arrive (task 36): the `chat` function's stream,
 * read by `chatApi.ts`. Pure, so a suite can cut the stream anywhere.
 *
 * A chunk may end anywhere — mid-line, mid-field, or inside a character that takes several bytes in
 * UTF-8 (`ł`, `ж`) — so the bytes go through one streaming `TextDecoder`, and a line is only read once
 * its end has arrived. Expo's runtime supplies the decoder on iOS and Android.
 *
 * What it reads is what the function writes (`supabase/functions/chat/sse.ts`), and the parts of the
 * format around it: `event:` names the frame, every `data:` line adds a line to its data, a blank line
 * ends it, and a line starting with `:` is a comment — the function's 15 s `: ping`. `id:`, `retry:`
 * and anything else are ignored. A frame with no `data:` line is dropped, as a browser drops one.
 */
export type SseFrame = { event: string; data: string };

export type SseParser = {
  /** The next bytes, or text already decoded. */
  push: (chunk: Uint8Array | string) => void;
  /** The stream ended. A frame that never got its blank line is dropped. */
  end: () => void;
};

export function createSseParser(onFrame: (frame: SseFrame) => void): SseParser {
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let event = '';
  let data: string[] = [];
  // A `\r` at a chunk's end may be the first half of a `\r\n`.
  let afterCarriageReturn = false;

  const dispatch = () => {
    if (data.length > 0) onFrame({ event: event || 'message', data: data.join('\n') });
    event = '';
    data = [];
  };

  const line = (text: string) => {
    if (text === '') return dispatch();
    if (text.startsWith(':')) return;
    const colon = text.indexOf(':');
    const field = colon === -1 ? text : text.slice(0, colon);
    let value = colon === -1 ? '' : text.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
  };

  const take = (text: string) => {
    if (text === '') return;
    if (afterCarriageReturn && text.startsWith('\n')) text = text.slice(1);
    afterCarriageReturn = false;
    buffer += text;
    for (;;) {
      const end = buffer.search(/\r\n|\r|\n/);
      if (end === -1) return;
      const breakLength = buffer.startsWith('\r\n', end) ? 2 : 1;
      // A lone `\r` as the last character: its `\n` may be in the next chunk.
      if (buffer[end] === '\r' && breakLength === 1 && end === buffer.length - 1) {
        afterCarriageReturn = true;
      }
      const row = buffer.slice(0, end);
      buffer = buffer.slice(end + breakLength);
      line(row);
    }
  };

  return {
    push: (chunk) => take(typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true })),
    end: () => {
      take(decoder.decode());
      buffer = '';
      event = '';
      data = [];
    },
  };
}
