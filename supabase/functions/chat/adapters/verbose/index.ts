import type { Settings, ToolResult } from '../../protocol/types.ts';
import { usd } from '../../usage/index.ts';
import { Aborted } from '../Aborted.ts';
import { LOCAL_SUPABASE_URL } from '../constants.ts';
import { ModelFailure } from '../ModelFailure.ts';
import type { Add, CallUsage, ModelAdapter, Stop, ToolCall } from '../types.ts';
import {
  ANSI,
  LINE_WIDTH,
  MAX_ID_CHARS,
  MAX_VALUE_CHARS,
  ROLE_COLOURS,
  ROLE_LABELS,
  SHORT_ID_CHARS,
} from './constants.ts';
import type { ModelRole, Print } from './types.ts';

/**
 * The verbose log (task 39): what each of the turn's two models was given and what it answered,
 * printed as one readable block per model call, for a developer watching
 * `docker logs -f supabase_edge_runtime_shopping-list`.
 *
 * **The one exception to the never-log rule** (`loop/index.ts`): a block holds message text, tool
 * inputs and results, handles, and the names, titles and email addresses the quarantined model reads.
 * So it is **local only** (`verboseOn`), under the fake adapter's guard: on a cloud project, whose
 * function logs Supabase keeps, `CHAT_VERBOSE` is ignored even when set (the owner, 2026-11-13).
 *
 * It wraps an adapter rather than the loop: every exchange with a model passes through `call`,
 * `ask` or `append`, so the loop and the tools stay as they are. The main model's text and arguments
 * show handles as it wrote them, never swapped for names.
 */
export function verboseOn(settings: Settings): boolean {
  return settings.verbose && settings.supabaseUrl === LOCAL_SUPABASE_URL;
}

/**
 * `inner`, unchanged, printing a block for each exchange:
 *
 * - `call`: what the call adds (the user's message, the context block, tool results), the model's
 *   thinking where its adapter gives it (task 53 step 5), the text it streamed, each tool call it
 *   made, and how it stopped, with its tokens, cost and time;
 * - `ask`: the rows and question the quarantined model was shown, and its answer;
 * - `append`: results added to the transcript without a model call.
 *
 * A call that throws prints what it has, with the reason, and throws the same error on.
 */
export function verboseAdapter(
  inner: ModelAdapter,
  role: ModelRole,
  print: Print,
  now: () => number = Date.now
): ModelAdapter {
  // Each tool call's name by its id, so a result in a later call shows which tool it answers. One
  // adapter serves one request, so a result answering a call made before a card's pause shows its id
  // alone.
  const names = new Map<string, string>();

  return {
    id: inner.id,
    validateTranscript: (transcript) => inner.validateTranscript(transcript),
    append(transcript, add) {
      print(block(role, inner.id, addLines(add, names), paint(ANSI.dim, 'added without a model call')));
      return inner.append(transcript, add);
    },
    async call(args) {
      const started = now();
      const given = addLines(args.add, names);
      let text = '';
      let answer;
      try {
        answer = await inner.call({
          ...args,
          onText: (delta) => {
            text += delta;
            args.onText(delta);
          },
        });
      } catch (error) {
        print(block(role, inner.id, [...given, ...textLines(text)], failed(error, now() - started)));
        throw error;
      }
      for (const call of answer.calls) names.set(call.id, call.name);
      const lines = [...given, ...thinkingLines(answer.thinking), ...textLines(text), ...answer.calls.flatMap(callLines)];
      print(block(role, inner.id, lines, ended(answer.stop, answer.usage, now() - started)));
      return answer;
    },
    async ask(args) {
      const started = now();
      const question = section('▸', 'question', args.text);
      let reply;
      try {
        reply = await inner.ask(args);
      } catch (error) {
        print(block(role, inner.id, question, failed(error, now() - started)));
        throw error;
      }
      const lines = [...question, ...section('◂', 'answer', answerText(reply.text))];
      print(block(role, inner.id, lines, ended(reply.stop, reply.usage, now() - started)));
      return reply;
    },
  };
}

/** A header naming the model, the lines behind a gutter, and a closing line. */
function block(role: ModelRole, id: string, lines: string[], end: string): string {
  const colour = ROLE_COLOURS[role];
  return [
    paint(ANSI.bold + colour, `┏━━ chat · ${ROLE_LABELS[role]} · ${id}`),
    ...lines.map((line) => `${paint(colour, '┃')} ${line}`),
    `${paint(colour, '┗━━')} ${end}`,
  ].join('\n');
}

function addLines(add: Add[], names: Map<string, string>): string[] {
  return add.flatMap((entry) =>
    entry.kind === 'results'
      ? entry.results.flatMap((result) => resultLines(result, names))
      : section('▸', entry.kind, entry.text)
  );
}

function resultLines(result: ToolResult, names: Map<string, string>): string[] {
  const name = names.get(result.callId);
  const title = `tool result ${name ? `${name} ` : ''}${shortId(result.callId)}`;
  const mark = result.isError ? paint(ANSI.red, '✗ error') : paint(ANSI.green, '✓');
  return section('▸', title, shown(result.content), mark);
}

function callLines(call: ToolCall): string[] {
  return section('◂', `tool call ${call.name} ${shortId(call.id)}`, shown(call.input));
}

function textLines(text: string): string[] {
  return text ? section('◂', 'text', text) : [];
}

/** The model's thinking, its blocks a blank line apart: nothing when the adapter gave none. */
function thinkingLines(thinking: string[] | undefined): string[] {
  return thinking && thinking.length > 0 ? section('◂', 'thinking', thinking.join('\n\n')) : [];
}

/**
 * A titled part of a block, its text indented below: `▸` (dim) for what goes into the model, `◂`
 * (bold) for what comes out of it.
 */
function section(arrow: '▸' | '◂', title: string, text: string, mark = ''): string[] {
  const head = paint(arrow === '▸' ? ANSI.dim : ANSI.bold, `${arrow} ${title}`) + (mark ? ` ${mark}` : '');
  return [head, ...cut(text).split('\n').map((line) => `  ${line}`)];
}

/** A tool's input or result: a string as it is, anything else as JSON. */
function shown(value: unknown): string {
  return typeof value === 'string' ? value : json(value, 0);
}

/** The quarantined model's answer: its JSON laid out, or the text as it came when it does not parse. */
function answerText(text: string): string {
  if (!text) return '(empty)';
  try {
    return json(JSON.parse(text), 0);
  } catch {
    return text;
  }
}

/**
 * JSON that stays on one line while it fits `LINE_WIDTH`, and otherwise opens up one level, so a list
 * of rows reads one row per line. `indent` is where the value's own line starts.
 */
function json(value: unknown, indent: number): string {
  const flat = JSON.stringify(value) ?? String(value);
  if (value === null || typeof value !== 'object' || indent + flat.length <= LINE_WIDTH) return flat;
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.map((item) => ['', item])
    : Object.entries(value).map(([key, item]) => [`${JSON.stringify(key)}: `, item]);
  if (entries.length === 0) return flat;
  const pad = ' '.repeat(indent + 2);
  const [open, close] = Array.isArray(value) ? ['[', ']'] : ['{', '}'];
  const inside = entries.map(([key, item]) => pad + key + json(item, indent + 2)).join(',\n');
  return `${open}\n${inside}\n${' '.repeat(indent)}${close}`;
}

function cut(text: string): string {
  if (text.length <= MAX_VALUE_CHARS) return text;
  return `${text.slice(0, MAX_VALUE_CHARS)}\n… ${text.length - MAX_VALUE_CHARS} more characters`;
}

function shortId(id: string): string {
  return `#${id.length > MAX_ID_CHARS ? id.slice(-SHORT_ID_CHARS) : id}`;
}

function ended(stop: Stop, usage: CallUsage, ms: number): string {
  const stopped = paint(stop === 'done' || stop === 'tools' ? ANSI.bold : ANSI.red, `stop=${stop}`);
  const tokens = `in=${usage.input} out=${usage.output} cache_read=${usage.cacheRead} cache_write=${usage.cacheWrite}`;
  return `${stopped}  ${paint(ANSI.dim, `${tokens}  $${usd(usage.costMicros).toFixed(4)}  ${seconds(ms)}`)}`;
}

function failed(error: unknown, ms: number): string {
  const why =
    error instanceof ModelFailure
      ? error.code
      : error instanceof Aborted
        ? 'aborted'
        : ((error as Error | undefined)?.name ?? 'error');
  return `${paint(ANSI.red, `failed: ${why}`)}  ${paint(ANSI.dim, seconds(ms))}`;
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function paint(style: string, text: string): string {
  return `${style}${text}${ANSI.reset}`;
}
