import { Aborted } from '../adapters/Aborted.ts';
import { ModelFailure } from '../adapters/ModelFailure.ts';
import type { Add, CallAnswer, ModelAdapter, ToolCall } from '../adapters/types.ts';
import { contextMessage } from '../prompt/index.ts';
import { FAILURES, MAX_CONVERSATION_BYTES } from '../protocol/constants.ts';
import { conversationBytes } from '../protocol/index.ts';
import type {
  ChatRequest,
  Conversation,
  Decision,
  Emit,
  FailureCode,
  Pending,
  PendingCall,
  ToolResult,
} from '../protocol/types.ts';
import { lookUpFirst } from '../tools/cards/index.ts';
import { chosen } from '../tools/choose/index.ts';
import { HandleMap } from '../tools/handles/HandleMap.ts';
import { ReplySwap } from '../tools/handles/ReplySwap.ts';
import { SESSION_REVOKED_MESSAGE } from '../tools/outcome/constants.ts';
import { cardOutcome } from '../tools/outcome/index.ts';
import { SessionRevoked } from '../tools/outcome/SessionRevoked.ts';
import type { QuarantinedQuestion, QuarantinedReply } from '../tools/tool/types.ts';
import type { DeviceAction, Resolution, Resolved } from '../tools/types.ts';
import { overQuota, usd } from '../usage/index.ts';
import type { TextStream, TurnArgs, TurnTools } from './types.ts';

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
 * invitation and email handles in the call's arguments, and the lists of the items its card showed (task
 * 56 step 2), before it runs. Cancelling, a typed message and the end of a turn clear none, so marks
 * last across turns.
 *
 * **A choose card** (step 7c, design point 11) waits the same way, beside any confirmation cards of
 * the same message. Its answer is a row's real id or `cancel`: a pick answers the call with that
 * row's handle (`chosen`) and clears that row's mark alone; no tool runs. **A card's outcome** is
 * `cardOutcome`'s: a batch's rows give one answer, `partly_applied` with counts when only some landed.
 *
 * **Size:** before `done`, a conversation over `MAX_CONVERSATION_BYTES` adds `error
 * conversation_full`, and the next message is refused (`checkConversation`).
 *
 * **Deferred tools** (task 53): each call is unwrapped first (`unwrap`), so a `call_tool` call is the
 * call it names from there on — its `status`, its card, its waiting call and its device action all
 * name the real tool — and its result answers the `call_tool` call by its id. The conversation's
 * loaded tools (`loaded`) come in with it, `find_tools` adds to them, and every `done` carries them,
 * a paused turn's too. A message's calls are checked against the set as the message found it: one
 * naming a tool not in it runs all the same (task 57), and only a refusal of its input says so.
 *
 * **A copied call** (task 53 step 7): a call whose tool, once unwrapped, and input equal an earlier
 * call's in the same message does not run, wait or resolve. The inputs are compared with their
 * left-out nullable fields as null (task 57), as `unwrap` hands them on. It gets `duplicate_call`, and its `status` is
 * `invalid`. The first call goes on as any other, and the same call in a later message runs again.
 */
export class Turn {
  private readonly args: TurnArgs;
  private readonly adapter: ModelAdapter;
  private readonly request: ChatRequest;
  private readonly emit: Emit;
  private readonly signal: AbortSignal;
  private readonly now: () => number;
  private readonly log: (line: string) => void;
  private readonly started: number;
  private readonly conversation: Conversation | null;
  private readonly resuming: boolean;

  private incoming: unknown[];
  private lastInputTokens: number;
  private readonly handles: HandleMap;
  private calls: number;
  private spent = 0;
  private today: number;
  private wrote = false;
  private textSent = false;
  // Task 36 step 10: how long this request waited for its first `text` event, for the staging cost
  // report's "time to the first text"; `-` in the log when the request sent none.
  private firstTextMs: number | null = null;
  private kept = 0;
  private usageLost = false;
  private readonly turnTools: TurnTools;
  /** Task 53: the deferred tools loaded so far in the conversation, in load order; `find_tools` adds to it. */
  private readonly loaded: string[];
  private readonly pending: Pending | null;
  private transcript: unknown[] = [];
  private add: Add[] = [];

  constructor(args: TurnArgs) {
    this.args = args;
    this.adapter = args.adapter;
    this.request = args.request;
    this.emit = args.emit;
    this.signal = args.signal;
    this.now = args.now;
    this.log = args.log;
    this.started = this.now();
    this.conversation = this.request.conversation;
    this.resuming = this.request.input.type === 'decisions';

    this.incoming = this.conversation?.transcript ?? [];
    this.lastInputTokens = this.conversation?.lastInputTokens ?? 0;
    this.handles = new HandleMap(this.conversation?.handles, this.conversation?.answers);
    this.calls = this.resuming ? (this.conversation?.turnCalls ?? 0) : 0;
    this.today = args.todayMicros;

    this.loaded = [...(this.conversation?.loaded ?? [])];
    this.turnTools = {
      handles: this.handles,
      quarantinedModel: (question) => this.askQuarantinedModel(question),
      loaded: this.loaded,
    };
    this.pending = this.conversation?.pending ?? null;
  }

  async run(): Promise<void> {
    try {
      const input = this.request.input;
      this.add =
        input.type === 'decisions' && this.pending
          ? await this.applyDecisions(this.pending, input.decisions)
          : this.startMessage();
      this.transcript = this.incoming;

      for (;;) {
        if (this.endBeforeCall()) return;
        const answer = await this.callModel();
        if (!answer) return;
        if (await this.recordCall(answer)) return;

        if (answer.stop === 'refused') return this.finish('refused');
        if (answer.stop === 'max_tokens') this.log(`chat call ${this.calls}: max_tokens read as done`);
        if (answer.stop !== 'tools') return this.finish();

        const { results, waiting } = await this.runCalls(answer.calls);
        if (waiting.length > 0) return this.pause(results, waiting);
        this.add = [{ kind: 'results', results }];
      }
    } catch (error) {
      if (!(error instanceof SessionRevoked)) throw error;
      this.emit({ type: 'error', data: { code: '42501', message: SESSION_REVOKED_MESSAGE } });
      this.turnLine('42501');
    }
  }

  /** The user's answers to the paused turn's cards: the results that go to the model first. */
  private async applyDecisions(pending: Pending, decisions: Record<string, Decision>): Promise<Add[]> {
    // `checkInput` has made sure every waiting call has exactly one decision.
    const decided = new Map<string, ToolResult>();
    for (const call of pending.calls) {
      let result: ToolResult;
      const decision = decisions[call.id];
      const confirmed = decision === 'confirm';
      // The user chose these rows on the card: their marks clear before the call runs again. So do
      // their lists', which the card named, or the list's other items would each ask in turn.
      if (confirmed) {
        const lists = (call.card.items ?? []).map(({ list }) => this.handles.handleOf('list', list.id));
        this.handles.clearConfirmed([call.input, lists]);
      }
      const resolution: Resolution | null = confirmed
        ? this.args.resolve({ id: call.id, name: call.name, input: call.input }, this.handles)
        : null;
      if (call.card.kind === 'choose' && decision !== 'cancel') {
        // The user picked this row: its handle answers the call, and its mark alone clears.
        const content = chosen(call.input, decision, this.handles);
        if (content.status === 'chosen') this.handles.clearConfirmed(content.row);
        result = { callId: call.id, content, isError: false };
      } else if (resolution && !resolution.ok) {
        result = refusal(resolution);
      } else if (resolution) {
        result = await this.runOne(resolution);
      } else {
        result = cancelled(call.id, 'the user cancelled');
      }
      outcome(this.emit, result);
      decided.set(call.id, result);
    }
    return [{ kind: 'results', results: pending.ready.map((slot) => decided.get(slot.callId) ?? slot) }];
  }

  /** A typed message: what the model reads before it, and the message with its context. */
  private startMessage(): Add[] {
    if (this.pending) {
      // A message while calls wait cancels them. Their results join the transcript before the new
      // message, so a refused or failed first call still leaves every call answered.
      const waiting = new Set(this.pending.calls.map(({ id }) => id));
      const results = this.pending.ready.map((slot) =>
        waiting.has(slot.callId) ? cancelled(slot.callId, 'the user wrote something else instead') : slot
      );
      for (const result of results) if (waiting.has(result.callId)) outcome(this.emit, result);
      this.incoming = this.adapter.append(this.incoming, [{ kind: 'results', results }]);
    }
    // The open list's name comes from the app, never from the model: it may name a card (the owner's
    // call, 2026-11-02), so acting on the open list needs no lookup first. The model gets its handle
    // alone (design point 5).
    const open = this.request.context.openList;
    const openHandle = open ? this.handles.handle('list', open.id, open.name) : null;
    this.handles.trim();
    return [
      { kind: 'user', text: (this.request.input as { text: string }).text },
      { kind: 'context', text: contextMessage(this.request.context, openHandle) },
    ];
  }

  /** The checks before every model call. `true` when one of them ended the turn. */
  private endBeforeCall(): boolean {
    if (this.signal.aborted) {
      this.turnLine('aborted');
      return true;
    }
    if (this.usageLost) {
      this.finish('model_unavailable');
      return true;
    }
    if (this.calls > 0) {
      if (overQuota(this.today, this.args.limitMicros)) {
        this.finish('over_quota');
        return true;
      }
      if (this.calls >= this.args.maxCalls) {
        this.finish('turn_limit');
        return true;
      }
    }
    return false;
  }

  /** One call to the main model, its text streamed as it comes. `null` when it ended the turn. */
  private async callModel(): Promise<CallAnswer | null> {
    // Text from successive calls in one turn is joined by a blank line. Each piece has its handles
    // swapped for names (design point 7); a possible partial handle waits for the next piece, and
    // `end` gives it up when the call is over.
    const stream: TextStream = { swap: new ReplySwap(this.handles), separate: this.textSent };

    const callStarted = this.now();
    let answer;
    try {
      answer = await this.adapter.call({
        system: this.args.system,
        tools: this.args.tools,
        transcript: this.transcript,
        add: this.add,
        onText: (delta) => this.streamText(stream, delta),
        signal: this.signal,
      });
    } catch (error) {
      if (error instanceof Aborted || this.signal.aborted) {
        this.turnLine('aborted');
        return null;
      }
      this.streamText(stream, '', true);
      this.kept += stream.swap.kept;
      this.finish(error instanceof ModelFailure ? error.code : 'model_unavailable');
      return null;
    }
    this.streamText(stream, '', true);
    this.kept += stream.swap.kept;
    this.calls += 1;

    const { usage } = answer;
    this.spent += usage.costMicros;
    this.lastInputTokens = usage.input + usage.cacheRead + usage.cacheWrite;
    this.log(
      `chat call ${this.calls}: ${this.adapter.id} stop=${answer.stop} in=${usage.input} out=${usage.output} ` +
        `cache_read=${usage.cacheRead} cache_write=${usage.cacheWrite} cost_micros=${usage.costMicros} ` +
        `ms=${this.now() - callStarted}`
    );
    return answer;
  }

  /** A finished call into the transcript and `ai_usage`. `true` when it could not be recorded, which ends the turn. */
  private async recordCall(answer: CallAnswer): Promise<boolean> {
    this.transcript =
      answer.stop === 'refused' && !this.resuming && this.calls === 1 ? this.incoming : answer.transcript;
    this.add = [];

    // The call is spent whether or not it can be counted. If it cannot, the turn stops here rather
    // than run on past an allowance nobody is keeping.
    try {
      this.today = await this.args.usage.record(this.args.userId, { turn: this.calls === 1, ...answer.usage });
    } catch (error) {
      this.log(`chat usage: record failed (${(error as Error)?.name ?? 'error'})`);
      if (answer.stop === 'tools') this.add = [{ kind: 'results', results: notRun(answer.calls) }];
      this.finish('model_unavailable');
      return true;
    }
    return false;
  }

  /** The model's calls: each refused, made to wait on a card, or run; a copy of an earlier one refused unrun. */
  private async runCalls(calls: ToolCall[]): Promise<{ results: ToolResult[]; waiting: PendingCall[] }> {
    // In order, so a read earlier in the message counts for a waiting call after it. A deferred tool
    // this message's calls did not find loaded, even one a `find_tools` in it loads, still runs (task 57,
    // the owner, 2026-12-12), but `unwrap` marks it `unloaded`: the model wrote its input without the
    // definition, and a refusal of that input says so (`resolve`).
    const results: ToolResult[] = [];
    const waiting: PendingCall[] = [];
    const loadedBefore = [...this.loaded];
    // Owner, 2026-12-08 (task 53 step 7): asked about a person on a list, Haiku sent one call up to 63
    // times in a message, and each copy ran. Compared after `unwrap`, so a `call_tool` call is the call
    // it names.
    const made = new Set<string>();
    for (const call of calls) {
      const unwrapped = this.args.unwrap(call, loadedBefore);
      const key = callKey(unwrapped.call);
      if (made.has(key)) {
        this.emit({ type: 'status', data: { tool: unwrapped.call.name, invalid: true } });
        results.push(copied(call.id));
        continue;
      }
      made.add(key);
      const resolution = unwrapped.ok ? this.args.resolve(unwrapped.call, this.handles, unwrapped.unloaded) : unwrapped;
      // From here on the call is the one it names: its real tool, and the model's own input to it.
      const { name, input } = resolution.call;
      const invalid = !resolution.ok && resolution.invalid;
      this.emit({ type: 'status', data: invalid ? { tool: name, invalid } : { tool: name } });
      if (!resolution.ok) {
        results.push(refusal(resolution));
        continue;
      }

      const waits = this.args.cardFor(resolution, this.handles);
      if (waits && 'card' in waits) {
        waiting.push({ id: call.id, name, input, card: { id: call.id, ...waits.card } });
        results.push({ callId: call.id, content: null, isError: false });
        continue;
      }
      if (waits) {
        results.push({ callId: call.id, content: lookUpFirst(waits.lookUp), isError: false });
        continue;
      }

      results.push(await this.runOne(resolution));
    }
    return { results, waiting };
  }

  /** One resolved call, run now. A revoked session goes on up to `run`; any other error is the call's `failed` result. */
  private async runOne(resolution: Resolved): Promise<ToolResult> {
    try {
      const ran = await this.args.runTool(resolution, this.turnTools);
      this.wrote ||= ran.wrote;
      this.handles.trim();
      if (ran.action) sendAction(this.emit, ran.action);
      return ran.result;
    } catch (error) {
      if (error instanceof SessionRevoked) throw error;
      this.log(`chat tool ${resolution.call.name}: ${(error as Error)?.name ?? 'error'}`);
      return {
        callId: resolution.call.id,
        content: { error: 'failed', message: 'The tool failed unexpectedly.' },
        isError: true,
      };
    }
  }

  /** Calls wait on their cards: the turn ends here and goes on with the decisions. */
  private pause(results: ToolResult[], waiting: PendingCall[]): void {
    this.emit({ type: 'confirm', data: { calls: waiting.map(({ card }) => card) } });
    this.finish(undefined, 'paused', { calls: waiting, ready: results });
  }

  private finish(code?: FailureCode, end: string = code ?? 'done', paused: Pending | null = null): void {
    if (code) this.emit({ type: 'error', data: { code, message: FAILURES[code].message } });
    // Results the turn produced but never sent still answer their calls — unless the turn paused,
    // when they wait in `pending` for the decisions.
    const final =
      !paused && this.add[0]?.kind === 'results' ? this.adapter.append(this.transcript, this.add) : this.transcript;
    const saved: Conversation = {
      v: 1,
      model: this.adapter.id,
      prompt: this.args.prompt,
      transcript: final,
      lastInputTokens: this.lastInputTokens,
      handles: this.handles.toJSON(),
      answers: this.handles.answersJSON(),
      pending: paused,
      turnCalls: paused ? this.calls : 0,
      loaded: [...this.loaded],
    };
    // Measured before it goes back to the phone, which would send it with the next request.
    if (conversationBytes(saved) > MAX_CONVERSATION_BYTES) {
      this.emit({ type: 'error', data: { code: 'conversation_full', message: FAILURES.conversation_full.message } });
    }
    this.emit({
      type: 'done',
      data: {
        conversation: saved,
        wrote: this.wrote,
        usage: { todayUsd: usd(this.today), limitUsd: usd(this.args.limitMicros) },
      },
    });
    this.turnLine(end);
  }

  private turnLine(end: string): void {
    this.log(
      `chat turn: ${end} calls=${this.calls} wrote=${this.wrote} cost_micros=${this.spent} kept_handles=${this.kept} ` +
        `ms=${this.now() - this.started} first_text_ms=${this.firstTextMs ?? '-'}`
    );
  }

  // The quarantined model, through the turn's own counters. It never throws: a call it cannot make,
  // or that fails, is an error the tool hands the main model. A spend it cannot record ends the turn
  // at the loop's next check, as the main model's does.
  private async askQuarantinedModel(question: QuarantinedQuestion): Promise<QuarantinedReply> {
    if (overQuota(this.today, this.args.limitMicros)) return { error: 'over_quota' };
    if (this.calls >= this.args.maxCalls) return { error: 'turn_limit' };
    const callStarted = this.now();
    let reply;
    try {
      reply = await this.args.quarantined.ask({ ...question, signal: this.signal });
    } catch (error) {
      if (!(error instanceof Aborted || this.signal.aborted)) {
        this.log(`chat quarantined: ${error instanceof ModelFailure ? error.code : 'model_unavailable'}`);
      }
      return { error: 'quarantined_model_failed' };
    }
    this.calls += 1;
    const { usage } = reply;
    this.spent += usage.costMicros;
    this.log(
      `chat quarantined call ${this.calls}: ${this.args.quarantined.id} stop=${reply.stop} in=${usage.input} ` +
        `out=${usage.output} cache_read=${usage.cacheRead} cache_write=${usage.cacheWrite} ` +
        `cost_micros=${usage.costMicros} ms=${this.now() - callStarted}`
    );
    try {
      this.today = await this.args.usage.record(this.args.userId, { turn: false, ...usage });
    } catch (error) {
      this.log(`chat usage: record failed (${(error as Error)?.name ?? 'error'})`);
      this.usageLost = true;
    }
    return { text: reply.text, stop: reply.stop };
  }

  /** One piece of a call's text to the phone; `end` gives up a held partial handle when the call is over. */
  private streamText(stream: TextStream, delta: string, end = false): void {
    const text = end ? stream.swap.flush() : stream.swap.push(delta);
    if (text === '') return;
    if (stream.separate) this.emit({ type: 'text', data: { delta: '\n\n' } });
    stream.separate = false;
    this.textSent = true;
    this.firstTextMs ??= this.now() - this.started;
    this.emit({ type: 'text', data: { delta: text } });
  }
}

/** What a call `resolve` refused answers with: the result the model reads. */
function refusal({ call, content, isError }: Extract<Resolution, { ok: false }>): ToolResult {
  return { callId: call.id, content, isError };
}

/** A call's tool and input as one string, the same whatever order the model wrote the input's keys in. */
function callKey({ name, input }: ToolCall): string {
  return JSON.stringify([name, sortedKeys(input)]);
}

function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (typeof value !== 'object' || value === null) return value;
  const record = value as Record<string, unknown>;
  return Object.fromEntries(Object.keys(record).sort().map((key) => [key, sortedKeys(record[key])]));
}

/** The answer to a copy of a call made earlier in the same message, which does not run (task 53 step 7). */
function copied(callId: string): ToolResult {
  return {
    callId,
    content: {
      error: 'duplicate_call',
      message: "This call is the same as an earlier one in this message, so it did not run: that call's result is the answer. Send each call once.",
    },
    isError: true,
  };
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
