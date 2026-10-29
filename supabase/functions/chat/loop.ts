import {
  Aborted,
  ModelFailure,
  type Add,
  type ModelAdapter,
  type ToolCall,
  type ToolResult,
  type ToolSpec,
} from './adapters/types.ts';
import { FAILURES, type ChatRequest, type Emit, type FailureCode } from './protocol.ts';
import { contextMessage } from './prompt.ts';
import type { DeviceAction, Ran } from './tools/index.ts';
import { SESSION_REVOKED_MESSAGE, SessionRevoked } from './tools/outcome.ts';
import { overQuota, usd } from './usage.ts';

/**
 * One turn of the chat: the checks before the stream opens (`admit`), then the model calls and the
 * tool calls between them (`runTurn`). The database, the adapter, the usage store and the clock all
 * come in as arguments, so Jest runs this with fakes.
 *
 * **The loop runs on the server, as the caller.** Every tool makes the call its twin in
 * `src/lib/*Api.ts` makes, with the caller's own token, so the model can do nothing the person
 * cannot do by tapping. Chat writes skip the outbox: they land on the server, and the realtime nudge
 * and the app's own re-read bring them to the screen.
 *
 * **Never log** message text, tool inputs or results, names, ids or the conversation. One line per
 * model call and one per turn: codes, token counts, cost and durations.
 */

/** `ai_usage`, through its two service-only functions. Amounts are millionths of a US dollar. */
export type UsageStore = {
  today(userId: string): Promise<number>;
  /** Adds one call and returns today's total after it. */
  record(
    userId: string,
    call: { turn: boolean; input: number; output: number; cacheRead: number; cacheWrite: number; costMicros: number }
  ): Promise<number>;
};

export type RunTool = (call: ToolCall) => Promise<Ran>;

/**
 * Consent first, then the quota. Both come before the stream opens, so either refusal is an ordinary
 * JSON answer with its status. `usage.today` failing throws, and `index.ts` answers it.
 */
export async function admit(args: {
  user: { id: string; user_metadata?: Record<string, unknown> };
  usage: UsageStore;
  limitMicros: number;
}): Promise<{ todayMicros: number } | { code: 'consent_required' | 'over_quota' }> {
  const consent = args.user.user_metadata?.ai_chat_consent as { version?: unknown } | undefined;
  if (!(typeof consent?.version === 'number' && consent.version >= 1)) return { code: 'consent_required' };

  const todayMicros = await args.usage.today(args.user.id);
  if (overQuota(todayMicros, args.limitMicros)) return { code: 'over_quota' };
  return { todayMicros };
}

/**
 * The turn, until `done` or an early end. **The transcript always stays one the API accepts:**
 *
 * - when the **first** call is refused or fails, the conversation goes back exactly as it came in,
 *   since a context message followed by nothing but a later user message would be refused;
 * - otherwise it ends at the last good call, plus the results of any calls the turn ran but never
 *   sent, so that every tool call keeps its result.
 *
 * A revoked session is the one end with no `done`: the app signs out instead.
 *
 * **Device actions** go to the app as `action` events the moment their call runs. A **session
 * action** — sign out, sign out everywhere, delete the account — waits until the message's other
 * calls have run, in order; then it goes out, then `done`, with no further model call, since the app
 * unmounts the conversation as it applies it. Only one goes out per message: a second is answered
 * `not_run`.
 */
export async function runTurn(args: {
  adapter: ModelAdapter;
  system: string;
  tools: ToolSpec[];
  runTool: RunTool;
  /** A call that names no tool, or whose input its schema refuses: its `status` event says so. */
  isInvalid: (call: ToolCall) => boolean;
  usage: UsageStore;
  userId: string;
  prompt: string;
  limitMicros: number;
  maxCalls: number;
  todayMicros: number;
  request: ChatRequest;
  emit: Emit;
  signal: AbortSignal;
  now: () => number;
  log: (line: string) => void;
}): Promise<void> {
  const { adapter, request, emit, signal, now, log } = args;
  const started = now();
  const incoming = request.conversation?.transcript ?? [];

  let transcript = incoming;
  let lastInputTokens = request.conversation?.lastInputTokens ?? 0;
  let add: Add[] = [
    { kind: 'user', text: request.input.text },
    { kind: 'context', text: contextMessage(request.context) },
  ];
  let calls = 0;
  let spent = 0;
  let today = args.todayMicros;
  let wrote = false;
  let textSent = false;

  const turnLine = (end: string) =>
    log(`chat turn: ${end} calls=${calls} wrote=${wrote} cost_micros=${spent} ms=${now() - started}`);

  const finish = (code?: FailureCode, end: string = code ?? 'done') => {
    if (code) emit({ type: 'error', data: { code, message: FAILURES[code].message } });
    // Results the turn produced but never sent still answer their calls.
    const final = add[0]?.kind === 'results' ? adapter.append(transcript, add) : transcript;
    emit({
      type: 'done',
      data: {
        conversation: { v: 1, model: adapter.id, prompt: args.prompt, transcript: final, lastInputTokens },
        wrote,
        usage: { todayUsd: usd(today), limitUsd: usd(args.limitMicros) },
      },
    });
    turnLine(end);
  };

  const sendAction = ({ id, name, args: input }: DeviceAction) =>
    emit({ type: 'action', data: { id, name, args: input } });

  for (;;) {
    if (signal.aborted) return turnLine('aborted');
    if (calls > 0) {
      if (overQuota(today, args.limitMicros)) return finish('over_quota');
      if (calls >= args.maxCalls) return finish('turn_limit');
    }

    // Text from successive calls in one turn is joined by a blank line.
    let separate = textSent;
    const onText = (delta: string) => {
      if (delta === '') return;
      if (separate) emit({ type: 'text', data: { delta: '\n\n' } });
      separate = false;
      textSent = true;
      emit({ type: 'text', data: { delta } });
    };

    const callStarted = now();
    let answer;
    try {
      answer = await adapter.call({ system: args.system, tools: args.tools, transcript, add, onText, signal });
    } catch (error) {
      if (error instanceof Aborted || signal.aborted) return turnLine('aborted');
      return finish(error instanceof ModelFailure ? error.code : 'model_unavailable');
    }
    calls += 1;

    const { usage } = answer;
    spent += usage.costMicros;
    lastInputTokens = usage.input + usage.cacheRead + usage.cacheWrite;
    log(
      `chat call ${calls}: ${adapter.id} stop=${answer.stop} in=${usage.input} out=${usage.output} ` +
        `cache_read=${usage.cacheRead} cache_write=${usage.cacheWrite} cost_micros=${usage.costMicros} ` +
        `ms=${now() - callStarted}`
    );

    transcript = answer.stop === 'refused' && calls === 1 ? incoming : answer.transcript;
    add = [];

    // The call is spent whether or not it can be counted. If it cannot, the turn stops here rather
    // than run on past an allowance nobody is keeping.
    try {
      today = await args.usage.record(args.userId, { turn: calls === 1, ...usage });
    } catch (error) {
      log(`chat usage: record failed (${(error as Error)?.name ?? 'error'})`);
      if (answer.stop === 'tools') add = [{ kind: 'results', results: notRun(answer.calls) }];
      return finish('model_unavailable');
    }

    if (answer.stop === 'refused') return finish('refused');
    if (answer.stop === 'max_tokens') log(`chat call ${calls}: max_tokens read as done`);
    if (answer.stop !== 'tools') return finish();

    const results: ToolResult[] = [];
    let ending: DeviceAction | null = null;
    for (const call of answer.calls) {
      const invalid = args.isInvalid(call);
      emit({ type: 'status', data: invalid ? { tool: call.name, invalid } : { tool: call.name } });
      try {
        const ran = await args.runTool(call);
        if (ran.action?.endsTurn && ending) {
          results.push(...notRun([call], 'Another call in this message already ended the turn.'));
          continue;
        }
        results.push(ran.result);
        wrote ||= ran.wrote;
        if (ran.action?.endsTurn) ending = ran.action;
        else if (ran.action) sendAction(ran.action);
      } catch (error) {
        if (error instanceof SessionRevoked) {
          emit({ type: 'error', data: { code: '42501', message: SESSION_REVOKED_MESSAGE } });
          return turnLine('42501');
        }
        log(`chat tool ${call.name}: ${(error as Error)?.name ?? 'error'}`);
        results.push({ callId: call.id, content: { error: 'failed', message: 'The tool failed unexpectedly.' }, isError: true });
      }
    }
    add = [{ kind: 'results', results }];

    if (ending) {
      sendAction(ending);
      return finish(undefined, 'session_action');
    }
  }
}

function notRun(calls: ToolCall[], message = 'The turn ended before this call ran.'): ToolResult[] {
  return calls.map((call) => ({ callId: call.id, content: { error: 'not_run', message }, isError: true }));
}
