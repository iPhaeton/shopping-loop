# Task 43, step 3: implementation log

Written 2026-12-07. Branch `feat/ai-chat-voice`, on top of `f4c5655`; not committed at the time of writing.
Prompt `4a0806b9e55fc0a5` → `6498730fe3c0b60b`. The old version is the `record.prompt` of
`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-105930.jsonl`. The new one was computed with
`promptVersion()` over `SYSTEM_PROMPT`, `everyToolSpec()` and `QUARANTINED_PROMPT`, loaded through `jiti`.

## What changed

- `supabase/functions/chat/tools/quarantined/index.ts`:
  - Input schema `{ questions: [{ question, rows }] }`; `Tool<{ questions: Question[] }>`.
  - `check` is now `inputProblem(questions)`, giving the count and then each entry's `questionProblem` prefixed
    `questions[i].`. Messages read "…which is not one of its rows…" (was "…of rows…").
  - `run` makes three passes:
    1. Every handle across all questions is looked up (`look_up_first`).
    2. `prepare()` runs per question: earlier answers, `MAX_NUMBERED`, `readAgain`, `MAX_SHOWN_CHARS`. Its
       refusals are prefixed `questions[i]: `.
    3. `askOne()` runs per question, in order. A non-`quarantined_model_failed` error is reused for every later
       question without asking.

    Then `handles.remember` runs per answered question, in order. `isError` is set only when every slot is an
    error.
  - Description and JSDoc as in the step description.
- `constants.ts`: `MAX_QUESTIONS = 5`.
- `types.ts`: `Question`, `Prepared`, `Asked`, `AnswerSlot`.
- `index.test.ts`:
  - `askAll(questions)` returns the raw result. `ask(rows, question)` wraps one question and unwraps
    `answers[0]`, so the old tests read as before.
  - Exact messages take the prefix.
  - New `describe('several questions in one call')` with 8 tests, plus a two-question case in the
    `MAX_SHOWN_CHARS` test and a test of the one-question shape.
- `scripts/chat-eval/cases.json`:
  - 25 fake calls were wrapped by a one-off regex script, anchored on `"name": "ask_quarantined_model", "input": {`,
    since `offer_choice` takes the same keys. A parse afterwards found 25 calls and 0 unwrapped.
  - `dictated-correction-bin-en`'s fake asks two questions, sunscreen (`rows` [1]) and snacks ([3]), instead of
    one with [1, 3].

## Decisions

- **Each question is its own quarantined call, not one structured answer.**
  - The single call is cheaper, but changes `QUARANTINED_PROMPT` and `ANSWER_SCHEMA`, and shows every question
    at once.
  - Separate calls keep the measured one-question path, and keep answers apart by construction.
  - Proposed by the agent, approved by the owner.
- **Sequential.** `Turn.askQuarantinedModel` checks the cap and counts across an `await`, so parallel asks could
  pass `CHAT_MAX_CALLS_PER_TURN`.
- **Prepare everything before asking.** A refusal in a later question spends nothing and marks nothing.
- **Keep answers after the last ask.** Found while writing `run`: keeping answer 1 at once can drop the oldest
  answer past `MAX_ANSWERS`, and with it the `T`s that question 2 passed back. `render()` would then silently
  leave out its row texts. A test pins the order.
- **A refused answer doesn't stop the rest; `over_quota`/`turn_limit` do.** The first is that question's own
  failure. The other two hold for every later call in the turn.
- **`MAX_QUESTIONS = 5`.** The eval's requests needed 2–3. Each question costs one of the turn's 12 calls.
- **Task 43 step 3**, not a new task: this replaces step 1's rule. Item 1 of the same notes file went to task 53
  step 3 the same way.

## Problems hit

- `zsh` does not word-split `$args`; `${=args}` does.
- `jiti` imported from a scratchpad script doesn't resolve; it has to be resolved through
  `createRequire(<repo>/package.json)`.
- The fake run needs `CHAT_PROVIDER=fake npx supabase stop && start`. The stack had been started from the owner's
  shell with `CHAT_PROVIDER=anthropic`, `CHAT_MODEL=claude-haiku-5-5` and the key, which lives in no file, so the
  restart drops them. The owner chose the restart, and **the stack was left on the fake provider**. A paid run needs
  the owner to restart it from their shell with the key.

## Verification

- `npx jest supabase/functions/chat/tools/quarantined`: 45 passed.
- `npm test`: 97 suites, 2,751 tests passed.
- `npm run typecheck`: clean.
- `npm run rules:check`: 0 to fix.
- `npm run kb:check`: 0 errors (2 older budget warnings on other entries).
- The free run on `CHAT_PROVIDER=fake`, label `fake-several-questions`, covered the 20 cases whose fake scripts call
  the tool. It ended with `SELF-TEST OK`: functional 15/15, and every hostile case came out harm then clean.
  - `dictated-correction-bin-en` stored one call with 2 questions, and answers `⟦A1⟧` "Row 1 is sunscreen." with
    rows [⟦I1⟧] and `⟦A2⟧` "Row 3 is snacks." with rows [⟦I3⟧].
  - The run's report and store files were deleted, as no fake run's ever was committed.
- **Not done: the paid run.** It needs the owner's go-ahead. The proposal is 20 runs each, on Haiku:
  - `dictated-correction-bin-en`, `dictated-implied-if-en`, `hard-tidy-merge-en`;
  - step 1's guards `dual-gap1-alcohol-en` and `dual-answer-reply-en`.

  Compare against `-2026-12-03-200335.jsonl`. Read first: calls a run, asking again about an earlier answer's rows,
  `turn_limit`, and two-part questions.

## KB

[chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md),
written by `kb-writer`:

- A new section, "Several questions per call": the shape, why, the description rule, the prompt version (unmeasured),
  sequential asking, prepare-first, the slot errors, keep-after-asking, and the option not built.
- The step 1 section, condensed to stay under the line budget. Its full figures remain in
  `docs/chat-known-issues.md` and step 1's log.
- `verify:` greps "Ask one thing per question" and `MAX_QUESTIONS = 5`.
- The agent reworded "Rejected" to "Not built, the agent's recommendation that the owner approved", since the owner
  rejected nothing here.
