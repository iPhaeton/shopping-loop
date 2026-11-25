import { Aborted } from '../adapters/Aborted.ts';
import { ModelFailure } from '../adapters/ModelFailure.ts';
import type { Add, ModelAdapter, ToolCall, ToolSpec } from '../adapters/types.ts';
import { contextMessage } from '../prompt/index.ts';
import { FAILURES, MAX_CONVERSATION_BYTES } from '../protocol/constants.ts';
import { conversationBytes } from '../protocol/index.ts';
import type { ChatRequest, Conversation, Emit, FailureCode, Pending, PendingCall, ToolResult } from '../protocol/types.ts';
import { lookUpFirst } from '../tools/cards/index.ts';
import { chosen } from '../tools/choose/index.ts';
import { HandleMap } from '../tools/handles/HandleMap.ts';
import { ReplySwap } from '../tools/handles/ReplySwap.ts';
import { SESSION_REVOKED_MESSAGE } from '../tools/outcome/constants.ts';
import { cardOutcome } from '../tools/outcome/index.ts';
import { SessionRevoked } from '../tools/outcome/SessionRevoked.ts';
import type { QuarantinedQuestion, QuarantinedReply } from '../tools/tool/types.ts';
import type { DeviceAction, Resolution } from '../tools/types.ts';
import { overQuota, usd } from '../usage/index.ts';
import type { CardFor, Resolve, RunTool, UsageStore } from './types.ts';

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
 * **Never log** message text, tool inputs or results, names, ids, handles or the conversation. One
 * line per model call and one per turn: codes, token counts, cost and durations. The one exception is
 * `CHAT_VERBOSE` on the local stack (task 39, `adapters/verbose/index.ts`), which wraps the adapters.
 *
 * **Handles** (step 7a): the turn owns the conversation's handles map. Every call is resolved against
 * it once (`resolve` in `tools/index.ts`), for its card and its run; every tool adds what it read; and
 * every reply has its handles swapped for names on the way to the phone, while the transcript keeps
 * what the model wrote.
 *
 * **The quarantined model** (step 7b, design point 9) is called by one tool, through the turn: the
 * turn checks the quota and the call cap before each call, counts it in `calls`, its cost and its log
 * line, and records it in `ai_usage` with `turn` false, as it does the main model's calls.
 */

/**
 * Consent first, then the quota. Both come before the stream opens, so either refusal is an ordinary
 * JSON answer with its status. `usage.today` failing throws, and `chat/index.ts` answers it.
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
 * instead cancels every waiting call. A call naming a handle the map doesn't hold gets
 * `look_up_first`, not a card. A waiting call keeps the model's own input, and is resolved again when
 * the user confirms it. **Confirming clears marks** (step 7b, design point 4): the list, item, person,
 * invitation and email handles in the call's arguments, before it runs. Cancelling, a typed message
 * and the end of a turn clear none, so marks last across turns.
 *
 * **A choose card** (step 7c, design point 11) waits the same way, beside any confirmation cards of
 * the same message. Its answer is a row's real id or `cancel`: a pick answers the call with that
 * row's handle (`chosen`) and clears that row's mark alone; no tool runs. **A card's outcome** is
 * `cardOutcome`'s: a batch's rows give one answer, `partly_applied` with counts when only some landed.
 *
 * **Size:** before `done`, a conversation over `MAX_CONVERSATION_BYTES` adds `error
 * conversation_full`, and the next message is refused (`checkConversation`).
 */
export async function runTurn(args: {
  adapter: ModelAdapter;
  /** The quarantined model's adapter: the same provider, `CHAT_QUARANTINED_MODEL` or the main model. */
  quarantined: ModelAdapter;
  system: string;
  tools: ToolSpec[];
  /** A call's input made real against the map, or why it cannot run (`resolve`). */
  resolve: Resolve;
  /** A resolved call's card, the read it needs first, or `null` when it runs at once (`cardFor`). */
  cardFor: CardFor;
  runTool: RunTool;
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
  const handles = new HandleMap(conversation?.handles, conversation?.answers);
  let calls = resuming ? (conversation?.turnCalls ?? 0) : 0;
  let spent = 0;
  let today = args.todayMicros;
  let wrote = false;
  let textSent = false;
  // Task 36 step 10: how long this request waited for its first `text` event, for the staging cost
  // report's "time to the first text"; `-` in the log when the request sent none.
  let firstTextMs: number | null = null;
  let kept = 0;
  let usageLost = false;

  const turnLine = (end: string) =>
    log(
      `chat turn: ${end} calls=${calls} wrote=${wrote} cost_micros=${spent} kept_handles=${kept} ms=${now() - started} ` +
        `first_text_ms=${firstTextMs ?? '-'}`
    );

  // The quarantined model, through the turn's own counters. It never throws: a call it cannot make,
  // or that fails, is an error the tool hands the main model. A spend it cannot record ends the turn
  // at the loop's next check, as the main model's does.
  const quarantinedModel = async (question: QuarantinedQuestion): Promise<QuarantinedReply> => {
    if (overQuota(today, args.limitMicros)) return { error: 'over_quota' };
    if (calls >= args.maxCalls) return { error: 'turn_limit' };
    const callStarted = now();
    let reply;
    try {
      reply = await args.quarantined.ask({ ...question, signal });
    } catch (error) {
      if (!(error instanceof Aborted || signal.aborted)) {
        log(`chat quarantined: ${error instanceof ModelFailure ? error.code : 'model_unavailable'}`);
      }
      return { error: 'quarantined_model_failed' };
    }
    calls += 1;
    const { usage } = reply;
    spent += usage.costMicros;
    log(
      `chat quarantined call ${calls}: ${args.quarantined.id} stop=${reply.stop} in=${usage.input} ` +
        `out=${usage.output} cache_read=${usage.cacheRead} cache_write=${usage.cacheWrite} ` +
        `cost_micros=${usage.costMicros} ms=${now() - callStarted}`
    );
    try {
      today = await args.usage.record(args.userId, { turn: false, ...usage });
    } catch (error) {
      log(`chat usage: record failed (${(error as Error)?.name ?? 'error'})`);
      usageLost = true;
    }
    return { text: reply.text, stop: reply.stop };
  };
  const turnTools = { handles, quarantinedModel };

  let add: Add[];
  const pending = conversation?.pending ?? null;
  if (request.input.type === 'decisions' && pending) {
    // `checkInput` has made sure every waiting call has exactly one decision.
    const decided = new Map<string, ToolResult>();
    for (const call of pending.calls) {
      let result: ToolResult;
      const decision = request.input.decisions[call.id];
      const confirmed = decision === 'confirm';
      // The user chose these rows on the card: their marks clear before the call runs again.
      if (confirmed) handles.clearConfirmed(call.input);
      const resolution: Resolution | null = confirmed
        ? args.resolve({ id: call.id, name: call.name, input: call.input }, handles)
        : null;
      if (call.card.kind === 'choose' && decision !== 'cancel') {
        // The user picked this row: its handle answers the call, and its mark alone clears.
        const content = chosen(call.input, decision, handles);
        if (content.status === 'chosen') handles.clearConfirmed(content.row);
        result = { callId: call.id, content, isError: false };
      } else if (resolution && !resolution.ok) {
        result = refusal(resolution);
      } else if (resolution) {
        try {
          const ran = await args.runTool(resolution, turnTools);
          result = ran.result;
          wrote ||= ran.wrote;
          handles.trim();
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
      outcome(emit, result);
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
      for (const result of results) if (waiting.has(result.callId)) outcome(emit, result);
      incoming = adapter.append(incoming, [{ kind: 'results', results }]);
    }
    // The open list's name comes from the app, never from the model: it may name a card (the owner's
    // call, 2026-11-02), so acting on the open list needs no lookup first. The model gets its handle
    // alone (design point 5).
    const open = request.context.openList;
    const openHandle = open ? handles.handle('list', open.id, open.name) : null;
    handles.trim();
    add = [
      { kind: 'user', text: (request.input as { text: string }).text },
      { kind: 'context', text: contextMessage(request.context, openHandle) },
    ];
  }
  let transcript = incoming;

  const finish = (code?: FailureCode, end: string = code ?? 'done', paused: Pending | null = null) => {
    if (code) emit({ type: 'error', data: { code, message: FAILURES[code].message } });
    // Results the turn produced but never sent still answer their calls — unless the turn paused,
    // when they wait in `pending` for the decisions.
    const final = !paused && add[0]?.kind === 'results' ? adapter.append(transcript, add) : transcript;
    const saved: Conversation = {
      v: 1,
      model: adapter.id,
      prompt: args.prompt,
      transcript: final,
      lastInputTokens,
      handles: handles.toJSON(),
      answers: handles.answersJSON(),
      pending: paused,
      turnCalls: paused ? calls : 0,
    };
    // Measured before it goes back to the phone, which would send it with the next request.
    if (conversationBytes(saved) > MAX_CONVERSATION_BYTES) {
      emit({ type: 'error', data: { code: 'conversation_full', message: FAILURES.conversation_full.message } });
    }
    emit({
      type: 'done',
      data: { conversation: saved, wrote, usage: { todayUsd: usd(today), limitUsd: usd(args.limitMicros) } },
    });
    turnLine(end);
  };

  for (;;) {
    if (signal.aborted) return turnLine('aborted');
    if (usageLost) return finish('model_unavailable');
    if (calls > 0) {
      if (overQuota(today, args.limitMicros)) return finish('over_quota');
      if (calls >= args.maxCalls) return finish('turn_limit');
    }

    // Text from successive calls in one turn is joined by a blank line. Each piece has its handles
    // swapped for names (design point 7); a possible partial handle waits for the next piece, and
    // `end` gives it up when the call is over.
    let separate = textSent;
    const swap = new ReplySwap(handles);
    const onText = (delta: string, end = false) => {
      const text = end ? swap.flush() : swap.push(delta);
      if (text === '') return;
      if (separate) emit({ type: 'text', data: { delta: '\n\n' } });
      separate = false;
      textSent = true;
      firstTextMs ??= now() - started;
      emit({ type: 'text', data: { delta: text } });
    };

    const callStarted = now();
    let answer;
    try {
      answer = await adapter.call({ system: args.system, tools: args.tools, transcript, add, onText, signal });
    } catch (error) {
      if (error instanceof Aborted || signal.aborted) return turnLine('aborted');
      onText('', true);
      kept += swap.kept;
      return finish(error instanceof ModelFailure ? error.code : 'model_unavailable');
    }
    onText('', true);
    kept += swap.kept;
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
      const resolution = args.resolve(call, handles);
      const invalid = !resolution.ok && resolution.invalid;
      emit({ type: 'status', data: invalid ? { tool: call.name, invalid } : { tool: call.name } });
      if (!resolution.ok) {
        results.push(refusal(resolution));
        continue;
      }

      const waits = args.cardFor(resolution, handles);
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
        const ran = await args.runTool(resolution, turnTools);
        results.push(ran.result);
        wrote ||= ran.wrote;
        handles.trim();
        if (ran.action) sendAction(emit, ran.action);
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

/** What a call `resolve` refused answers with: the result the model reads. */
function refusal({ call, content, isError }: Extract<Resolution, { ok: false }>): ToolResult {
  return { callId: call.id, content, isError };
}

function outcome(emit: Emit, { callId, content, isError }: ToolResult) {
  emit({ type: 'outcome', data: { id: callId, ...cardOutcome(content, isError) } });
}

function sendAction(emit: Emit, { id, name, args: input }: DeviceAction) {
  emit({ type: 'action', data: { id, name, args: input } });
}

function cancelled(callId: string, message: string): ToolResult {
  return { callId, content: { status: 'cancelled', message }, isError: false };
}

function notRun(calls: ToolCall[], message = 'The turn ended before this call ran.'): ToolResult[] {
  return calls.map((call) => ({ callId: call.id, content: { error: 'not_run', message }, isError: true }));
}
