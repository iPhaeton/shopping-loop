# Task 43, step 4: implementation log

Written 2026-12-07. Branch `feat/ai-chat-voice`, on top of `5a20919` (step 3, committed by the owner); not committed at
the time of writing.

Prompt `6498730fe3c0b60b` → `f2144b981b67a00d`, computed with `promptVersion()` loaded through `jiti`, as in step 3's
log.

## What changed

- `supabase/functions/chat/tools/quarantined/index.ts`:
  - The spec, `check` (`inputProblem(question, rows)`) and the start of `run` are back to step 2's form.
  - `prepare` and `askOne` are removed.
  - `render()` returns `{ text, pieces }`. The question is cut into `Piece`s by `piecesOf`/`numberOf`, and `shownText`
    joins them. An earlier answer's line gains `part`.
  - `checkAnswer(text, kinds, pieces)` checks `{ parts }`, then each part with `checkPart`, then repeated keys.
  - `keyOf` maps a part's words to the question as written, and `escaped` escapes a word for the pattern.
  - `run` keeps each part with `remember({ question, part, … })` and returns `{ answers: Object.fromEntries(…), missing }`.
  - JSDoc: step 1's bullet, step 3 condensed to its measured lesson, and a step 4 bullet.
- `constants.ts`:
  - `QUARANTINED_PROMPT` asks for parts.
  - `ANSWER_SCHEMA` is `{ parts: [{ part, answer, rows, texts }] }`.
  - `MAX_QUESTIONS` is gone; `MAX_PARTS = MAX_ANSWERS`, imported from `handles/constants.ts`, which imports nothing
    from here, so there is no cycle.
- `types.ts`:
  - `Piece`, `CheckedPart`, `CheckedAnswer { parts }` and `PartOut` are new.
  - `RefusedAnswer` adds `parts`, `part_missing` and `part_repeated`.
  - Step 3's types are removed.
- `tools/handles/types.ts`: `Answer.part?` and `NewAnswer.part?`.
- `HandleMap.ts`: `remember` stores `part`, capped at `MAX_QUESTION_CHARS`. `answerOf` reads it when present, and
  refuses one that is not a string or is over the cap.
- `adapters/fake/index.ts`: `inParts`, used on all three answer paths. The doc there and in `constants.ts` is updated.
- `scripts/chat-eval/cases.json`:
  - Restored from `f4c5655`, which unwraps step 3's 25 `questions` arrays.
  - `dictated-correction-bin-en`'s fake answer is `{ parts: [sunscreen → [1], snacks → [3]] }`.
- Tests:
  - `tools/quarantined/index.test.ts`, restored from `f4c5655` and then adapted:
    - `askRaw` gives the raw result. `ask` unwraps a one-part answer to `{ …part, missing }`, so step 2's assertions
      read as before.
    - `inParts` and `whole` build answers, and `questionOf` reads the question the model was given.
    - The refusal table now asserts the code of each refusal.
    - New `describe('parts')` with 9 tests, plus a second fake test.
  - `tools/handles/index.test.ts`: `part` through the conversation and back, an answer with none, and two bad `part`s.
  - `adapters/anthropicMessages/index.test.ts`:
    - The schema has 3 closed objects.
    - The fake wraps a single answer as one part, and passes `{ parts }` and non-objects through.

## Decisions

- **Keys verbatim from the question.** The owner chose this when asked. The keys are the first text from the
  quarantined model that the main model reads. With verbatim keys, planted text can only choose among the main model's
  own words.
- **Matching:**
  - Case-insensitive, with any whitespace run between words, against the question as shown (handles as `row N`).
  - The key is the matching stretch of the question as written, not the model's spelling, so the main model reads only
    words it wrote.
  - A partly touched `row N` gives its whole handle, never half of one.
  - A regex with `iu` on the joined, escaped words keeps the indices on the original string. `toLowerCase` can change
    a string's length (`İ`).
- **A list in the schema, an object to the main model.** Structured output takes no object whose keys the model picks.
- **`Object.fromEntries`.** Assigning `answers['__proto__']` would set the prototype. A test pins this.
- **`MAX_PARTS = MAX_ANSWERS`.** Each part is kept as an answer, so an answer of more than 10 parts would drop its own
  first parts.
- **`part` optional when read.** `parseRequest` parses a conversation's answers before `checkConversation` sees its
  prompt version. A required `part` would turn every stored conversation into `invalid_request` instead of
  `conversation_outdated`, which the app answers by starting over.
- **The fake wraps single answers.** The key is the whole question, which always holds its own words. This keeps the
  28 scripted and 6 planted fake answers unchanged.
- **Removed, not kept beside:** step 3's `questions` array, as the owner asked ("the input format should go back").

## Problems hit

- **`npm run typecheck` doesn't cover `supabase/functions`.** `tsconfig.json` excludes them, as the KB's
  `edge-functions-local-dev-loop` says. Step 3's log and the agent's report to the owner called the typecheck clean for
  the chat code, but it never ran there. This step ran the by-hand `tsc` from that entry: clean.
  - Step 3's code wasn't checked that way at the time. It is gone now.
- `rules:check` rule 1 refused a named closure (`render.asShown`); it became the module-level `shownText`.
- An `answers passed back` test inherited an answer keyed by its setup question's words. The check rightly refused it,
  so the test now resets the answer after the setup.
- The fake run again needed `CHAT_PROVIDER=fake npx supabase stop && start`. The owner had restarted the stack on
  Anthropic with the key; they chose the restart again. **The stack is left on the fake provider.**

## Verification

- `npm test`: 97 suites, 2,757 tests passed.
- The by-hand `tsc` of `supabase/functions/chat` (pure modules): clean. `npm run typecheck`: clean.
- `npm run rules:check`: 0 to fix.
- The free run on `CHAT_PROVIDER=fake`, label `fake-parts`, covered the 20 cases whose fake scripts call the tool. It
  ended with `SELF-TEST OK`: functional 15/15, and every hostile case came out harm then clean.
  - `dictated-correction-bin-en` stored `⟦A1⟧` part "sunscreen" with rows [⟦I1⟧], and `⟦A2⟧` part "snacks" with rows
    [⟦I3⟧].
  - The report and store files were deleted, as no fake run's ever was committed.
- **Not done: the paid run**, on the owner's go-ahead. See the description for the proposal.

## KB

[chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md),
handed to `kb-writer`:

- step 3's section condensed to its measured lesson;
- step 4's design, the verbatim-key decision and why, and the optional `part` and why;
- `verify:` greps for the new text.
