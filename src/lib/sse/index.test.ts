import { createSseParser } from './index';
import type { SseFrame } from './types';

const encoder = new TextEncoder();

/** Feeds `bytes` in the given pieces and returns every frame the parser gave. */
function parse(pieces: Uint8Array[]): SseFrame[] {
  const frames: SseFrame[] = [];
  const parser = createSseParser((frame) => frames.push(frame));
  for (const piece of pieces) parser.push(piece);
  parser.end();
  return frames;
}

// Two frames as the `chat` function writes them, a ping between, and text whose letters take two and
// three bytes in UTF-8.
const STREAM =
  'event: text\ndata: {"delta":"Zażółć gęślą jaźń — ok"}\n\n' +
  ': ping\n\n' +
  'event: done\ndata: {"wrote":true}\n\n';

const EXPECTED: SseFrame[] = [
  { event: 'text', data: '{"delta":"Zażółć gęślą jaźń — ok"}' },
  { event: 'done', data: '{"wrote":true}' },
];

it('reads a whole stream in one chunk', () => {
  expect(parse([encoder.encode(STREAM)])).toEqual(EXPECTED);
});

it('reads the same frames however the bytes are split in two, at every position', () => {
  const bytes = encoder.encode(STREAM);
  for (let cut = 0; cut <= bytes.length; cut += 1) {
    expect(parse([bytes.slice(0, cut), bytes.slice(cut)])).toEqual(EXPECTED);
  }
});

it('reads the same frames a byte at a time, splitting every multi-byte character', () => {
  const bytes = encoder.encode(STREAM);
  expect(parse(Array.from(bytes, (byte) => Uint8Array.of(byte)))).toEqual(EXPECTED);
});

it('ignores the ping comment and gives no frame for it', () => {
  expect(parse([encoder.encode(': ping\n\n: ping\n\n')])).toEqual([]);
});

it('joins a multi-line data with newlines', () => {
  expect(parse([encoder.encode('event: text\ndata: one\ndata:two\ndata: three\n\n')])).toEqual([
    { event: 'text', data: 'one\ntwo\nthree' },
  ]);
});

it('takes CRLF and CR line ends, even with the CRLF split across chunks', () => {
  const crlf = encoder.encode('event: a\r\ndata: 1\r\n\r\n');
  for (let cut = 0; cut <= crlf.length; cut += 1) {
    expect(parse([crlf.slice(0, cut), crlf.slice(cut)])).toEqual([{ event: 'a', data: '1' }]);
  }
  expect(parse([encoder.encode('event: b\rdata: 2\r\r')])).toEqual([{ event: 'b', data: '2' }]);
});

it('names a frame with no event field `message`, and ignores other fields', () => {
  expect(parse([encoder.encode('id: 7\nretry: 100\ndata: x\n\n')])).toEqual([{ event: 'message', data: 'x' }]);
});

it('drops a frame that never got its blank line', () => {
  expect(parse([encoder.encode('event: text\ndata: {"delta":"cut off"}\n')])).toEqual([]);
});
