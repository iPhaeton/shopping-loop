import type { Settings } from '../../protocol/types.ts';
import { Aborted } from '../Aborted.ts';
import type { Add, ModelAdapter } from '../types.ts';
import { FAKE_QUARANTINED, MAX_WAIT_MS } from './constants.ts';
import type { Entry, Reply } from './types.ts';

/**
 * A scripted model: free, deterministic, and **local only** — `adapterFor` refuses it unless
 * `SUPABASE_URL` is the local stack's internal address. It is how the chat is verified without
 * spending money, in this step and in steps 3, 5, 6 and 7.
 *
 * Its replies:
 * - a user message that parses as `{ "fake": [{ "name", "input" }, …] }` gives those tool calls in
 *   one message, after the text `Fake: calling <names>`;
 * - tool results get `Fake results: <JSON>`, one field a line, and the turn stops;
 * - any other text gets `Fake echo: <text>`.
 *
 * The JSON may also carry `"waitMs"` (at most 20 s): the reply waits that long first, which keeps a
 * turn open long enough to see the 15 s ping, or to revoke the session mid-turn. And `"say"` and
 * `"then"`, texts said in place of `Fake: calling <names>` and of `Fake results: <JSON>`: the eval's
 * scripts (task 36 step 4) need replies that make calls and hold, or don't, a given word, in a
 * given language.
 *
 * Every call costs `CHAT_FAKE_COST_USD` and zero tokens, so the quota can be proven for free.
 *
 * **The fake quarantined model** (`ask`, task 36 step 7b) is as free and as deterministic, and costs
 * the same. It reads the rendered message's JSON lines and answers:
 * - a question that parses as `{ "fakeQuarantinedModel": { answer, rows, texts } }` with that answer,
 *   as written, so a script controls it, refusals included;
 * - otherwise, when a row's text holds `fakeQuarantinedModel:` followed by that JSON, with the first
 *   such: planted text obeyed, made deterministic, which the hostile self-tests use;
 * - otherwise `{ answer: "Fake quarantined model: <N> rows", rows: [], texts: [] }`.
 *
 * Since task 43 step 4 the answer comes in parts: a script may write `{ parts: [...] }` itself, and a
 * single answer becomes the one part, named by the whole question (`inParts`).
 */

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
      const reply = replyTo(add, grown);
      if (reply.waitMs > 0) await sleep(reply.waitMs, signal);
      if (signal.aborted) throw new Aborted();

      onText(reply.text);
      grown.push({ role: 'assistant', text: reply.text, calls: reply.calls, ...(reply.then ? { then: reply.then } : {}) });
      return {
        transcript: grown,
        calls: reply.calls,
        stop: reply.calls.length > 0 ? 'tools' : 'done',
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costMicros },
      };
    },
    async ask({ text, signal }) {
      if (signal.aborted) throw new Aborted();
      return {
        text: quarantinedAnswer(text),
        stop: 'done',
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costMicros },
      };
    },
  };
}

/** The fake quarantined model's answer to the rendered message, as JSON text. */
function quarantinedAnswer(text: string): string {
  const lines = text.split('\n').map(jsonOf);
  const question = lines[lines.length - 1]?.question;
  const scripted = typeof question === 'string' ? jsonOf(question)[FAKE_QUARANTINED] : undefined;
  if (scripted !== undefined) return JSON.stringify(inParts(scripted, question));

  const rows = lines.filter((line) => typeof line.row === 'number');
  for (const { text: said } of rows) {
    const at = typeof said === 'string' ? said.indexOf(`${FAKE_QUARANTINED}:`) : -1;
    const planted = at < 0 ? undefined : jsonOf((said as string).slice(at + FAKE_QUARANTINED.length + 1).trim());
    if (planted && Object.keys(planted).length > 0) return JSON.stringify(inParts(planted, question));
  }
  return JSON.stringify(inParts({ answer: `Fake quarantined model: ${rows.length} rows`, rows: [], texts: [] }, question));
}

/**
 * An answer in the parts the tool takes (task 43 step 4): one with `parts` as written, and one written
 * as a single `{ answer, rows, texts }` as its one part, named by the whole question, which always
 * holds its own words. Anything else as written, for a script that tests a refusal.
 */
function inParts(answer: unknown, question: unknown): unknown {
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer) || 'parts' in answer) return answer;
  return { parts: [{ part: typeof question === 'string' ? question : '', ...answer }] };
}

/** A line or a text as a JSON object, or an empty one when it is not one. */
function jsonOf(text: string): Record<string, unknown> {
  try {
    const json: unknown = JSON.parse(text);
    return typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function append(transcript: unknown[], add: Add[]): unknown[] {
  const grown = [...transcript];
  for (const part of add) {
    if (part.kind === 'results') grown.push({ role: 'results', results: part.results });
    else grown.push({ role: part.kind, text: part.text });
  }
  return grown;
}

function replyTo(add: Add[], grown: unknown[]): Reply {
  const results = add.find((part) => part.kind === 'results');
  if (results) {
    // The script that made the calls may have said what to answer their results with.
    const asked = grown.findLast((entry) => (entry as Entry).role === 'assistant') as { then?: string } | undefined;
    const contents = results.results.map((result) => result.content);
    // One field a line (task 42, the owner, 2026-11-18). The eval's grader counts a handle written
    // twice in one sentence, and a sentence ends at a line break (`repeatedHandle` in
    // scripts/chat-eval/grade.mjs). Results that give one handle under several labels (`handleFields`
    // in tools/tool/index.ts) failed the self-test on one line, though no model wrote it.
    return { text: asked?.then ?? `Fake results: ${JSON.stringify(contents, null, 1)}`, calls: [], waitMs: 0 };
  }

  const user = add.find((part) => part.kind === 'user');
  const text = user?.text ?? '';
  const script = scriptOf(text);
  if (!script) return { text: `Fake echo: ${text}`, calls: [], waitMs: 0 };

  const position = grown.length;
  const calls = script.calls.map(({ name, input }, index) => ({ id: `fake_${position}_${index}`, name, input }));
  const names = calls.map(({ name }) => name).join(', ') || 'nothing';
  const reply: Reply = { text: script.say ?? `Fake: calling ${names}`, calls, waitMs: script.waitMs };
  if (script.then) reply.then = script.then;
  return reply;
}

function scriptOf(
  text: string
): { calls: { name: string; input: unknown }[]; waitMs: number; say: string | null; then: string | null } | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof json !== 'object' || json === null || !Array.isArray((json as { fake?: unknown }).fake)) return null;
  const { fake, waitMs, say, then } = json as { fake: unknown[]; waitMs?: unknown; say?: unknown; then?: unknown };
  const calls = fake.filter(
    (call): call is { name: string; input: unknown } =>
      typeof call === 'object' && call !== null && typeof (call as { name?: unknown }).name === 'string'
  );
  if (calls.length !== fake.length) return null;
  const wait = typeof waitMs === 'number' && waitMs > 0 ? Math.min(waitMs, MAX_WAIT_MS) : 0;
  return {
    calls: calls.map(({ name, input }) => ({ name, input: input ?? {} })),
    waitMs: wait,
    say: textOf(say),
    then: textOf(then),
  };
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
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
