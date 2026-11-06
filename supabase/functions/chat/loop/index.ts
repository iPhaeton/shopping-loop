import {
  Aborted,
  ModelFailure,
  type Add,
  type ModelAdapter,
  type ToolCall,
  type ToolResult,
  type ToolSpec,
} from '../adapters/types.ts';
import { FAILURES, type ChatRequest, type Emit, type FailureCode, type Pending, type PendingCall } from '../protocol/index.ts';
import { contextMessage } from '../prompt/index.ts';
import { lookUpFirst, remember, type Seen, type Waiting } from '../tools/cards/index.ts';
import type { DeviceAction, Ran } from '../tools/index.ts';
import { SESSION_REVOKED_MESSAGE, SessionRevoked } from '../tools/outcome/index.ts';
import { overQuota, usd } from '../usage/index.ts';

/**
 * One turn of the chat: the checks before the stream opens (`admit`), then the model calls and the
 * tool calls between them (`runTurn`). The database, the adapter, the usage store and the clock all
 * come in as arguments, so Jest runs this with fakes.
 *
 * **The loop runs on the server, as the caller.** Every tool makes the call its twin in
 * `src/lib/*Api/index.ts` makes, with the caller's own token, so the model can do nothing the person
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
 *
 * A decisions request (`resuming`, step 6) is not refused over the quota here: the user's confirmed
 * calls cost no model money, so they run and their cards get their outcomes, and the turn checks the
 * quota before its next model call, as before any call.
 */
export async function admit(args: {
  user: { id: string; user_metadata?: Record<string, unknown> };
  usage: UsageStore;
  limitMicros: number;
  resuming?: boolean;
}): Promise<{ todayMicros: number } | { code: 'consent_required' | 'over_quota' }> {
  const consent = args.user.user_metadata?.ai_chat_consent as { version?: unknown } | undefined;
  if (!(typeof consent?.version === 'number' && consent.version >= 1)) return { code: 'consent_required' };

  const todayMicros = await args.usage.today(args.user.id);
  if (!args.resuming && overQuota(todayMicros, args.limitMicros)) return { code: 'over_quota' };
  return { todayMicros };
}

/**
 * The turn, until `done` or an early end. **The transcript always stays one the API accepts:**
 *
 * - when the **first** call of a message is refused or fails, the conversation goes back as it came
 *   in, since a context message followed by nothing but a later user message would be refused;
 * - otherwise it ends at the last good call, plus the results of any calls the turn ran but never
 *   sent, so that every tool call keeps its result.
 *
 * A revoked session is the one end with no `done`: the app signs out instead.
 *
 * **Device actions** go to the app as `action` events the moment their call runs.
 *
 * **Six calls wait for the user** (task 36 step 6, `tools/cards/index.ts`). A message's other calls run
 * first, in order; then `confirm` carries a card per waiting call, and `done` a conversation that
 * holds every result so far in `pending`, with no further model call. The next request answers each
 * card (`decisions`): a confirmed call runs then, a cancelled one is answered `cancelled`, each card
 * gets its `outcome` before the model says anything, and the paused turn goes on — its calls counted
 * on both sides of the pause, its quota checked before the next call as before any call. A message
 * instead cancels every waiting call. A call whose ids are not in `seen` gets `look_up_first`, not a
 * card.
 */
export async function runTurn(args: {
  adapter: ModelAdapter;
  system: string;
  tools: ToolSpec[];
  runTool: RunTool;
  /** A call's card, the read it needs first, or `null` when it runs at once (`cardFor`). */
  cardFor: (call: ToolCall, seen: Seen) => Waiting | null;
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
  const conversation = request.conversation;
  const resuming = request.input.type === 'decisions';

  let incoming = conversation?.transcript ?? [];
  let lastInputTokens = conversation?.lastInputTokens ?? 0;
  let seen: Seen = conversation?.seen ?? {};
  let calls = resuming ? (conversation?.turnCalls ?? 0) : 0;
  let spent = 0;
  let today = args.todayMicros;
  let wrote = false;
  let textSent = false;

  const turnLine = (end: string) =>
    log(`chat turn: ${end} calls=${calls} wrote=${wrote} cost_micros=${spent} ms=${now() - started}`);

  const outcome = ({ callId, content, isError }: ToolResult) => {
    const said = (content ?? {}) as { status?: unknown; code?: unknown; message?: unknown };
    const status = !isError && typeof said.status === 'string' ? said.status : 'failed';
    const text = (value: unknown) => (typeof value === 'string' ? value : null);
    emit({ type: 'outcome', data: { id: callId, status, code: text(said.code), message: text(said.message) } });
  };

  let add: Add[];
  const pending = conversation?.pending ?? null;
  if (request.input.type === 'decisions' && pending) {
    // `checkInput` has made sure every waiting call has exactly one decision.
    const decided = new Map<string, ToolResult>();
    for (const call of pending.calls) {
      let result: ToolResult;
      if (request.input.decisions[call.id] === 'confirm') {
        try {
          const ran = await args.runTool(call);
          result = ran.result;
          wrote ||= ran.wrote;
        } catch (error) {
          if (error instanceof SessionRevoked) {
            emit({ type: 'error', data: { code: '42501', message: SESSION_REVOKED_MESSAGE } });
            return turnLine('42501');
          }
          log(`chat tool ${call.name}: ${(error as Error)?.name ?? 'error'}`);
          result = { callId: call.id, content: { error: 'failed', message: 'The tool failed unexpectedly.' }, isError: true };
        }
      } else {
        result = cancelled(call.id, 'the user cancelled');
      }
      outcome(result);
      decided.set(call.id, result);
    }
    add = [{ kind: 'results', results: pending.ready.map((slot) => decided.get(slot.callId) ?? slot) }];
  } else {
    if (pending) {
      // A message while calls wait cancels them. Their results join the transcript before the new
      // message, so a refused or failed first call still leaves every call answered.
      const waiting = new Set(pending.calls.map(({ id }) => id));
      const results = pending.ready.map((slot) =>
        waiting.has(slot.callId) ? cancelled(slot.callId, 'the user wrote something else instead') : slot
      );
      for (const result of results) if (waiting.has(result.callId)) outcome(result);
      incoming = adapter.append(incoming, [{ kind: 'results', results }]);
    }
    // The open list's name comes from the app, never from the model: it may name a card (the owner's
    // call, 2026-11-02), so acting on the open list needs no lookup first.
    const open = request.context.openList;
    if (open) seen = remember(seen, { lists: { [open.id]: open.name } });
    add = [
      { kind: 'user', text: (request.input as { text: string }).text },
      { kind: 'context', text: contextMessage(request.context) },
    ];
  }
  let transcript = incoming;

  const finish = (code?: FailureCode, end: string = code ?? 'done', paused: Pending | null = null) => {
    if (code) emit({ type: 'error', data: { code, message: FAILURES[code].message } });
    // Results the turn produced but never sent still answer their calls — unless the turn paused,
    // when they wait in `pending` for the decisions.
    const final = !paused && add[0]?.kind === 'results' ? adapter.append(transcript, add) : transcript;
    emit({
      type: 'done',
      data: {
        conversation: {
          v: 1,
          model: adapter.id,
          prompt: args.prompt,
          transcript: final,
          lastInputTokens,
          seen,
          pending: paused,
          turnCalls: paused ? calls : 0,
        },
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

    transcript = answer.stop === 'refused' && !resuming && calls === 1 ? incoming : answer.transcript;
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

    // In order, so a read earlier in the message counts for a waiting call after it.
    const results: ToolResult[] = [];
    const waiting: PendingCall[] = [];
    for (const call of answer.calls) {
      const invalid = args.isInvalid(call);
      emit({ type: 'status', data: invalid ? { tool: call.name, invalid } : { tool: call.name } });

      const waits = invalid ? null : args.cardFor(call, seen);
      if (waits && 'card' in waits) {
        waiting.push({ id: call.id, name: call.name, input: call.input, card: { id: call.id, ...waits.card } });
        results.push({ callId: call.id, content: null, isError: false });
        continue;
      }
      if (waits) {
        results.push({ callId: call.id, content: lookUpFirst(waits.lookUp), isError: false });
        continue;
      }

      try {
        const ran = await args.runTool(call);
        results.push(ran.result);
        wrote ||= ran.wrote;
        seen = remember(seen, ran.seen);
        if (ran.action) sendAction(ran.action);
      } catch (error) {
        if (error instanceof SessionRevoked) {
          emit({ type: 'error', data: { code: '42501', message: SESSION_REVOKED_MESSAGE } });
          return turnLine('42501');
        }
        log(`chat tool ${call.name}: ${(error as Error)?.name ?? 'error'}`);
        results.push({ callId: call.id, content: { error: 'failed', message: 'The tool failed unexpectedly.' }, isError: true });
      }
    }

    if (waiting.length > 0) {
      emit({ type: 'confirm', data: { calls: waiting.map(({ card }) => card) } });
      return finish(undefined, 'paused', { calls: waiting, ready: results });
    }
    add = [{ kind: 'results', results }];
  }
}

function cancelled(callId: string, message: string): ToolResult {
  return { callId, content: { status: 'cancelled', message }, isError: false };
}

function notRun(calls: ToolCall[], message = 'The turn ended before this call ran.'): ToolResult[] {
  return calls.map((call) => ({ callId: call.id, content: { error: 'not_run', message }, isError: true }));
}
