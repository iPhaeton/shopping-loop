import type { Settings } from '../protocol.ts';
import { Aborted, type Add, type ModelAdapter, type ToolCall } from './types.ts';

/**
 * A scripted model: free, deterministic, and **local only** — `adapterFor` refuses it unless
 * `SUPABASE_URL` is the local stack's internal address. It is how the chat is verified without
 * spending money, in this step and in steps 3, 5, 6 and 7.
 *
 * Its replies:
 * - a user message that parses as `{ "fake": [{ "name", "input" }, …] }` gives those tool calls in
 *   one message, after the text `Fake: calling <names>`;
 * - tool results get `Fake results: <JSON>`, and the turn stops;
 * - any other text gets `Fake echo: <text>`.
 *
 * The JSON may also carry `"waitMs"` (at most 20 s): the reply waits that long first, which keeps a
 * turn open long enough to see the 15 s ping, or to revoke the session mid-turn.
 *
 * Every call costs `CHAT_FAKE_COST_USD` and zero tokens, so the quota can be proven for free.
 */
type Entry =
  | { role: 'user' | 'context'; text: string }
  | { role: 'results'; results: unknown[] }
  | { role: 'assistant'; text: string; calls: ToolCall[] };

const MAX_WAIT_MS = 20_000;

export function fakeAdapter(
  settings: Settings,
  sleep: (ms: number, signal: AbortSignal) => Promise<void> = wait
): ModelAdapter {
  const costMicros = Math.round(settings.fakeCostUsd * 1_000_000);

  return {
    id: 'fake:scripted',
    append,
    validateTranscript: (transcript) => Array.isArray(transcript) && transcript.every(isEntry),
    async call({ transcript, add, onText, signal }) {
      const grown = append(transcript, add);
      const reply = replyTo(add, grown.length);
      if (reply.waitMs > 0) await sleep(reply.waitMs, signal);
      if (signal.aborted) throw new Aborted();

      onText(reply.text);
      grown.push({ role: 'assistant', text: reply.text, calls: reply.calls });
      return {
        transcript: grown,
        calls: reply.calls,
        stop: reply.calls.length > 0 ? 'tools' : 'done',
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costMicros },
      };
    },
  };
}

function append(transcript: unknown[], add: Add[]): unknown[] {
  const grown = [...transcript];
  for (const part of add) {
    if (part.kind === 'results') grown.push({ role: 'results', results: part.results });
    else grown.push({ role: part.kind, text: part.text });
  }
  return grown;
}

function replyTo(add: Add[], position: number): { text: string; calls: ToolCall[]; waitMs: number } {
  const results = add.find((part) => part.kind === 'results');
  if (results) {
    const contents = results.results.map((result) => result.content);
    return { text: `Fake results: ${JSON.stringify(contents)}`, calls: [], waitMs: 0 };
  }

  const user = add.find((part) => part.kind === 'user');
  const text = user?.text ?? '';
  const script = scriptOf(text);
  if (!script) return { text: `Fake echo: ${text}`, calls: [], waitMs: 0 };

  const calls = script.calls.map(({ name, input }, index) => ({ id: `fake_${position}_${index}`, name, input }));
  const names = calls.map(({ name }) => name).join(', ') || 'nothing';
  return { text: `Fake: calling ${names}`, calls, waitMs: script.waitMs };
}

function scriptOf(text: string): { calls: { name: string; input: unknown }[]; waitMs: number } | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof json !== 'object' || json === null || !Array.isArray((json as { fake?: unknown }).fake)) return null;
  const { fake, waitMs } = json as { fake: unknown[]; waitMs?: unknown };
  const calls = fake.filter(
    (call): call is { name: string; input: unknown } =>
      typeof call === 'object' && call !== null && typeof (call as { name?: unknown }).name === 'string'
  );
  if (calls.length !== fake.length) return null;
  const wait = typeof waitMs === 'number' && waitMs > 0 ? Math.min(waitMs, MAX_WAIT_MS) : 0;
  return { calls: calls.map(({ name, input }) => ({ name, input: input ?? {} })), waitMs: wait };
}

function isEntry(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { role } = value as { role?: unknown };
  return role === 'user' || role === 'context' || role === 'results' || role === 'assistant';
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });
}
