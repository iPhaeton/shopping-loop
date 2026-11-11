# Step 1 — the chat turn as a `Turn` class

User requests (2026-11-11), verbatim, in order:

1. "In supabase/functions/chat/loop/index.ts, I want to define every nested function separately as the coding rules require. What is in the way?"
2. "Not yet. How would you impolement shared state object?"
3. "Why do you prefer this over the Turn class?"
4. "In form 2, would the run method be split into several methods?"
5. "Create a task to do the refactor as the Turn class of form 2."

**Starts after task 36 step 7c Part B is committed.** Part B edits this same function: the decisions path
(choose cards), `outcome()` (batch outcomes), cards naming an item's list. If
[implementation-log-step-7c.md](../36-ai-chat/implementation-log-step-7c.md) does not record Part B done, stop and
ask the owner. Code below is named by its statements, not line numbers (Part B moves them); the facts are as of
`e2aac04`. Whatever Part B adds to `runTurn` moves by the same rules: its state into private fields, its code into
the method holding the code around it.

## Where it stands

`runTurn` in [loop/index.ts](../../../supabase/functions/chat/loop/index.ts) holds four named nested functions,
`turnLine`, `quarantinedModel`, `finish` and `onText`, each a Rule 1 breach
([coding-rules](../../kb/entries/coding-rules.md)) kept by a `runTurn.*` entry in
[code-rules.allow.json](../../../scripts/code-rules.allow.json). They read and write `runTurn`'s `let` locals
(`calls`, `spent`, `today`, `wrote`, `textSent`, `kept`, `usageLost`, `lastInputTokens`, `transcript`, `add`), and
the loop reads them back: `quarantinedModel` runs inside a tool call, and the loop's next check reads the `calls`,
`today` and `usageLost` it changed. `onText` goes to `adapter.call`, which calls `onText(delta)`, and
`quarantinedModel` goes to the tools in `TurnTools` ([loop/types.ts](../../../supabase/functions/chat/loop/types.ts)),
so neither caller can hand over state.

## Decisions — settled

| # | decision |
|---|---|
| D1 | **Form 2: the whole turn is a class, `Turn`**, its state in `private` fields changed only by its own methods, as [HandleMap](../../../supabase/functions/chat/tools/handles/HandleMap.ts) does. Rejected: a shared state object passed to module-level functions (the smallest change), and a class holding the state and the four functions while `runTurn` keeps its loop (the loop writes the counters, so every field would be public and the class would hide nothing). Form 2 is a rewrite, against coding-rules' "lift, never rewrite"; the owner chose it knowing that. |
| D2 | **Layout.** `loop/Turn.ts`, new: the class, plus the helpers only the turn uses (`refusal`, `outcome`, `text`, `sendAction`, `cancelled`, `notRun`) as module-level functions beside it. Rule 6: it exports the class alone. `loop/index.ts` keeps `admit` and `export async function runTurn(args: TurnArgs) { await new Turn(args).run(); }`, so [chat/index.ts](../../../supabase/functions/chat/index.ts) and [loop/index.test.ts](../../../supabase/functions/chat/loop/index.test.ts) keep their imports. `loop/types.ts` gains `TurnArgs` (today's inline parameter type of `runTurn`, moved as is, its doc comments with their fields) and `TextStream` (D6). |
| D3 | **`run()` is split into methods** (table below). A method changes only the fields it names; `applyDecisions` and `startMessage` *return* the first `add` rather than set it, so `run` assigns it in one expression and TypeScript still sees it set on both paths. |
| D4 | **How the turn ends.** Today `runTurn` ends it with `return finish(…)` or `return turnLine(…)` from deep inside; in a method, `return` leaves only that method. (a) **`SessionRevoked`** ([tools/outcome/SessionRevoked.ts](../../../supabase/functions/chat/tools/outcome/SessionRevoked.ts)) is no longer caught where the tool ran: `runOne` rethrows it, and `run` catches it once around its whole body, emits the same `error` event (`42501`, `SESSION_REVOKED_MESSAGE`), calls `turnLine('42501')`, and sends no `done`. Any other error is rethrown, as it escapes `runTurn` today. (b) **Every other early end is a return value:** `endBeforeCall()` and `recordCall()` return `true` when they ended the turn, `callModel()` returns `null`. (c) Refused, done (including `max_tokens`) and paused stay in `run`. Mapping in the table below. |
| D5 | **`runOne(resolution)` replaces the two copies** of running one resolved call (in the decisions path and in the model's calls): `runTool` with `turnTools`, `wrote ||=`, `handles.trim()`, the device action sent when the result carries one, and on an error other than `SessionRevoked` the `chat tool <name>: <error name>` log line and the `failed` result. Today only the model's-calls copy sends a device action; sending it on the confirmed path changes nothing, since no tool with a `card` is a device tool (`deviceTool` in [tools/device/index.ts](../../../supabase/functions/chat/tools/device/index.ts) sets none). The log line takes the name from `resolution.call`, the same object both paths have today. |
| D6 | **The text stream is per model call, not per turn.** `callModel` makes `const stream: TextStream = { swap: new ReplySwap(this.handles), separate: this.textSent }` and passes `onText: (delta) => this.streamText(stream, delta)`; its own flushes are `this.streamText(stream, '', true)` then `this.kept += stream.swap.kept`. `streamText` sets `this.textSent`. |
| D7 | **Callbacks are bound by one-line lambdas in object literals** (Rule 1's A3): `onText` above, and `turnTools = { handles: this.handles, quarantinedModel: (question) => this.askQuarantinedModel(question) }`, built in the constructor. No arrow-function fields, no `.bind`, and no method returning a lambda (the checker misses a returned lambda, but A3 does not allow it). |
| D8 | **Nothing observable changes.** Every log line and event keeps its text and its order: the tests assert both, and the never-log rule in `loop/index.ts`'s header comment still holds. `loop/index.test.ts` is not edited; a failing test is a behaviour change, fixed in the code. Comments travel with the code they describe, and their words change only where they name a place that moved: `runTurn`'s doc comment goes to the class, each inline comment to the method that receives its statements. Within a method, statements keep today's order. |
| D9 | **Allow-list:** delete the four `runTurn.*` entries; add none. A new breach is fixed, never listed, and the checker is never narrowed. |

## The methods

| method | today's code it takes | ends the turn by |
|---|---|---|
| `constructor(args)` | `started`, `conversation`, `resuming`, `incoming`, `lastInputTokens`, the `HandleMap`, `calls`, `spent`, `today`, `wrote`, `textSent`, `kept`, `usageLost`, `turnTools`, `pending`, all `private` fields; `transcript` and `add` start `[]` | — |
| `run()` | `if (input.type === 'decisions' && this.pending)` choosing `applyDecisions(this.pending, input.decisions)` or `startMessage()`; `transcript = incoming`; the `for (;;)`; the `stop` checks; `max_tokens`'s log line; `add = [{ kind: 'results', results }]` | `finish('refused')`, `finish()`, `pause(…)`; the `SessionRevoked` catch (D4) |
| `applyDecisions(pending, decisions)` | the `decided` loop: confirm clears marks, resolve, `refusal` or `runOne`, else `cancelled`; `outcome`; returns the `results` add built from `pending.ready` | `SessionRevoked` from `runOne` |
| `startMessage()` | cancelling waiting calls into `incoming`, the open list's handle, `trim`, returns the user and context add; keeps today's `input as { text: string }` cast | — |
| `endBeforeCall()` | `signal.aborted`, `usageLost`, and when `calls > 0` the quota and the call cap | `turnLine('aborted')`, `finish('model_unavailable' / 'over_quota' / 'turn_limit')`, returning `true` |
| `callModel()` | the stream (D6), `callStarted`, `adapter.call`, its catch, the flush, `kept`, `calls += 1`, `spent`, `lastInputTokens`, the `chat call N:` log line (it needs `callStarted`); returns the answer | `turnLine('aborted')` or the flush then `finish(code)`, returning `null` |
| `recordCall(answer)` | `transcript` (the refused-first-call rule), `add = []`, `usage.record` with `turn: calls === 1`, its catch | `notRun` into `add` when the stop was `tools`, then `finish('model_unavailable')`, returning `true` |
| `runCalls(calls)` | the per-call loop over the model's calls: `resolve`, the `status` event, `refusal`, `cardFor` into `waiting` or `lookUpFirst`, else `runOne`; returns `{ results, waiting }` | `SessionRevoked` from `runOne` |
| `runOne(resolution)` | D5; returns the `ToolResult` | rethrows `SessionRevoked` |
| `pause(results, waiting)` | the `confirm` event, `finish(undefined, 'paused', { calls: waiting, ready: results })` | always |
| `finish(code?, end?, paused?)`, `turnLine(end)` | as today | — |
| `askQuarantinedModel(question)` | today's `quarantinedModel`, renamed so it does not read as the `TurnTools` field it is bound to | never; returns `{ error }` as today |
| `streamText(stream, delta, end = false)` | today's `onText`, renamed because the adapter's parameter keeps the name `onText` | — |

`callModel`'s return type is the adapter's answer, written inline in `adapters/types.ts` today; if the method has
to name it, name it there (Rule 2).

## Files

- `supabase/functions/chat/loop/Turn.ts`: new (D2).
- `supabase/functions/chat/loop/index.ts`: `admit`, and `runTurn` as one line (D2).
- `supabase/functions/chat/loop/types.ts`: `TurnArgs`, `TextStream`.
- `scripts/code-rules.allow.json`: four entries deleted (D9).
- `scripts/chat-eval/transcript.mjs`: its comment's `chat/loop/index.ts` becomes `chat/loop/Turn.ts`.
- Not touched: `loop/index.test.ts`, `chat/index.ts`, and the owner's `backlog/chat-refactoring.md`, though its
  point 7 names `onText` in `loop/index.ts`. Say so in the log.

**KB, through one `kb-writer` hand-off at the end:**

- two `verify:` lines read `loop/index.ts` and fail once the code moves:
  [chat-confirmation-cards-name-only-what-was-read](../../kb/entries/chat-confirmation-cards-name-only-what-was-read.md)
  greps `look_up_first` (in `runTurn`'s doc comment) and
  [chat-phone-side-streams-and-keeps-the-conversation-in-memory](../../kb/entries/chat-phone-side-streams-and-keeps-the-conversation-in-memory.md)
  greps `signal.aborted`; point both at `loop/Turn.ts`;
- prose naming the old place: the same streams entry (`loop/index.ts` checks), and
  [chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md) and
  [chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)
  (`quarantinedModel` in `loop/index.ts`, now `askQuarantinedModel` in `loop/Turn.ts`).

## Verification

Run the free self-test (4) once **before** the change too, so a deviation that was already there is not blamed on it.

1. `npx jest supabase/functions/chat`, then `npm test`: pass with `loop/index.test.ts` unedited.
2. `npm run rules:check`: `0 to fix`, four entries fewer than before the step.
3. The hand-run `tsc` over `supabase/functions/chat` in
   [edge-functions-local-dev-loop](../../kb/entries/edge-functions-local-dev-loop.md): `npm run typecheck` covers
   none of `supabase/functions`. And the import-cycle `git grep` in [coding-rules](../../kb/entries/coding-rules.md)
   (Rule 5): `Turn.ts` imports nothing from `loop/index.ts`.
4. On the local stack with the free fake provider (`docs/chat-eval.md`, "Checking the runner for free"):
   `node scripts/chat-eval.mjs --out <scratchpad dir>` ends `SELF-TEST OK`. This boots the function, which links its
   whole import graph on the first request, and runs every case's script through `runTurn`, cards and the
   quarantined model included. Then one turn from the web app; before launching it, check the target as
   [supabase-target-picked-at-runtime](../../kb/entries/supabase-target-picked-at-runtime.md) says. Server-only
   change: no simulator.
5. `npm run kb:audit` passes after the KB hand-off.
6. No real-model run (each costs money and needs the owner's yes) and no deployment.

## Closing

Write `implementation-log-step-1.md` beside this file: the decisions taken where this left room, problems hit, the
before and after of `npm run rules:check -- --report`, each verification's result, and the KB entries changed.
`site/free` needs no change, since nothing the user sees changes; say so. Don't run `/librarian deposit` unasked.
