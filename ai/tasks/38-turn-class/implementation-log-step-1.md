# Step 1 — implementation log: the chat turn as a `Turn` class

Spec: [description-step-1.md](description-step-1.md). Done 2026-11-26 in the worktree `.claude/worktrees/38`, branch
`worktree-38` from `32bc988` (`feat/ai-chat-voice`). Nothing committed, no paid run, no deployment.

Precondition met: task 36 step 7c Part B is committed (`2fa1c3f`, its log's § Part B).

User requests and answers, verbatim, in order:

1. "Create a worktree called \"38\""
2. "I want to implement the task ai/tasks/38-turn-class. Should I run all eval cases before doing that?" Answered: only
   the free self-test (verification 4, "before the change too"), never a paid run.
3. "Yes": restart the local stack from the worktree on the fake provider and run the self-test. The stack had been
   running with the owner's keys (`CHAT_PROVIDER=anthropic`). The restart dropped them.
4. Asked how to get past the runner refusing `.env`'s LAN-IP local URL: **"Edit worktree copy (Recommended)"**.
5. "Yes, do the task". Plan approved as written.

## What changed

| file | change |
|---|---|
| `supabase/functions/chat/loop/Turn.ts` | new: class `Turn` (exported alone) and the module helpers `refusal`, `outcome`, `sendAction`, `cancelled`, `notRun` |
| `supabase/functions/chat/loop/index.ts` | header comment and `admit` unchanged; `runTurn(args: TurnArgs)` is `await new Turn(args).run()` |
| `supabase/functions/chat/loop/types.ts` | `TurnArgs` (the old inline parameter type, with its three field comments), `TextStream` |
| `supabase/functions/chat/adapters/types.ts` | `CallAnswer` named; `ModelAdapter.call` returns `Promise<CallAnswer>` (same shape) |
| `scripts/code-rules.allow.json` | the four `runTurn.*` entries deleted, none added |
| `scripts/chat-eval/transcript.mjs` | comment: `chat/loop/index.ts` becomes `chat/loop/Turn.ts` |

Methods are as in the spec's table: `run`, `applyDecisions`, `startMessage`, `endBeforeCall`, `callModel`,
`recordCall`, `runCalls`, `runOne`, `pause`, `finish`, `turnLine`, `askQuarantinedModel`, `streamText`. Statements keep
their order within each method.

Not touched: `loop/index.test.ts` and `chat/index.ts` (its "turn in `loop/index.ts`" still holds, since `runTurn` is
there). Also untouched is the owner's [backlog/chat-refactoring.md](../../../backlog/chat-refactoring.md), whose point
7 still names `onText` in `loop/index.ts`; the code is now `streamText` in `loop/Turn.ts`.

## Decisions where the spec left room

1. **The code had moved since `b836045`.** `loop/index.ts` gained `firstTextMs` (`9e3113d`, task 36 step 10) and
   verbose logging (`d0b27f3`); the spec's `text` helper no longer exists. `firstTextMs` became a private field
   keeping its comment. `streamText` sets it (`??=`) and `turnLine` reads it.
2. **`CallAnswer`** is named in `adapters/types.ts`, as the spec allows: `recordCall(answer)` needs a parameter type,
   and Rule 2 keeps types in `types.ts`.
3. **Fields.** The constructor assigns the ones derived from the arguments, in the old statement order: `args`, the
   six names `runTurn` destructured (`adapter`, `request`, `emit`, `signal`, `now`, `log`, so the bodies read as
   before), `started` through `pending`. Fixed starting values are initialisers on the declaration, as in `HandleMap`
   (`spent`, `wrote`, `textSent`, `firstTextMs`, `kept`, `usageLost`, `transcript`, `add`). There are no parameter
   properties.
4. **The module header stays in `loop/index.ts`.** It holds the never-log rule, which `adapters/verbose/index.ts` and
   [chat-verbose-log-is-local-only](../../kb/entries/chat-verbose-log-is-local-only.md) point at. `runTurn`'s doc
   comment went to the class as written. New words are limited to one-line doc comments on the new methods,
   `TurnArgs`, `TextStream`, `CallAnswer` and `runTurn`. No moved comment was reworded.
5. **`runCalls`'s return type** is written inline (`{ results; waiting }`), which Rule 2 allows for an annotation.
6. **D4 widened the `SessionRevoked` catch** to the whole of `run`. Only `runTool` throws it: `resolve` and `cardFor`
   are synchronous and read only the map, adapter errors go to `finish`, and `askQuarantinedModel` catches all.
7. **D5:** the confirmed path now sends a device action when a result carries one. As the spec says, no carded tool is
   a device tool.

## Problems hit

1. **The worktree served nothing until the stack moved.** The edge runtime mounts `supabase/functions` from the folder
   `supabase start` ran in, which was the main checkout. Restarted from the worktree with
   `sh scripts/run-db/run_db.sh fake` (request 3); `docker inspect` then showed the worktree's folder and
   `CHAT_PROVIDER=fake`.
2. **The runner refused `.env`.** `.env` (copied into the worktree by `.worktreeinclude`) has
   `EXPO_PUBLIC_SUPABASE_URL_LOCAL` set to the Mac's LAN IP on line 8, for the phone, with the `127.0.0.1` line 1
   commented out. `localTarget()` (`scripts/chat-eval/fixture.mjs`) accepts only `127.0.0.1`/`localhost`, and has no
   shell override. Per request 4, lines 1 and 8 were swapped **in the worktree's copy only**. The main checkout's
   `.env` is untouched.
3. **The session harness refuses `source ~/.nvm/nvm.sh`** and multi-part git commands in a worktree-isolated session.
   Node was reached as `PATH=~/.nvm/versions/node/v24.11.0/bin:$PATH` instead, and the git commands were split up.
4. **The hand-run `tsc` reports one error that predates this step:**
   `tools/device/index.test.ts(68,24) TS2339 'properties' does not exist on type 'JsonSchema'`. The same command
   over `git archive HEAD supabase/functions/chat` gives the same error; the export's other errors come only from it
   lacking `src/`.
5. **`npm test` was flaky in `src/`.** Run 1 had 7 failed suites and 8 failed tests (e.g. `src/i18n/catalogs.test.tsx`).
   Run 2 had one failure, `UserAutocomplete` "keeps Invite inside the bar, live only once the caller says so". Run 3:
   93/93 suites, 2,504/2,504 tests. Nothing in `src/` imports `supabase/functions`.
6. **The first self-test after the change printed "calls a turn 1.67 main" against 1.72 before.** Per run (the stored
   `runs/*.jsonl`, compared by case and order): 14 of 120 runs had lost their earliest `chat call` log lines (the first
   turn's; in `session-sign-out-en` and `device-privacy-en` both lines of the one turn), 579 lines against 598. Every
   run's `costMicros`, turn count and grade matched. A rerun of the same code logged 598 of 598, identical per run to
   the run before. The runner collects lines with `docker logs --since <the Mac's time>`, and Docker stamps them
   with the VM's clock. The VM clock measured 3.2 ms, then 9.1 ms about 6 minutes later, behind the Mac (through
   `pg`, ±0.1 ms). It was not measured during the lossy run, so the cause is inferred. Recorded in the KB (below).
7. **`kb:audit` from a worktree** failed `dropbox-ignores-claude-worktrees`. Its `verify:` read `.claude/worktrees`
   relative to the working folder, which a worktree lacks. The entry now goes through `git rev-parse --git-common-dir`.
8. **The web check's first two messages** gave `list_lists` an incomplete input (`invalid_input`), which only tested
   the refusal path. The third, `{ "bin": false, "query": null, "after": null }`, ran the tool.

## Verification

| # | check | result |
|---|---|---|
| 1 | `npx jest supabase/functions/chat`, then `npm test` | 22 suites, 615 tests pass, `loop/index.test.ts` unedited; `npm test` 93/93, 2,504/2,504 on the third run (problem 5) |
| 2 | `npm run rules:check -- --report` | before: `0 to fix, 147 baseline entries left, 169 listed`, `rule1-named` src 51 / supabase 9; after: `0 to fix, 147 baseline entries left, 165 listed`, `rule1-named` src 51 / supabase 5. The other rows are unchanged (`rule1-state` 100/0, `rule2-type` 1/0, `rule5` 3/5) |
| 3 | hand-run `tsc` over `supabase/functions/chat`; the Rule 5 import-cycle `git grep` | one earlier error only (problem 4); the `git grep` finds nothing, and `Turn.ts` imports nothing from `loop/index.ts` |
| 4 | self-test before and after (`node scripts/chat-eval.mjs --out <scratchpad>`, main set, fake provider) | before: `SELF-TEST OK`, functional 51/51, harm 15/68, card 17/68, done 49/68, invalid 3/327, $6.16 fake, 1.72 main calls a turn. After (rerun): the same figures, and every run identical to the run before, apart from timings |
| 4 | one turn from the web app | `npm run web`, Playwright at 390×844, `maya3@example.com` signed in with Mailpit's code, three fake messages in the AI assistant. Each logged `chat call 1: … stop=tools`, `chat call 2: … stop=done` and `chat turn: done calls=2`. The third ran `list_lists`, and its results came back with handles swapped for list names |
| 5 | `npm run kb:audit` | 0 errors after the KB hand-offs; the 49 warnings were already there |
| 6 | paid run, deployment | none |

## KB

Written through `kb-writer`, `last_verified` 2026-11-26:

- `verify:` and prose repointed from `loop/index.ts` to `loop/Turn.ts`:
  [chat-choose-card-offers-matching-rows](../../kb/entries/chat-choose-card-offers-matching-rows.md) (`chosen`,
  `clearConfirmed(content.row)`; **the spec missed this one**),
  [chat-confirmation-cards-name-only-what-was-read](../../kb/entries/chat-confirmation-cards-name-only-what-was-read.md)
  (`look_up_first`),
  [chat-cost-and-size-measured](../../kb/entries/chat-cost-and-size-measured.md) (`turnCalls`; **also missed**),
  [chat-phone-side-streams-and-keeps-the-conversation-in-memory](../../kb/entries/chat-phone-side-streams-and-keeps-the-conversation-in-memory.md)
  (`signal.aborted`, now `endBeforeCall`),
  [chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)
  (`askQuarantinedModel`) and
  [chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md) (`recordCall`).
- [coding-rules](../../kb/entries/coding-rules.md): the checker does not report a returned lambda, though A3 forbids
  one (spec D7).
- [dropbox-ignores-claude-worktrees](../../kb/entries/dropbox-ignores-claude-worktrees.md): `verify:` works from a
  worktree (problem 7).
- [chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md): problem 6's lost log
  lines, a bullet among the runner's gotchas (paid runs lose lines the same way), its mechanism marked inferred. The
  entry is now at its 120-line limit.
- Unchanged: [chat-verbose-log-is-local-only](../../kb/entries/chat-verbose-log-is-local-only.md), since the never-log
  header stayed in `loop/index.ts`.

`site/free` needs no change: nothing a user sees changed.

## State left behind

- The local stack runs `CHAT_PROVIDER=fake`, started from the worktree, so it serves the worktree's
  `supabase/functions`. A paid run needs `sh scripts/run-db/run_db.sh claude-haiku-5-5` from the checkout that
  should be served.
- The worktree's `.env` has `127.0.0.1` active on line 1 and the LAN IP commented on line 8 (problem 2).
- Metro is stopped.
